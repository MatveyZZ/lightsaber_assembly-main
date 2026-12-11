'use strict';
const KEY='sword-workshop.v2', $=(s,r=document)=>r.querySelector(s), A=n=>`assets/asset-${String(n).padStart(3,'0')}.png`;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let data={swords:[],draft:null,audio:{music:70,sound:70,lastMusic:70,lastSound:70}};
try{const v=JSON.parse(localStorage.getItem(KEY));if(v&&Array.isArray(v.swords))data={...data,...v,audio:{...data.audio,...v.audio}};}catch(e){}
function persist(){try{localStorage.setItem(KEY,JSON.stringify(data));return true;}catch(e){return false;}}
const partStyles=['steel','copper','neon','obsidian','frost'];
const handles=['Стальная','Медная','Неоновая','Обсидиановая','Ледяная'].map((name,i)=>({name,src:`assets/parts/handle-${partStyles[i]}-pixel.png`}));
const emitters=['Стальной','Медный','Неоновый','Обсидиановый','Ледяной'].map((name,i)=>({name,src:`assets/parts/emitter-${partStyles[i]}-pixel.png`}));
const crystals=['Алмаз','Призма','Игла','Кварц','Ромб','Двойной','Классический'].map((name,i)=>({name,src:`assets/parts/part-${i+8}.png`}));
// Migrate indices once, preserving a backup of the previous collection.
if(data.partsVersion!==3){
 const old=localStorage.getItem(KEY);if(old&&!localStorage.getItem(KEY+'.before-five-parts')){try{localStorage.setItem(KEY+'.before-five-parts',old)}catch(e){}}
 const remap=[0,1,0,2,4,3,0];
 [...data.swords,...(data.draft?[data.draft]:[])].forEach(s=>{s.handle=remap[s.handle]??0;s.emitter=remap[s.emitter]??0;});
 data.partsVersion=3;persist();
}
function sprite(p,cls=''){return `<img class="${cls}" src="${p.display||p.src}" alt="${p.name}" draggable="false">`;}
const icon=(n,label,action,extra='')=>`<button class="icon" type="button" aria-label="${label}" data-action="${action}" ${extra}><img src="${A(n)}" alt=""></button>`;
const button=(label,action,extra='')=>`<button class="metal" type="button" data-action="${action}" ${extra}>${label}</button>`;
function topbar(save=false,back=false){return `<nav class="tools" aria-label="Навигация">${icon(28,'Главное меню','home')}${icon(30,'Настройки','settings')}</nav>${save?`<div class="top-right">${icon(36,'Сохранить меч','save')}${data.draft?.id?icon(91,'Назад в каталог','catalog'):''}</div>`:back?`<div class="top-right">${icon(91,'Вернуться в каталог','catalog')}</div>`:''}`;}
// All views share the same assembly coordinates and mounting axis.
// Calibrated from opaque connector bounds; every mounting diameter is 64 units.
const handleGeometry=[{"w": 360, "h": 113.778, "axis": 0.535, "port": 64}, {"w": 360, "h": 133.02, "axis": 0.5294811320754716, "port": 64}, {"w": 360, "h": 148.634, "axis": 0.508235294117647, "port": 64}, {"w": 360, "h": 123.964, "axis": 0.49883720930232556, "port": 64}, {"w": 360, "h": 120.651, "axis": 0.5456852791878173, "port": 64}];
const emitterGeometry=[{"w": 230, "h": 99.965, "axis": 0.5198300283286119, "port": 64}, {"w": 230, "h": 121.263, "axis": 0.5291666666666667, "port": 64}, {"w": 230, "h": 121.532, "axis": 0.5168067226890757, "port": 64}, {"w": 230, "h": 97.7, "axis": 0.5189873417721519, "port": 64}, {"w": 230, "h": 113.398, "axis": 0.5273972602739726, "port": 64}];
const nozzleGeometry=[{"inset": 3, "y": -1.558, "opening": 56}, {"inset": 3, "y": -3.2, "opening": 56}, {"inset": 3, "y": -1.362, "opening": 56}, {"inset": 3, "y": -1.855, "opening": 56}, {"inset": 3, "y": -0.621, "opening": 56}];
function beamProfile(crystal,nozzle,length,second=false){
 // Coordinates live in the common 110-unit light envelope. All crystals retain
 // a broad root, while their body, facets and tip differ visibly.
 const lo=50-nozzle.opening/110*50,hi=100-lo;
 const profiles=[
  [[0,lo],[65,lo-3],[82,lo+1],[100,50],[82,hi-1],[65,hi+3],[0,hi]],
  [[0,lo],[95,lo],[100,lo+10],[100,hi-10],[95,hi],[0,hi]],
  [[0,lo],[28,lo],[100,50],[28,hi],[0,hi]],
  [[0,lo],[12,32],[83,32],[100,50],[83,68],[12,68],[0,hi]],
  [[0,lo],[20,lo],[62,12],[100,50],[62,88],[20,hi],[0,hi]],
  [[0,lo],[91,lo],[100,lo+11],[91,47],[0,47]],
  [[0,lo],[98.5,lo],[99.5,lo+6],[100,lo+16],[100,hi-16],[99.5,hi-6],[98.5,hi],[0,hi]]
 ];
 let points=profiles[crystal]||profiles[0];
 if(crystal===5&&second)points=points.map(([x,y])=>[x,100-y]);
 return `top:0;height:100%;transform:none;clip-path:polygon(${points.map(([x,y])=>`${x}% ${y}%`).join(',')})`;
}
function model(s,{exploded=false,lit=false,mini=false,stage=0}={}){
 if(stage)exploded=stage>=3;
 const hi=handles[s.handle]?s.handle:0,ei=emitters[s.emitter]?s.emitter:0;
 const h=handles[hi],e=emitters[ei],c=crystals[s.crystal]||crystals[0],hg=handleGeometry[hi],eg=emitterGeometry[ei],nozzle=nozzleGeometry[ei];
 const gap=exploded?200:-8,bladeLength=(!stage&&!exploded&&!mini)?1000:0,total=stage?hg.w+200+eg.w:hg.w+gap+eg.w+bladeLength,axis=125,canvasH=260;
 const showEmitter=stage!==1,origin=stage===1?(total-hg.w)/2:stage===2?(total-hg.w-gap-eg.w)/2:0;
 const place=(x,y,w,h)=>`left:${x/total*100}%;top:${y/canvasH*100}%;width:${w/total*100}%;height:${h/canvasH*100}%`;
 const port=Math.max(hg.port,eg.port),neck=exploded||!showEmitter?'':`<div class="coupler" style="${place(origin+hg.w-9,axis-32,10,64)}" aria-hidden="true"></div>`;
 return `<div class="sword assembly ${exploded?'exploded':''} ${lit?'lit':''} ${mini?'mini':''}" style="--hue:${s.hue};--blade:hsl(${s.hue} 100% 65%);aspect-ratio:${total}/${canvasH}" aria-label="${esc(s.name)}: ${h.name}, ${e.name}, ${c.name}"><div class="sword-handle" style="${place(origin,axis-hg.h*hg.axis,hg.w,hg.h)}">${sprite(h)}</div>${exploded?`<div class="sword-crystal" style="${place(hg.w+(gap-152)/2,axis-38,152,76)}">${sprite(c)}</div>`:''}${showEmitter?`<div class="sword-emitter emitter-${ei}" style="${place(origin+hg.w+gap,axis-eg.h*eg.axis,eg.w,eg.h)}">${sprite(e)}</div>`:''}${neck}<div class="blade nozzle-${ei} blade-shape-${s.crystal}" data-crystal="${s.crystal}" style="${place(hg.w+gap+eg.w-nozzle.inset,axis+nozzle.y-55,bladeLength+nozzle.inset,110)}"><i class="blade-aura"></i><i class="blade-root"></i><span class="beam beam-one" style="${beamProfile(s.crystal,nozzle,bladeLength+nozzle.inset)}"><i class="energy-packet"></i><i class="energy-thread"></i></span>${s.crystal===5?`<span class="beam beam-two" style="${beamProfile(s.crystal,nozzle,bladeLength+nozzle.inset,true)}"><i class="energy-packet"></i><i class="energy-thread"></i></span>`:''}<svg class="electric-arc arc-top" viewBox="0 0 120 30" aria-hidden="true"><path d="M2 23 L23 17 L34 21 L48 7 L60 14 L79 10 L91 20 L118 24"/></svg><svg class="electric-arc arc-bottom" viewBox="0 0 120 30" aria-hidden="true"><path d="M2 7 L21 14 L37 9 L55 24 L67 16 L81 20 L99 9 L118 5"/></svg></div></div>`;
}
function fresh(){let i=1;while(data.swords.some(s=>s.name===`Без имени ${i}`))i++;return {id:null,name:`Без имени ${i}`,handle:0,emitter:0,crystal:0,hue:190,dirty:false};}
let route='home',step=1,catalogPage=0,selectedId=null,lit=false,settingsReturn=null,offsets={1:0,2:0,3:0},pendingLeave=null,previousFocus=null,dialogContext={};
function navigate(next){if(location.hash.slice(1)===next){parseRoute();return;}location.hash=next;}
function getSword(){return data.swords.find(s=>s.id===selectedId)||data.draft;}
function startNew(force=false){if(!force&&data.swords.length>=MAX_SWORDS){showDialog(route==='catalog'?'full':'full-home');return;}data.draft=fresh();persist();offsets={1:0,2:0,3:0};navigate('constructor/1');}
function leave(next){if(data.draft?.dirty&&(route.startsWith('constructor')||route==='preview/editor')){pendingLeave=next;showDialog('unsaved');}else navigate(next);}
function parseRoute(){route=location.hash.slice(1)||'home';if(route.startsWith('constructor')){step=Math.min(4,Math.max(1,Number(route.split('/')[1])||1));if(!data.draft)data.draft=fresh();}if(route.startsWith('preview/')){selectedId=route.split('/')[1]==='editor'?null:route.split('/')[1];if(selectedId&&!data.swords.some(s=>s.id===selectedId)){navigate('catalog');return;}if(!selectedId&&!data.draft)data.draft=fresh();}render();}
function render(){const root=$('#app');root.className='app';let s='';
 if(route==='home'){root.classList.add('home');s=`<h1 class="home-title">МАСТЕРСКАЯ МЕЧЕЙ</h1><div class="top-right">${icon(30,'Настройки','settings')}</div><div class="home-actions">${button('Новый меч','new')}${button('Каталог','catalog')}</div>`;}
 else if(route==='catalog'){root.classList.add('room');const count=5;catalogPage=Math.max(0,Math.min(catalogPage,count-1));s=topbar()+`<div class="top-right">${icon(27,'Создать новый меч','new')}</div><section class="catalog-panel"><h1>КАТАЛОГ</h1><div class="slots">`;for(let i=0;i<4;i++){const v=data.swords[catalogPage*4+i];s+=`<article class="slot ${v?'filled':'empty'}" ${v?`data-id="${v.id}"`:''}><div class="slot-name">${v?icon(32,'Переименовать '+esc(v.name),'rename',`data-id="${v.id}"`):''}<span>${v?esc(v.name):'Пустой слот'}</span></div><div class="slot-frame">${v?model(v,{mini:true}):''}</div><div class="slot-actions">${v?icon(31,'Просмотреть '+esc(v.name),'view',`data-id="${v.id}"`)+icon(29,'Удалить '+esc(v.name),'delete',`data-id="${v.id}"`):icon(27,'Создать меч в пустом слоте','new')}</div></article>`;}s+=`</div><nav class="pagination" aria-label="Страницы каталога">${icon(33,'Предыдущая страница','page-prev',catalogPage===0?'disabled':'')}<output>${catalogPage+1}/${count}</output>${icon(26,'Следующая страница','page-next',catalogPage===count-1?'disabled':'')}</nav></section>`;}
 else if(route.startsWith('constructor')){root.classList.add('workbench');s=topbar(true)+`<div class="editor-name"><button class="name-button" data-action="rename">${esc(data.draft.name)}</button>${icon(32,'Переименовать меч','rename')}</div><section class="work-area" aria-label="Собираемый меч">${model(data.draft,{stage:step})}</section><section class="editor-bottom"><div class="module-row"><nav class="modules" aria-label="Этапы сборки">${['Рукоять','Эмиттер','Кристалл','Цвет'].map((v,i)=>`<button data-action="step" data-step="${i+1}" aria-label="${i+1}. ${v}" ${step===i+1?'aria-current="step"':''}>${i+1}</button>`).join('')}</nav><h2>${['Рукоять','Эмиттер','Форма кристалла','Цвет клинка'][step-1]}</h2>${button('Собрать меч','assemble')}</div><div class="parts-tray">${step===4?colorSlider():carousel()}</div></section>`;}
 else if(route.startsWith('preview/')){root.classList.add('workbench');const v=getSword();s=topbar(false,true)+`<section class="preview-model ${lit?'energized':''}" aria-label="Предпросмотр меча">${model(v,{lit})}</section><section class="preview-controls"><div class="preview-name"><span>${esc(v.name)}</span>${icon(32,'Переименовать меч','rename',selectedId?`data-id="${selectedId}"`:'')}</div><div class="preview-buttons">${button(lit?'Выключить':'Включить','power')}${button('Редактировать','edit')}${!selectedId?button('Сохранить','save'):''}</div></section>`;}
 else if(route==='settings'){root.classList.add('room');s=`<div class="top-right">${icon(81,'Закрыть настройки','close-settings')}</div><section class="settings-panel"><h1>НАСТРОЙКИ</h1>${soundRow('music','Громкость музыки')}${soundRow('sound','Громкость звуков')}</section>`;}
 else {navigate('home');return;}root.innerHTML=s;root.dataset.route=route;document.title=(route==='home'?'Мастерская мечей':route==='catalog'?'Каталог':route==='settings'?'Настройки':route.startsWith('preview')?'Предпросмотр':'Конструктор')+' — Мастерская мечей';}
function carousel(){const list=step===1?handles:step===2?emitters:crystals,prop=step===1?'handle':step===2?'emitter':'crystal';let cards='';for(let i=0;i<4;i++){const ix=(offsets[step]+i)%list.length;cards+=`<button class="part-card ${data.draft[prop]===ix?'selected':''}" aria-label="${list[ix].name}" aria-pressed="${data.draft[prop]===ix}" data-action="part" data-index="${ix}">${sprite(list[ix],step===3?'tinted':'')}<span>${list[ix].name}</span></button>`;}return `${icon(33,'Предыдущие детали','carousel-prev')}<div class="part-cards" style="--hue:${data.draft.hue}">${cards}</div>${icon(26,'Следующие детали','carousel-next')}`;}
function colorSlider(){return `<div class="color-control"><label for="hue">Цвет кристалла и клинка</label><div class="range-frame color-range"><input id="hue" type="range" min="0" max="360" value="${data.draft.hue}" aria-label="Цвет кристалла и клинка"></div><output id="color-value" style="--swatch:hsl(${data.draft.hue} 100% 65%)"><i></i><span>${data.draft.hue}°</span></output></div>`;}
function soundRow(key,label){const v=data.audio[key];return `<div class="sound-row"><label for="${key}-range">${label}:</label><div class="sound-controls">${icon(v?82:83,(v?'Выключить':'Включить')+(key==='music'?' музыку':' звуки'),'mute',`data-channel="${key}" aria-pressed="${v===0}"`)}<div class="range-frame sound-range" style="--level:${v}%"><input id="${key}-range" data-channel="${key}" type="range" min="0" max="100" value="${v}" aria-label="${label}"></div><div class="percent"><input type="number" min="0" max="100" value="${v}" data-channel="${key}" aria-label="${label} в процентах"><span>%</span></div></div></div>`;}
function markDirty(){data.draft.dirty=true;persist();}
const MAX_SWORDS=20;
function saveSword(after){const d=data.draft;if(!d)return;if(!data.swords.some(s=>s.id===d.id)&&data.swords.length>=MAX_SWORDS){showDialog('full-home');return;}const name=d.name.trim();if(name.length<3||name.length>20){showDialog('message',{message:'Имя меча должно содержать от 3 до 20 символов.'});return;}if(data.swords.some(s=>s.name.toLocaleLowerCase()===name.toLocaleLowerCase()&&s.id!==d.id)){showDialog('duplicate');return;}const backup=JSON.stringify(data);d.name=name;d.id=d.id||crypto.randomUUID();d.dirty=false;const v={...d};delete v.dirty;const i=data.swords.findIndex(s=>s.id===d.id);if(i<0)data.swords.push(v);else data.swords[i]=v;if(!persist()){data=JSON.parse(backup);showDialog('message',{message:'Не удалось сохранить меч. Разрешите браузеру хранить данные сайта.'});return;}showDialog('success',{after:after||(()=>{catalogPage=Math.floor(data.swords.findIndex(s=>s.id===d.id)/4);navigate('catalog');})});}
function showDialog(kind,context={}){const dialog=$('#dialog');if(dialog.open)dialog.close();previousFocus=document.activeElement;dialogContext={...context,kind};const copy={full:'Свободных слотов для создания меча нет. При создании нового меча первый меч в "Каталоге" будет удалён.','full-home':'Свободных слотов для создания меча нет. Удалите ненужные мечи из каталога',unsaved:'Текущий меч не сохранён. При выходе прогресс потеряется. Сохранить меч?',duplicate:'Имя меча совпадает с именем другого сохранённого меча. Смените имя на другое.',success:'Меч успешно сохранён!',delete:'Вы уверены, что хотите удалить меч?',message:context.message};let body,actions;if(kind==='rename'){const v=context.id?data.swords.find(x=>x.id===context.id):data.draft;dialogContext.sword=v;body=`<label class="rename-label" for="sword-name">Имя меча</label><input id="sword-name" class="rename-input" minlength="3" maxlength="20" value="${esc(v.name)}" autocomplete="off"><p class="field-hint">От 3 до 20 символов</p><p id="name-error" role="alert"></p>`;actions=button('Сохранить','confirm-rename')+button('Отмена','dismiss');}else{body=`<p>${esc(copy[kind]||'')}</p>`;actions=kind==='full'?button('Всё равно создать','full-create')+button('Каталог','full-catalog')+button('Отмена','full-cancel'):kind==='unsaved'?button('Сохранить и выйти','save-leave')+button('Выйти','discard')+button('Отмена','dismiss'):kind==='delete'?button('Удалить','confirm-delete')+button('Отмена','dismiss'):button('Хорошо','dismiss');}dialog.classList.toggle('catalog-full',kind==='full');dialog.innerHTML=`<div class="dialog-content"><h2>${kind==='success'?'УСПЕХ':kind==='rename'?'ИМЯ МЕЧА':'ВНИМАНИЕ'}</h2>${body}<div class="dialog-actions">${actions}</div></div>`;dialog.showModal();if(kind==='rename'){$('#sword-name').focus();$('#sword-name').select();}}
function closeDialog(){const ctx=dialogContext;$('#dialog').close();if(ctx.kind==='success'&&ctx.after)ctx.after();else previousFocus?.focus();}
function rename(){const input=$('#sword-name'),name=input.value.trim(),s=dialogContext.sword;const exists=data.swords.some(x=>x.id!==s.id&&x.name.toLocaleLowerCase()===name.toLocaleLowerCase());if(name.length<3||name.length>20||exists){$('#name-error').textContent=exists?'Это имя уже занято. Выберите другое.':'Введите от 3 до 20 символов.';input.focus();return;}const old=s.name;s.name=name;if(dialogContext.id){if(data.draft?.id===s.id)data.draft.name=name;}else s.dirty=true;if(!persist()){s.name=old;$('#name-error').textContent='Не удалось сохранить имя в браузере.';return;}closeDialog();render();}
function setVolume(key,value){value=Math.round(Math.max(0,Math.min(100,Number(value)||0)));data.audio[key]=value;if(value>0)data.audio[key==='music'?'lastMusic':'lastSound']=value;persist();applyAudio();const range=$(`#${key}-range`);if(!range)return;range.value=value;range.parentElement.style.setProperty('--level',`${value}%`);const row=range.closest('.sound-controls');$('input[type=number]',row).value=value;const b=$('[data-action=mute]',row);$('img',b).src=A(value?82:83);b.setAttribute('aria-pressed',String(value===0));b.setAttribute('aria-label',(value?'Выключить':'Включить')+(key==='music'?' музыку':' звуки'));}
// Original synthetic ambient pad and interface sounds; start after a user gesture.
let audioContext,musicGain,soundGain,hum;
function initAudio(){if(audioContext){audioContext.resume();return;}try{audioContext=new (window.AudioContext||window.webkitAudioContext)();musicGain=audioContext.createGain();musicGain.connect(audioContext.destination);soundGain=audioContext.createGain();soundGain.connect(audioContext.destination);startMelody();applyAudio();}catch(e){}}
// Original calm melody: soft bell notes over slow broken chords, 72 BPM.
let melodyTimer,nextBeat=0,melodyBeat=0;
function startMelody(){
 const tune=[76,null,79,83,81,null,79,76,74,null,76,79,78,null,74,null,72,null,76,79,83,null,81,79,74,null,78,81,79,78,76,null];
 const chords=[[48,55,60,64],[45,52,57,60],[41,48,53,57],[43,50,55,59]];
 function note(midi,time,length,level){const o=audioContext.createOscillator(),g=audioContext.createGain();o.type='sine';o.frequency.value=440*Math.pow(2,(midi-69)/12);g.gain.setValueAtTime(0,time);g.gain.linearRampToValueAtTime(level,time+.045);g.gain.exponentialRampToValueAtTime(.0001,time+length);o.connect(g);g.connect(musicGain);o.start(time);o.stop(time+length+.05);o.onended=()=>{o.disconnect();g.disconnect();};}
 nextBeat=audioContext.currentTime+.1;
 const schedule=()=>{while(nextBeat<audioContext.currentTime+.25){const i=melodyBeat%32,chord=chords[Math.floor(i/8)];if(tune[i]!==null)note(tune[i],nextBeat,1.8,.18);if(i%2===0)note(chord[(i/2)%4],nextBeat,2.4,.12);nextBeat+=60/72/2;melodyBeat++;}};
 schedule();melodyTimer=setInterval(schedule,100);
}
function applyAudio(){if(!audioContext)return;musicGain.gain.setValueAtTime(data.audio.music/100*.2,audioContext.currentTime);soundGain.gain.setValueAtTime(data.audio.sound/100*.2,audioContext.currentTime);}
function clickSound(){if(!audioContext||!data.audio.sound)return;const o=audioContext.createOscillator(),g=audioContext.createGain();o.frequency.setValueAtTime(700,audioContext.currentTime);o.frequency.exponentialRampToValueAtTime(350,audioContext.currentTime+.06);g.gain.setValueAtTime(.12,audioContext.currentTime);g.gain.exponentialRampToValueAtTime(.001,audioContext.currentTime+.08);o.connect(g);g.connect(soundGain);o.start();o.stop(audioContext.currentTime+.09);}
function setHum(on){if(hum){hum.stop();hum=null;}if(on&&audioContext){hum=audioContext.createOscillator();const g=audioContext.createGain();hum.type='triangle';hum.frequency.value=95;g.gain.value=.14;hum.connect(g);g.connect(soundGain);hum.start();}}
document.addEventListener('click',event=>{const b=event.target.closest('[data-action]');if(!b||b.disabled)return;initAudio();clickSound();const a=b.dataset.action;switch(a){
case 'home':leave('home');break;case 'new':startNew();break;case 'catalog':leave('catalog');break;
case 'settings':settingsReturn=route;sessionStorage.setItem('sword-settings-return',route);navigate('settings');break;
case 'close-settings':navigate(settingsReturn||sessionStorage.getItem('sword-settings-return')||'home');break;
case 'step':navigate('constructor/'+b.dataset.step);break;
case 'carousel-next':case 'carousel-prev':{const n=step===1?handles.length:step===2?emitters.length:crystals.length;offsets[step]=(offsets[step]+(a==='carousel-next'?1:-1)+n)%n;render();break;}
case 'part':data.draft[step===1?'handle':step===2?'emitter':'crystal']=Number(b.dataset.index);markDirty();render();break;
case 'assemble':navigate('preview/editor');break;case 'power':lit=!lit;setHum(lit);$('.preview-model .sword').classList.toggle('lit',lit);$('.preview-model').classList.toggle('energized',lit);b.textContent=lit?'Выключить':'Включить';b.setAttribute('aria-pressed',String(lit));break;case 'save':saveSword();break;
case 'view':lit=false;setHum(false);navigate('preview/'+b.dataset.id);break;
case 'edit':if(selectedId){data.draft={...getSword(),dirty:false};persist();}lit=false;setHum(false);navigate('constructor/1');break;
case 'rename':showDialog('rename',{id:b.dataset.id||null});break;case 'confirm-rename':rename();break;
case 'delete':showDialog('delete',{id:b.dataset.id});break;
case 'confirm-delete':{const backup=JSON.stringify(data);data.swords=data.swords.filter(s=>s.id!==dialogContext.id);if(data.draft?.id===dialogContext.id)data.draft=null;if(!persist()){data=JSON.parse(backup);showDialog('message',{message:'Не удалось удалить меч из хранилища.'});return;}closeDialog();render();break;}
case 'full-create':{const backup=JSON.stringify(data);if(data.swords.length>=MAX_SWORDS){const removed=data.swords.shift();if(data.draft?.id===removed.id)data.draft=null;if(!persist()){data=JSON.parse(backup);showDialog('message',{message:'Не удалось удалить первый меч из хранилища. Новый меч не создан.'});break;}}$('#dialog').close();startNew(true);break;}
case 'full-catalog':$('#dialog').close();navigate('catalog');break;
case 'full-cancel':$('#dialog').close();navigate('home');break;
case 'dismiss':closeDialog();break;case 'save-leave':$('#dialog').close();saveSword(()=>navigate(pendingLeave||'home'));break;
case 'discard':data.draft=null;persist();$('#dialog').close();navigate(pendingLeave||'home');break;
case 'page-next':catalogPage++;render();break;case 'page-prev':catalogPage--;render();break;
case 'mute':{const key=b.dataset.channel;setVolume(key,data.audio[key]?0:data.audio[key==='music'?'lastMusic':'lastSound']||70);break;}
}});
document.addEventListener('input',e=>{const el=e.target;if(el.id==='hue'){data.draft.hue=Number(el.value);markDirty();document.querySelectorAll('.sword,.part-cards').forEach(s=>{s.style.setProperty('--hue',el.value);s.style.setProperty('--blade',`hsl(${el.value} 100% 65%)`);});$('#color-value').style.setProperty('--swatch',`hsl(${el.value} 100% 65%)`);$('#color-value span').textContent=el.value+'°';}if(el.dataset.channel){initAudio();setVolume(el.dataset.channel,el.value);}});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='sword-name'){e.preventDefault();rename();}});
$('#dialog').addEventListener('cancel',()=>{if(dialogContext.kind==='full')navigate('home');if(dialogContext.kind==='success'&&dialogContext.after)dialogContext.after();});
window.addEventListener('hashchange',()=>{if(!location.hash.startsWith('#preview')){lit=false;setHum(false);}parseRoute();});
window.addEventListener('pagehide',persist);
document.addEventListener('visibilitychange',()=>{if(audioContext){if(document.hidden)audioContext.suspend();else audioContext.resume();}});
parseRoute();
