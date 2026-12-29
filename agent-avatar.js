(() => {
'use strict';

// Bloub is local, with no network access or changes to the agent's execution.
// Keep the original SVG as a safe fallback when WebGL is not available.
// The package shares a single WebGL device per document. The limits below also
// bound the number of canvases updated and the number of continuously animated ghosts.
const MAX_VISIBLE = 12, MAX_ANIMATED = 4;
const avatars = new Set();
const SHAPES = Object.freeze(['circle','triangle','diamond','squircle','capsule','hexagon','pebble','cloud','droplet','ghost','spark','pentagon','octopus','flower']);
const MATERIALS = Object.freeze(['flat','plush','sticker','matrix']);
const storageKey = 'openghost.agentAvatar.v1';
const defaults = Object.freeze({shape:'ghost', material:'plush', color:'#ffffff', helperColors:true, enabled:true});
function normalize(value) {
 const p = value && typeof value === 'object' ? value : {};
 return {shape:SHAPES.includes(p.shape)?p.shape:defaults.shape,
  material:MATERIALS.includes(p.material)?p.material:defaults.material,
  color:typeof p.color==='string' && /^#[0-9a-f]{6}$/i.test(p.color)?p.color.toLowerCase():defaults.color,
  helperColors:typeof p.helperColors==='boolean'?p.helperColors:defaults.helperColors,
  enabled:typeof p.enabled==='boolean'?p.enabled:defaults.enabled};
}
let preferences = {...defaults};
try { preferences = normalize(JSON.parse(localStorage.getItem(storageKey))); } catch {}
function setPreferences(value) {
 const wasEnabled = preferences.enabled;
 preferences = normalize(value);
 let saved = true;
 try { localStorage.setItem(storageKey,JSON.stringify(preferences)); } catch { saved = false; }
 schedule();
 if(wasEnabled!==preferences.enabled) window.dispatchEvent(new Event('agent-avatar:visibility'));
 return saved;
}
function chatStyle(value) {
 const s=value?.style;
 if(!s || !SHAPES.includes(s.shape) || !MATERIALS.includes(s.material) || typeof s.color!=='string' || !/^#[0-9a-f]{6}$/i.test(s.color))return null;
 return {shape:s.shape,material:s.material,color:s.color.toLowerCase()};
}
function appearance(tone, style) {
 return {...preferences,color:preferences.helperColors&&tone?colorOf(tone):preferences.color,...(chatStyle({style})||{})};
}
function visibleFor(record) { return preferences.enabled && !!record?.id && !record.lock && record.avatarAppearance?.hidden!==true; }
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let engine, loading, ticker = 0, queued = false, importFailed = false;
const options = Object.freeze({
 idle: ['idle', 'natural', 'Idle', 'Ожидает'],
 think: ['think', 'focus', 'Thinking', 'Думает'],
 work: ['work', 'focus', 'Working', 'Выполняет задачу'],
 write: ['work', 'natural', 'Writing a reply', 'Пишет ответ'],
 wait: ['listen', 'curious', 'Waiting for you', 'Ждёт тебя'],
 done: ['idle', 'smile', 'Finished', 'Закончил'],
 failed: ['idle', 'concern', 'Failed', 'Ошибка'],
 stopped: ['sleep', 'drowsy', 'Stopped', 'Остановлен'],
 unread: ['idle', 'smile', 'New reply', 'Новый ответ']
});
const lang = () => String(window.I18n?.lang || document.documentElement.lang || 'en').startsWith('ru') ? 3 : 2;
const colorOf = tone => {
 if (typeof tone === 'string' && /^#[\da-f]{6}$/i.test(tone)) return tone;
 const rgb = String(tone || '').split(',').map(s => Number(s.trim()));
 if (rgb.length === 3 && rgb.every(n => Number.isInteger(n) && n >= 0 && n <= 255)) {
  return '#' + rgb.map(n => n.toString(16).padStart(2, '0')).join('');
 }
 return '#ffffff';
};
function stateFor(chat, id) {
 const conv = chat?.conversations?.get?.(id);
 const unread = !!chat?.isUnread?.(id);
 const turn = conv?.turn;
 if (conv?.ask || turn?.approvals?.size) return 'wait';
 if (turn) {
  if (turn.controller?.signal?.aborted) return 'stopped';
  const lanes = [...(turn.lanes?.values?.() || [])];
  if (turn.tool || turn.calling || turn.media || lanes.some(lane => lane.tool)) return 'work';
  if (turn.writing || lanes.some(lane => lane.writing)) return 'write';
  return 'think';
 }
 if (chat?.isChatActive?.(id)) return 'work';
 const outcome = conv?.avatarOutcome;
 if (outcome && (outcome.state === 'wait' || Date.now() - outcome.at < 6500 || unread)) return outcome.state;
 return unread ? 'unread' : 'idle';
}
function helperState(helper) {
 if (helper.asking) return 'wait';
 if (helper.state === 'working') return helper.deed ? 'work' : 'think';
 return ({ done:'done', failed:'failed', stopped:'stopped' })[helper.state] || 'idle';
}
function startLoad() {
 if (loading || engine || importFailed) return;
 loading = import('./node_modules/@meowsora/bloub-core/dist/player/index.js')
  .then(module => { engine = module.mountAvatar; schedule(); })
  .catch(error => { importFailed = true; console.warn('Bloub avatar fallback:', error.message); })
  .finally(() => { loading = null; });
}
const observers = new IntersectionObserver(entries => {
 for (const e of entries) e.target.visible = e.isIntersecting;
 schedule();
});
function schedule() {
 if (queued) return;
 queued = true;
 queueMicrotask(() => { queued = false; refresh(); });
}
function refresh() {
 const connected = [...avatars].filter(a => a.isConnected);
 for (const a of connected) { a.readState(); a.style.setProperty('--avatar-body',appearance(a.tone,a.look?.()).color); }
 const visible = connected.filter(a => a.visible && !document.hidden)
  .sort((a,b) => b.priority() - a.priority());
 const wanted = new Set(visible.slice(0, MAX_VISIBLE));
 const animated = new Set(visible.filter(a => a.wantsMotion()).slice(0, MAX_ANIMATED));
 for (const a of connected) if (!wanted.has(a)) a.release();
 if (wanted.size) startLoad();
 if (engine) for (const a of wanted) a.render(animated.has(a));
}
function syncTicker() {
 if (avatars.size && !ticker) ticker = setInterval(refresh, 350);
 else if (!avatars.size && ticker) { clearInterval(ticker); ticker = 0; }
}
const fallback = '<svg viewBox="0 0 64 64" aria-hidden="true"><path fill="var(--avatar-body)" stroke="rgba(0,0,0,.14)" stroke-width="2" d="M8 53V31C8 16 19 6 32 6s24 10 24 25v22c0 3-4 4-6 2l-5-5-7 6a5 5 0 0 1-7 0l-6-6-7 6a5 5 0 0 1-10-3Z"/><rect x="20" y="23" width="7" height="13" rx="3.5" fill="#151515"/><rect x="37" y="23" width="7" height="13" rx="3.5" fill="#151515"/></svg>';
const style = ':host{display:inline-grid;place-items:center;position:relative;flex:none;width:24px;height:24px;--avatar-body:#fff;isolation:isolate}svg,canvas{grid-area:1/1;width:100%;height:100%;display:block;pointer-events:none}svg{filter:drop-shadow(0 1px 1px #0004)}canvas{visibility:hidden;filter:drop-shadow(0 1px 1px #0003)}:host([data-render="ready"]) canvas{visibility:visible}:host([data-render="ready"]) svg{visibility:hidden}.badge{display:none;position:absolute;right:0;bottom:0;width:6px;height:6px;border-radius:50%;border:1px solid var(--app-bg,#111);background:#8c8c8c;pointer-events:none}:host([data-state="think"]) .badge{display:block;background:#9c85d9}:host([data-state="work"]) .badge,:host([data-state="write"]) .badge{display:block;background:#3995f7}:host([data-state="wait"]) .badge{display:block;background:#e6a23d}:host([data-state="done"]) .badge,:host([data-state="unread"]) .badge{display:block;background:#65b987}:host([data-state="failed"]) .badge{display:block;background:#e56767}:host([data-state="stopped"]) .badge{display:block;background:#999}';
class AgentAvatar extends HTMLElement {
 constructor() {
  super();
  this.attachShadow({mode:'open'}).innerHTML = '<style>'+style+'</style>'+fallback+'<span class="badge" aria-hidden="true"></span>';
  this.status = 'idle';
  this.color = '#ffffff';
  this.active = false;
  this.visible = false;
  this.hovered = false;
  this.addEventListener('pointerenter', () => { this.hovered = true; schedule(); });
  this.addEventListener('pointerleave', () => { this.hovered = false; schedule(); });
 }
 connectedCallback() {
  avatars.add(this);
  // Start with the visible subset, independently of any app re-render.
  observers.observe(this);
  this.setAttribute('role','img');
  this.readState();
  syncTicker();
  schedule();
 }
 disconnectedCallback() {
  observers.unobserve(this);
  avatars.delete(this);
  this.visible = false;
  this.release();
  syncTicker();
  schedule();
 }
 bind(read, {tone, look = null, active = false, onStatus = null} = {}) {
  this.read = read;
  this.active = !!active;
  if (this.onStatus !== onStatus) this.notified = null;
  this.onStatus = onStatus;
  this.tone = tone;
  this.look = look;
  this.readState();
  schedule();
 }
 readState() {
  const state = this.read?.() || 'idle';
  this.status = Object.hasOwn(options, state) ? state : 'idle';
  if (this.dataset.state !== this.status) this.dataset.state = this.status;
  const label = options[this.status][lang()];
  if (this.title !== label) {
   this.title = label;
   this.setAttribute('aria-label', label);
  }
  const key = this.status+'|'+label;
  if (this.onStatus && this.notified !== key) { this.notified = key; this.onStatus(this.status,label); }
 }
 priority() {
  return (this.hasAttribute('data-preview') ? 300 : 0) + (this.hovered ? 100 : 0) + (this.active ? 25 : 0) +
   (this.status === 'idle' ? 0 : this.status === 'wait' || this.status === 'failed' ? 18 : 12);
 }
 wantsMotion() {
  return !motion.matches && (this.active || this.hovered || ['think','work','write','wait','done','failed'].includes(this.status));
 }
 render(animated) {
  if (this.failed) return;
  const [state, expression] = options[this.status];
  const look = appearance(this.tone,this.look?.());
  this.color = look.color;
  this.style.setProperty('--avatar-body',this.color);
  const size = Math.max(18, Math.round(this.getBoundingClientRect().width || 24));
  const signature = [this.status, look.shape, look.material, this.color, size, animated, this.hovered].join('|');
  if (this.signature === signature && this.player) return;
  this.signature = signature;
  const settings = {shape:look.shape, material:look.material, color:this.color, theme:'dark', expression, state,
   size, paused:!animated, follow:animated && this.hovered,
   onRenderStatus: status => {
    if (!this.isConnected || !this.player) return;
    this.dataset.render = status;
    if (status === 'unavailable' || status === 'error') {
     this.failed = true;
     this.release();
    }
   },
   onMaterialError: () => { this.failed = true; this.release(); }
  };
  if (this.player) {
   const previous = this.lastState;
   this.player.update(settings);
   if (animated && previous && previous !== this.status && ['done','failed'].includes(this.status)) {
    this.player.play(this.status === 'done' ? 'hop' : 'shake');
   }
  } else {
   const canvas = this.canvas = document.createElement('canvas');
   this.shadowRoot.prepend(canvas);
   this.dataset.render = 'loading';
   try { this.player = engine(canvas, settings); }
   catch (error) { this.failed = true; this.release(); }
  }
  this.lastState = this.status;
 }
 release() {
  if (this.player) { this.player.destroy(); this.player = null; }
  this.canvas?.remove();
  this.canvas = null;
  this.signature = '';
  this.dataset.render = 'fallback';
 }
}
if (!customElements.get('agent-avatar')) customElements.define('agent-avatar', AgentAvatar);
motion.addEventListener('change',schedule);
document.addEventListener('visibilitychange',schedule);
window.AgentAvatars = Object.freeze({stateFor, helperState, colorOf, refresh,
 shapes:SHAPES, materials:MATERIALS, defaults,
 preferences:()=>({...preferences}), setPreferences, appearance, chatStyle, visibleFor});
})();