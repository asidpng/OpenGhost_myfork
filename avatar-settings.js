(() => {
'use strict';
const globalPanel=document.querySelector('#settings-avatars'), A=window.AgentAvatars;
if(!globalPanel||!A)return;
const ru=I18n.lang==='ru';
const t=(en,ruText)=>ru?ruText:en;
const shapes={
 circle:t('Circle','Круг'),triangle:t('Triangle','Треугольник'),diamond:t('Diamond','Ромб'),
 squircle:t('Rounded square','Скруглённый квадрат'),capsule:t('Capsule','Капсула'),hexagon:t('Hexagon','Шестиугольник'),
 pebble:t('Pebble','Камешек'),cloud:t('Cloud','Облако'),droplet:t('Droplet','Капля'),
 ghost:t('Ghost','Призрак'),spark:t('Spark','Искра'),pentagon:t('Pentagon','Пятиугольник'),
 octopus:t('Octopus','Осьминог'),flower:t('Flower','Цветок')
};
const materials={flat:t('Flat','Плоский'),plush:t('Plush','Плюш'),sticker:t('Sticker','Стикер'),matrix:t('Matrix','Матрица')};
const states={idle:t('Idle','Ожидание'),think:t('Thinking','Думает'),work:t('Working','Работает'),write:t('Writing','Пишет'),wait:t('Waiting for you','Ждёт вас'),done:t('Finished','Готово'),failed:t('Failed','Ошибка'),stopped:t('Stopped','Остановлен')};
const palette=['#ffffff','#a36e3a','#fe3342','#fd690d','#f79411','#13c16f','#15baa6','#1f87fc','#935efd','#fd369b','#777777'];
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n};
const button=(cls,text)=>{const n=el('button',cls,text);n.type='button';return n};
const label=(txt,forId)=>{const n=el('label','settings-label avatar-label',txt);if(forId)n.htmlFor=forId;return n};
function mountEditor(panel,scope=null){
const scoped=!!scope;
const prefix=scoped?'chat-avatar-':'avatar-';
let demoState='idle', prefs=scoped?scope.read():A.preferences();
const lead=el('p','settings-lead',scoped?t('Appearance for this chat only. Reset to follow the global avatar settings.','Внешность только этого чата. Сброс возвращает общие настройки.'):t('Default appearance for Ghost and Chat. Individual chat avatars keep their own style.','Общий внешний вид для Ghost и Chat. Индивидуальные аватары имеют собственный стиль.'));
const editor=el('div','avatar-editor'), stage=el('div','avatar-preview'), preview=document.createElement('agent-avatar');
preview.setAttribute('data-preview','');preview.bind(()=>demoState,{active:true,look:()=>prefs});
const previewTag=el('span','avatar-preview-tag',t('LIVE PREVIEW','ЖИВОЕ ПРЕВЬЮ'));
const stateSelect=el('select','avatar-select');stateSelect.id=prefix+'state';
for(const [id,title] of Object.entries(states)){const opt=el('option','',title);opt.value=id;stateSelect.append(opt)}
stateSelect.addEventListener('change',()=>{demoState=stateSelect.value;A.refresh()});
const stateRow=el('div','avatar-preview-state');stateRow.append(label(t('Preview state','Состояние'),prefix+'state'),stateSelect);
stage.append(previewTag,preview,stateRow);
const controls=el('div','avatar-controls');
const shapeSection=el('section','avatar-section'), shapeGrid=el('div','avatar-shape-grid'), shapeName=el('span','avatar-selected-name');
const shapeHead=el('div','avatar-field-head');shapeHead.append(label(t('Shape','Форма')),shapeName);
shapeGrid.setAttribute('role','group');shapeGrid.setAttribute('aria-label',t('Shape','Форма'));
const shapeButtons=new Map();
for(const id of A.shapes){
 const b=button('avatar-shape-option');b.dataset.shape=id;b.title=shapes[id];b.setAttribute('aria-label',shapes[id]);b.append(el('span','avatar-shape-letter',shapes[id].slice(0,1)));shapeGrid.append(b);shapeButtons.set(id,b);
 b.addEventListener('click',()=>commit({shape:id}));
}
shapeSection.append(shapeHead,shapeGrid);
const materialSection=el('section','avatar-section'), materialGrid=el('div','avatar-material-grid');
materialGrid.setAttribute('role','group');materialGrid.setAttribute('aria-label',t('Material','Материал'));
for(const id of A.materials){const b=button('avatar-material-option',materials[id]);b.dataset.material=id;materialGrid.append(b);b.addEventListener('click',()=>commit({material:id}))}
materialSection.append(label(t('Material','Материал')),materialGrid);
const colorSection=el('section','avatar-section'),colorHead=el('div','avatar-field-head'),colorPicker=el('input','avatar-color-input');colorPicker.type='color';colorPicker.id=prefix+'color';colorPicker.setAttribute('aria-label',t('Custom color','Свой цвет'));
const colorValue=el('span','avatar-color-value');colorHead.append(label(t('Color','Цвет'),prefix+'color'),colorValue,colorPicker);
const colorGrid=el('div','avatar-swatch-grid');colorGrid.setAttribute('role','group');colorGrid.setAttribute('aria-label',t('Color palette','Палитра цветов'));
for(const color of palette){const b=button('avatar-swatch');b.dataset.color=color;b.style.setProperty('--swatch',color);b.title=color;b.setAttribute('aria-label',color);colorGrid.append(b);b.addEventListener('click',()=>commit({color}))}
colorPicker.addEventListener('input',()=>commit({color:colorPicker.value}));colorSection.append(colorHead,colorGrid);
const helperSection=el('section','avatar-section avatar-helper-section'),helperLabel=el('label','avatar-helper-label'),helperText=el('span','settings-label',t('Different colors for helpers','Разные цвета помощников')),helperToggle=el('input','avatar-helper-toggle');
helperToggle.type='checkbox';helperLabel.append(helperText,helperToggle);helperSection.append(helperLabel,el('p','settings-hint',t('Keep each helper recognizable by its own color. Turn off to use the chosen color everywhere.','Сохраняет индивидуальные цвета помощников. Отключите, чтобы выбранный цвет применялся ко всем.')));
helperToggle.addEventListener('change',()=>commit({helperColors:helperToggle.checked}));
const visibilitySection=el('section','avatar-section avatar-visibility-section'),visibilityLabel=el('label','avatar-helper-label'),visibilityToggle=el('input','avatar-helper-toggle avatar-visibility-toggle');
visibilityToggle.type='checkbox';visibilityLabel.append(el('span','settings-label',scoped?t('Show avatar in this chat','Показывать аватар в этом чате'):t('Show animated avatars','Показывать аватары')),visibilityToggle);
visibilitySection.append(visibilityLabel,el('p','settings-hint',scoped?t('Hide this avatar without losing its appearance.','Отключение сохранит выбранную внешность.'):t('Disable Bloub avatars in both workspaces and helper rows, without losing custom styles.','Отключить новые аватары в обоих режимах и у помощников, не теряя настройки.')));
visibilityToggle.addEventListener('change',()=>scoped?commit({hidden:!visibilityToggle.checked},true):commit({enabled:visibilityToggle.checked}));
const footer=el('div','avatar-editor-footer'),saved=el('span','settings-hint'),reset=button('settings-button',scoped?t('Use default','Как по умолчанию'):t('Reset','Сбросить'));saved.setAttribute('role','status');
reset.addEventListener('click',()=>{if(scoped){const ok=scope.reset();prefs=scope.read();paint();report(ok);}else commit(A.defaults);});
footer.append(saved,reset);
controls.append(visibilitySection,shapeSection,materialSection,colorSection);if(!scoped)controls.append(helperSection);controls.append(footer);editor.append(stage,controls);panel.append(lead,editor);
function paint(){
 shapeName.textContent=shapes[prefs.shape];
 for(const [id,b] of shapeButtons)b.setAttribute('aria-pressed',String(id===prefs.shape));
 for(const b of materialGrid.children)b.setAttribute('aria-pressed',String(b.dataset.material===prefs.material));
 for(const b of colorGrid.children)b.setAttribute('aria-pressed',String(b.dataset.color===prefs.color));
 colorPicker.value=prefs.color;colorValue.textContent=prefs.color.toUpperCase();helperToggle.checked=prefs.helperColors;
 visibilityToggle.checked=scoped?!prefs.hidden:prefs.enabled;
}
function report(ok){saved.textContent=ok?t('Saved automatically','Сохранено автоматически'):t('Could not save preferences','Не удалось сохранить настройки');A.refresh();}
function commit(patch,visibilityOnly=false){
 const ok=scoped?scope.write({...prefs,...patch},visibilityOnly):A.setPreferences({...prefs,...patch});
 prefs=scoped?scope.read():A.preferences();paint();report(ok);
}
paint();
// Actual outlines from the installed Bloub package, not additional WebGL players.
import('./node_modules/@meowsora/bloub-core/dist/catalog/contours.js').then(({contours})=>{
 const ns='http://www.w3.org/2000/svg';
 for(const [id,b] of shapeButtons){
  if(!contours[id])continue;
  const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','-120 -120 240 240');svg.setAttribute('aria-hidden','true');
  const body=document.createElementNS(ns,'path');body.setAttribute('d',contours[id]);body.setAttribute('fill','currentColor');svg.append(body);
  for(const x of [-25,25]){const eye=document.createElementNS(ns,'rect');eye.setAttribute('x',x-8);eye.setAttribute('y','-24');eye.setAttribute('width','16');eye.setAttribute('height','39');eye.setAttribute('rx','8');eye.setAttribute('fill','var(--avatar-eye)');svg.append(eye)}
  b.replaceChildren(svg);
 }
}).catch(()=>{});
}
mountEditor(globalPanel);
let currentDialog=null;
function openChat(library,id,row){
 const get=()=>library.chat(id);
 if(!get()||get().lock)return;
 if(currentDialog?.open)currentDialog.close();
 const dialog=el('dialog','settings avatar-chat-dialog');currentDialog=dialog;
 dialog.setAttribute('aria-labelledby','chat-avatar-title');dialog.setAttribute('closedby','any');
 const page=el('section','settings-page avatar-chat-page'),header=el('header','settings-page-header'),heading=el('h2','settings-page-title',I18n.t('chat.avatar'));heading.id='chat-avatar-title';
 const close=document.createElement('close-button');close.setAttribute('label',t('Close','Закрыть'));
 dialog.addEventListener('dismiss',()=>dialog.close());close.addEventListener('click',()=>{if(dialog.open)dialog.close();});header.append(heading,close);
 const title=el('p','avatar-chat-title',library.titleOf(get())||I18n.t('chat.new'));
 const content=el('div','avatar-chat-content');
 const read=()=>{const record=get()?.avatarAppearance;return {...A.preferences(),...(A.chatStyle(record)||{}),hidden:record?.hidden===true}};
 function update(value){
  const record=get();if(!record||record.lock)return false;
  return !!library.update(id,{avatarAppearance:value});
 }
 const scope={read,write(v,visibilityOnly){
  const previous=get()?.avatarAppearance;
  const style=visibilityOnly?A.chatStyle(previous):{shape:v.shape,material:v.material,color:v.color};
  return update(v.hidden||style?{hidden:!!v.hidden,style}:null);
 },reset:()=>update(null)};
 page.append(header,title,content);dialog.append(page);document.body.append(dialog);mountEditor(content,scope);
 const ground=window.GlassGround?.hold(dialog);
 dialog.addEventListener('close',()=>{ground?.();dialog.remove();if(currentDialog===dialog)currentDialog=null;library.flush?.();if(row?.isConnected)row.focus({preventScroll:true});},{once:true});
 dialog.showModal();
}
window.AvatarSettings=Object.freeze({openChat});
})();
