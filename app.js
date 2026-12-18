/* Dictado rítmico y melódico. Sin dependencias salvo VexFlow (vendor/vexflow.js) para la partitura. */
(()=>{
const VF=window.Vex&&(Vex.Flow||Vex);
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const U=12; // unidades por pulso (sirve para semicorcheas y tresillos)

/* ---------- azar con semilla: el mismo link da los mismos ejercicios ---------- */
function rng(seed){let a=seed>>>0||1;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const pick=(r,arr,w)=>{if(!w)return arr[Math.floor(r()*arr.length)];let s=w.reduce((a,b)=>a+b,0),x=r()*s;for(let i=0;i<arr.length;i++){x-=w[i];if(x<=0)return arr[i]}return arr[arr.length-1]};

/* ---------- figuras ---------- */
const FIGS=[['8','Corcheas'],['16','Semicorcheas'],['r','Silencios'],['dot','Puntillos'],['tie','Ligaduras'],['3','Tresillos'],['sync','Síncopas y contratiempos']];
// estado de cada casilla: 0 = sigue sonando lo anterior, 1 = golpe, 2 = silencio
const PAT=[
 {s:[1,0,0,0],f:[],w:.6},
 {s:[1,0,1,0],f:['8']},
 {s:[1,1,1,1],f:['16']},
 {s:[1,0,1,1],f:['16']},
 {s:[1,1,1,0],f:['16']},
 {s:[2,0,0,0],f:['r'],w:.5},
 {s:[1,0,2,0],f:['8','r']},
 {s:[2,0,1,0],f:['8','sync']},
 {s:[2,1,1,1],f:['16','r']},
 {s:[1,1,2,0],f:['16','r'],w:.5},
 {s:[1,0,0,1],f:['16','dot']},
 {s:[1,1,0,0],f:['16','dot'],w:.6},
 {s:[1,1,0,1],f:['16','sync']},
 {s:[0,0,1,0],f:['8'],tie:1},
 {s:[0,0,0,0],f:[],tie:1,w:.5},
 {s:[0,0,1,1],f:['16'],tie:1,w:.6},
 {s:[0,1,1,1],f:['16','tie'],tie:1,w:.5},
 {s:[1,1,1],sub:3,f:['3']},
 {s:[1,0,1],sub:3,f:['3'],w:.6},
 {s:[2,1,1],sub:3,f:['3','r'],w:.5},
];
function okPat(p,figs){if(!p.f.every(x=>figs.includes(x)))return false;if(p.tie&&!(figs.includes('tie')||figs.includes('dot')))return false;return true}

function genRhythm(r,o){
 const n=o.ts*o.b,beats=[];let last=1;
 for(let i=0;i<n;i++){
  let c=PAT.filter(p=>okPat(p,o.figs)&&!(p.tie&&(i===0||last!==1)));
  // ligaduras dentro del compás o entre compases solo si se pidieron ligaduras; con puntillo solo dentro del compás
  if(!o.figs.includes('tie'))c=c.filter(p=>!p.tie||(i%o.ts!==0&&p.s.join('')==='0010'&&beats[i-1].s.join('')==='1000'));
  const p=pick(r,c,c.map(x=>x.w||1));
  beats.push({sub:p.sub||4,s:p.s.slice()});
  const st=p.s.filter(Boolean);if(st.length)last=st[st.length-1];
 }
 return beats;
}

function events(beats){
 const ev=[];beats.forEach((b,bi)=>{const st=U/b.sub;b.s.forEach((v,ci)=>{if(v)ev.push({t:bi*U+ci*st,r:v===2})})});
 if(!ev.length||ev[0].t>0)ev.unshift({t:0,r:true});
 const T=beats.length*U;ev.forEach((e,i)=>e.d=(i+1<ev.length?ev[i+1].t:T)-e.t);
 return ev;
}

/* ---------- de eventos a figuras escribibles ---------- */
function notate(ev,beats,ts){
 const pcs=[];
 ev.forEach((e,ei)=>{let t=e.t;const end=e.t+e.d;while(t<end){const be=(Math.floor(t/U)+1)*U,pe=Math.min(end,be);pcs.push({t,d:pe-t,r:e.r,ev:ei,beat:Math.floor(t/U),k:e.k});t=pe}});
 const out=[],bar=t=>Math.floor(t/(ts*U));
 for(let i=0;i<pcs.length;i++){
  const p={...pcs[i]},bp=(p.t%(ts*U))/U;
  if(p.t%U===0&&p.d===U){
   let k=1;while(i+k<pcs.length&&pcs[i+k].ev===p.ev&&pcs[i+k].d===U&&bar(pcs[i+k].t)===bar(p.t))k++;
   let take=1;
   if(p.r){if(k>=ts&&bp===0){take=ts;p.wr=true}else if(k>=2&&ts===4&&bp%2===0)take=2}
   else if(k>=4&&ts===4&&bp===0)take=4;
   else if(k>=3&&ts>=3&&bp===0)take=3;
   else if(k>=2&&(ts===3||bp%2===0))take=2;
   if(take>1){p.d=take*U;i+=take-1}
   else if(!p.r&&i+1<pcs.length&&pcs[i+1].ev===p.ev&&pcs[i+1].d===U/2&&beats[pcs[i+1].beat].sub===4&&bar(pcs[i+1].t)===bar(p.t)){p.d=U*1.5;i++}
  }
  p.trip=beats[p.beat]&&beats[p.beat].sub===3&&p.d<U;
  out.push(p);
 }
 out.forEach((p,i)=>p.tie=!p.r&&i+1<out.length&&out[i+1].ev===p.ev);
 return out;
}

const DMAP={48:['w',0],36:['h',1],24:['h',0],18:['q',1],12:['q',0],9:['8',1],6:['8',0],3:['16',0],4:['8',0],8:['q',0]};
function draw(el,pieces,o){
 el.innerHTML='';if(!VF){el.textContent='No se pudo cargar la partitura.';return}
 const ts=o.ts,nb=Math.ceil(pieces.reduce((a,p)=>Math.max(a,p.t+p.d),0)/(ts*U))||1;
 const bars=Array.from({length:nb},()=>[]);pieces.forEach(p=>bars[Math.floor(p.t/(ts*U))].push(p));
 const W=Math.max(300,el.clientWidth-12),dens=Math.max(...bars.map(b=>b.length)),minB=Math.max(230,dens*30+70);
 const per=Math.max(1,Math.min(nb,Math.floor((W-40)/minB))),rows=Math.ceil(nb/per),RH=o.mel?130:110,bw=(W-10)/per;
 const R=new VF.Renderer(el,VF.Renderer.Backends.SVG);R.resize(W,rows*RH+10);const ctx=R.getContext();
 const clef=o.mel?(o.c==='f'?'bass':'treble'):'percussion',rest=o.mel?(o.c==='f'?'d/3':'b/4'):'b/4';
 const notes=[];
 bars.forEach((bp,bi)=>{
  const row=Math.floor(bi/per),col=bi%per,first=col===0;
  const st=new VF.Stave(5+col*bw,5+row*RH+(o.mel?10:4),bw);
  if(first)st.addClef(clef);if(bi===0)st.addTimeSignature(ts+'/4');
  if(bi===nb-1)st.setEndBarType(VF.Barline.type.END);
  st.setContext(ctx).draw();
  const ns=bp.map(p=>{
   let [du,dots]=DMAP[p.d]||['q',0];if(p.wr)du='w';
   const key=p.r?rest:(o.mel?(p.key||rest):'b/4');
   const n=new VF.StaveNote({keys:[key],duration:du+(p.r?'r':''),clef,auto_stem:!!o.mel,stem_direction:o.mel?undefined:1,align_center:!!p.wr});
   if(dots&&!p.wr)VF.Dot.buildAndAttach([n],{all:true});
   if(p.col)n.setStyle({fillStyle:p.col,strokeStyle:p.col});
   p.n=n;return n});
  // tresillos
  let grp=[];const flush=()=>{if(grp.length)new VF.Tuplet(grp.map(p=>p.n),{num_notes:3,notes_occupied:2});grp=[]};
  bp.forEach((p,i)=>{if(p.trip&&(!grp.length||grp[0].beat===p.beat))grp.push(p);else{flush();if(p.trip)grp.push(p)}});flush();
  const v=new VF.Voice({num_beats:ts,beat_value:4}).setMode(VF.Voice.Mode.SOFT).addTickables(ns);
  new VF.Formatter().joinVoices([v]).formatToStave([v],st);
  // barras de corcheas por pulso
  const beams=[];let cur=[],cb=-1;
  bp.forEach(p=>{const du=(DMAP[p.d]||['q'])[0],bm=!p.r&&(du==='8'||du==='16');if(bm&&p.beat===cb)cur.push(p.n);else{if(cur.length>1)beams.push(new VF.Beam(cur));cur=bm?[p.n]:[];cb=p.beat}});
  if(cur.length>1)beams.push(new VF.Beam(cur));
  v.draw(ctx,st);beams.forEach(b=>b.setContext(ctx).draw());
  notes.push(...bp);
 });
 // tuplets dibujan sus corchetes
 pieces.forEach(p=>{if(p.n&&p.n.getTuplet&&p.n.getTuplet()&&!p.n.getTuplet().__d){const t=p.n.getTuplet();t.__d=1;t.setContext(ctx).draw()}});
 const rowOf=p=>Math.floor(Math.floor(p.t/(ts*U))/per);
 pieces.forEach((p,i)=>{const q=pieces[i+1];if(!(p.tie&&q&&q.n))return;
  if(rowOf(p)===rowOf(q))new VF.StaveTie({first_note:p.n,last_note:q.n,first_indices:[0],last_indices:[0]}).setContext(ctx).draw();
  else{new VF.StaveTie({first_note:p.n,first_indices:[0]}).setContext(ctx).draw();new VF.StaveTie({last_note:q.n,last_indices:[0]}).setContext(ctx).draw()}});
}

/* ---------- melodía ---------- */
const NAMES=['Do','Re','Mi','Fa','Sol','La','Si'],SEMI=[0,2,4,5,7,9,11];
const RANGE={g:[28,40,28],f:[16,28,21]}; // índice diatónico: octava*7+grado. [mín, máx, tónica]
const keyOf=i=>'cdefgab'[i%7]+'/'+Math.floor(i/7);
const freq=i=>440*Math.pow(2,(12*(Math.floor(i/7)+1)+SEMI[i%7]-69)/12);
function genMelody(r,o){
 const n=o.ts*o.b,beats=[];
 for(let i=0;i<n;i++){const c=[[1,0,0,0]];if(o.figs.includes('8'))c.push([1,0,1,0],[1,0,1,0]);if(i%o.ts!==0&&beats[i-1]&&beats[i-1].s.join('')==='1000'&&(o.figs.includes('tie')||o.figs.includes('dot')))c.push([0,0,0,0]);beats.push({sub:4,s:pick(r,c)})}
 if(beats[n-1].s.join('')==='1010')beats[n-1].s=[1,0,0,0];
 const ev=events(beats),[lo,hi,ton]=RANGE[o.c];let cur=ton;
 const steps=o.lv==='leap'?[-4,-3,-2,-1,1,2,3,4]:[-1,1,-1,1,-2,2,0];
 ev.forEach((e,i)=>{if(i===0){e.k=ton;return}
  let nx;for(let tries=0;tries<20;tries++){nx=cur+pick(r,steps);if(nx>=lo&&nx<=hi)break;nx=cur}
  e.k=cur=nx});
 const L=ev[ev.length-1];L.k=ton;
 if(ev.length>2){const P=ev[ev.length-2];if(Math.abs(P.k-ton)>(o.lv==='leap'?4:2))P.k=ton+(P.k>ton?1:-1)}
 return {beats,ev};
}

/* ---------- sonido ---------- */
let AC;
function ac(){if(!AC)AC=new(window.AudioContext||window.webkitAudioContext)();if(AC.state!=='running')AC.resume();return AC}
function tick(t,acc,D){const c=AC,o=c.createOscillator(),g=c.createGain();o.frequency.value=acc?1760:1180;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(acc?.18:.1,t+.002);g.gain.exponentialRampToValueAtTime(.0001,t+.04);o.connect(g).connect(D||c.destination);o.start(t);o.stop(t+.05)}
function hit(t,D){const c=AC,o=c.createOscillator(),g=c.createGain(),o2=c.createOscillator();o.type='triangle';o.frequency.setValueAtTime(900,t);o.frequency.exponentialRampToValueAtTime(600,t+.08);o2.frequency.value=1800;
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.7,t+.002);g.gain.exponentialRampToValueAtTime(.0001,t+.12);o.connect(g);o2.connect(g);g.connect(D||c.destination);o.start(t);o2.start(t);o.stop(t+.14);o2.stop(t+.03)}
function tone(t,f,d,D){const c=AC,g=c.createGain(),o=c.createOscillator(),o2=c.createOscillator();o.type='triangle';o.frequency.value=f;o2.frequency.value=f*2;const g2=c.createGain();g2.gain.value=.18;
 const end=t+Math.max(.15,d);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.5,t+.008);g.gain.exponentialRampToValueAtTime(.18,t+.25);g.gain.setValueAtTime(.18,end-.06);g.gain.exponentialRampToValueAtTime(.0001,end+.08);
 o.connect(g);o2.connect(g2).connect(g);g.connect(D||c.destination);o.start(t);o2.start(t);o.stop(end+.1);o2.stop(end+.1)}
let playT=0,OUT=null;
function stopPlay(){clearTimeout(playT);if(OUT){try{OUT.disconnect()}catch(e){}OUT=null}}
function playEx(ex,o,onEnd){
 ac();stopPlay();const D=OUT=AC.createGain();D.connect(AC.destination);const spb=60/o.bpm,t0=AC.currentTime+.15,cnt=o.ts,tot=(ex.beatsN)*spb;
 for(let i=0;i<cnt;i++)tick(t0+i*spb,i===0,D);
 const s=t0+cnt*spb;
 if(o.k==='r'){for(let i=0;i<ex.beatsN;i++)tick(s+i*spb,i%o.ts===0,D);ex.ev.forEach(e=>{if(!e.r)hit(s+e.t/U*spb,D)})}
 else{ex.ev.forEach(e=>{if(!e.r)tone(s+e.t/U*spb,freq(e.k),e.d/U*spb*.92,D)})}
 playT=setTimeout(()=>{OUT=null;(onEnd||(()=>{}))()},(cnt*spb+tot+.3)*1000);
}

/* ---------- guardado ---------- */
const LS='dictado_v1';let DB;try{DB=JSON.parse(localStorage.getItem(LS))||{}}catch(e){DB={}}
DB.hist=DB.hist||[];DB.sets=DB.sets||{};DB.opt=DB.opt||{};
const save=()=>{try{localStorage.setItem(LS,JSON.stringify(DB))}catch(e){}};
const today=()=>{const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()};

/* ---------- links de versiones ---------- */
const enc=o=>btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const dec=s=>{try{return JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g,'+').replace(/_/g,'/')))))}catch(e){return null}};
function readLink(){const m=location.hash.match(/v=([\w-]+)/);if(!m)return null;const v=dec(m[1]);if(!v||!v.k)return null;v.id=m[1].slice(0,40);return v}

/* ---------- estado ---------- */
const DEF={r:{k:'r',ts:4,b:1,bpm:70,figs:['8','16'],rep:0},m:{k:'m',ts:4,b:2,bpm:72,figs:['8'],c:'g',lv:'step',rep:0}};
let OPEN=false,O,EX,ANS,SET=null,IDX=0,SCORES=[],plays=0,checked=false;
const view=id=>{document.querySelectorAll('.view').forEach(v=>v.hidden=v.id!==id);scrollTo(0,0)};
function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),2200)}
const ICON={play:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>',stop:'<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>'};

function newEx(){
 stopPlay();delete $('#exPlay').dataset.on;
 const seed=SET?(SET.seed+IDX*7919):Math.floor(Math.random()*1e9),r=rng(seed);
 if(O.k==='r'){const beats=genRhythm(r,O);EX={beats,ev:events(beats),beatsN:beats.length};ANS=beats.map(b=>({sub:4,s:[0,0,0,0]}))}
 else{const m=genMelody(r,O);EX={beats:m.beats,ev:m.ev,beatsN:m.beats.length};ANS=EX.ev.map((e,i)=>e.r?null:(i===0?e.k:undefined))}
 plays=0;checked=false;renderEx();
}

function renderEx(){
 const k=O.k;
 $('#exTitle').textContent=SET?(SET.name||'Versión'):(k==='r'?'Dictado rítmico':'Dictado melódico');
 $('#exCount').textContent=SET?`${IDX+1} de ${SET.n}`:'';
 $('#exProg').style.width=SET?(IDX/SET.n*100)+'%':'0';
 $('#exProg').parentElement.hidden=!SET;
 $('#exInfo').textContent=`${O.ts}/4 · ${O.b} ${O.b>1?'compases':'compás'} · ♩ = ${O.bpm}`;
 updSub();
 $('#exOpts').innerHTML=SET?'':`<details class="optd" ${OPEN?'open':''}><summary>Ajustes del ejercicio</summary><div class="opts">${optsHTML()}</div></details>`;
 $('#exRes').innerHTML='';
 if(k==='r')renderGrid();else renderMel();
 renderActs();
}
function updSub(){const lim=O.rep>0;$('#exSub').textContent=checked?'Ya corregido: escuchalo las veces que quieras':(lim?`Te quedan ${Math.max(0,O.rep-plays)} escuchas`:(plays?'Escuchalo de nuevo si hace falta':'Tocá para escuchar. Primero suena un compás de cuenta.'));
 const b=$('#exPlay');b.innerHTML=ICON.play;b.disabled=lim&&!checked&&plays>=O.rep}
function optsHTML(){
 const ch=(a,v,l)=>`<button class="chip" data-o="${a}" data-v="${v}" aria-pressed="${String(O[a])===String(v)}">${l}</button>`;
 let h=[2,3,4].map(t=>ch('ts',t,t+'/4')).join('')+[1,2].map(b=>ch('b',b,b+(b>1?' compases':' compás'))).join('')+[60,70,80,90].map(b=>ch('bpm',b,'♩ '+b)).join('');
 if(O.k==='m')h+=ch('c','g','Clave de sol')+ch('c','f','Clave de fa')+ch('lv','step','Grados conjuntos')+ch('lv','leap','Con saltos');
 h+=FIGS.filter(([f])=>O.k==='r'||['8','tie','dot'].includes(f)).map(([f,l])=>`<button class="chip" data-f="${f}" aria-pressed="${O.figs.includes(f)}">${l}</button>`).join('');
 return h;
}

/* cuadrilla */
function renderGrid(res){
 const g=ANS,showT=O.figs.includes('3');let carry=0;
 const beats=g.map((b,bi)=>{
  const cells=b.s.map((v,ci)=>{const sus=v===0&&carry===1;if(v)carry=v;
   let cl='';if(res){const a=EX.beats[bi];if(a.sub===b.sub){cl=a.s[ci]===v?(v?' c-ok':''):' c-bad'}else cl=' c-bad'}
   return `<button class="cell${b.sub===3?' t3':''}${sus?' sus':''}${cl}" data-b="${bi}" data-c="${ci}" data-s="${v}" aria-label="Pulso ${bi%O.ts+1}, casilla ${ci+1}: ${['vacía','golpe','silencio'][v]}"></button>`}).join('');
  return `<div class="beat"><div class="bh"><span>${bi%O.ts===0?'Compás '+(Math.floor(bi/O.ts)+1)+' · ':''}${bi%O.ts+1}</span>${showT?`<button data-t="${bi}" aria-pressed="${b.sub===3}" aria-label="Tresillo en el pulso ${bi%O.ts+1}">3</button>`:''}</div><div class="cells">${cells}</div></div>`}).join('');
 $('#exInput').innerHTML=`<div class="grid" id="grid">${beats}</div>
  <div class="leg"><span><i style="width:12px;height:12px;border-radius:50%;background:var(--ink)"></i>Tocá una vez: golpe</span><span>Dos veces: silencio</span><span>Vacía: sigue sonando lo anterior</span></div>
  <div class="lbl">${res?'Así se escribe':'Tu escritura'}</div><div class="score" id="score"></div>${res?'<div class="lbl">Cuadrilla correcta</div><div class="grid ans">'+ansGrid()+'</div>':''}`;
 drawGridScore(res);
}
function ansGrid(){let carry=0;return EX.beats.map((b,bi)=>`<div class="beat"><div class="bh"><span>${bi%O.ts===0?'Compás '+(Math.floor(bi/O.ts)+1)+' · ':''}${bi%O.ts+1}</span></div><div class="cells">${b.s.map(v=>{const sus=v===0&&carry===1;if(v)carry=v;return `<span class="cell${b.sub===3?' t3':''}${sus?' sus':''}" data-s="${v}"></span>`}).join('')}</div></div>`).join('')}
function drawGridScore(res){
 const src=res?EX.beats:ANS;draw($('#score'),notate(events(src),src,O.ts),{ts:O.ts});
}
/* melodía */
function renderMel(res){
 const [lo,hi,ton]=RANGE[O.c];
 const next=ANS.findIndex(v=>v===undefined);
 const keys=[];for(let i=lo;i<=hi;i++)keys.push(`<button class="key${i%7===0?' tonic':''}" data-k="${i}" aria-label="${NAMES[i%7]} ${Math.floor(i/7)}">${NAMES[i%7]}${i%7===0?`<small>${Math.floor(i/7)}</small>`:''}</button>`);
 $('#exInput').innerHTML=`<div class="score" id="score"></div>
  ${res?'<div class="lbl">Así era</div><div class="score" id="score2"></div>':`<div class="lbl">${next<0?'Listo, corregí cuando quieras':'Elegí la nota '+(EX.ev.slice(0,next+1).filter(e=>!e.r).length)+' de '+EX.ev.filter(e=>!e.r).length+'. La primera ya está: es la tónica.'}</div>
  <div class="kb" id="kb">${keys.join('')}</div><div class="mel-acts"><button id="mUndo">Borrar última</button></div>`}`;
 const pcs=notate(EX.ev.map((e,i)=>({...e,k:ANS[i]})),EX.beats,O.ts);
 pcs.forEach(p=>{const e=EX.ev[p.ev],a=ANS[p.ev];
  if(!p.r){if(a===undefined){p.key=O.c==='f'?'d/3':'b/4';p.col=p.ev===next?'#2f55e4':'#c3cad9'}else{p.key=keyOf(a);if(res&&p.ev>0)p.col=a===e.k?'#16935f':'#d2334a'}}});
 draw($('#score'),pcs,{ts:O.ts,mel:1,c:O.c});
 if(res){const p2=notate(EX.ev,EX.beats,O.ts);p2.forEach(p=>{if(!p.r)p.key=keyOf(EX.ev[p.ev].k)});draw($('#score2'),p2,{ts:O.ts,mel:1,c:O.c})}
 const kb=$('#kb');if(kb){const tk=kb.querySelector(`[data-k="${ton}"]`);if(tk)kb.scrollLeft=Math.max(0,tk.offsetLeft-60)}
}
function renderActs(){
 const done=O.k==='r'?ANS.some(b=>b.s.some(Boolean)):!ANS.includes(undefined);
 $('#exActs').innerHTML=checked?`<button class="pri" id="aNext">${SET&&IDX+1>=SET.n?'Ver resultado':'Siguiente'}</button>`
  :`<button class="pri" id="aCheck" ${done?'':'disabled'}>Corregir</button><button id="aClear">Borrar todo</button><button id="aSkip">${SET?'Saltear':'Otro ejercicio'}</button>`;
}

function check(){
 checked=true;let ok=0,tot=0;
 if(O.k==='r'){
  const a=events(EX.beats).filter(e=>e.t>0||!e.r||EX.beats[0].s[0]===2),s=events(ANS).filter(e=>e.t>0||!e.r||ANS[0].s[0]===2);
  const key=e=>e.t+(e.r?'r':'n'),A=new Set(a.map(key)),S=new Set(s.map(key));
  ok=[...A].filter(x=>S.has(x)).length;tot=Math.max(A.size,S.size);
  renderGrid(true);
 }else{EX.ev.forEach((e,i)=>{if(e.r||i===0)return;tot++;if(ANS[i]===e.k)ok++});renderMel(true)}
 const pct=tot?Math.round(ok/tot*100):100;
 SCORES[IDX]=pct;
 DB.hist.push({d:today(),k:O.k,p:pct,v:SET?SET.id:0});if(DB.hist.length>500)DB.hist.splice(0,DB.hist.length-500);save();
 $('#exRes').innerHTML=`<div class="res ${pct===100?'ok':pct>=60?'mid':'bad'}"><b>${pct}%</b><span>${pct===100?'¡Perfecto!':O.k==='r'?`${ok} de ${tot} golpes y silencios en su lugar`:`${ok} de ${tot} notas bien`}</span></div>`;
 updSub();renderActs();
}

function finishSet(){
 const avg=Math.round(SCORES.reduce((a,b)=>a+(b||0),0)/SET.n);
 DB.sets[SET.id]={name:SET.name,avg,d:today()};save();
 $('#vDone').innerHTML=`<div class="top"><button class="ghost" data-home>‹ Inicio</button><h2>${esc(SET.name||'Versión')}</h2></div>
  <div class="done card"><span class="mut">Resultado</span><b>${avg}%</b><span class="mut">${SET.n} ejercicios de dictado ${SET.k==='r'?'rítmico':'melódico'}${SET.for?' · para '+esc(SET.for):''}</span>
  <label style="text-align:left;display:grid;gap:6px;font-weight:700;color:var(--mut);font-size:14px">Tu nombre<input id="dName" value="${esc(DB.name||'')}" placeholder="Para que el profe sepa quién sos"></label>
  <div class="row" style="justify-content:center">${SCORES.map((s,i)=>`<span class="chip" style="display:inline-grid;place-items:center;border-color:${(s||0)>=80?'var(--ok)':(s||0)>=50?'var(--warn)':'var(--bad)'}">${i+1}: ${s||0}%</span>`).join('')}</div>
  <button class="pri" id="dSend">Mandar resultado al profe</button><button id="dAgain">Hacerla de nuevo</button></div>`;
 view('vDone');
}
function shareText(t){if(navigator.share)navigator.share({text:t}).catch(()=>{});else navigator.clipboard.writeText(t).then(()=>toast('Copiado: pegalo en el chat con el profe'),()=>toast(t))}

/* ---------- profe ---------- */
let PT='r',PF=['8','16'];
function renderProfe(){
 $('#pType').innerHTML=[['r','Rítmico'],['m','Melódico']].map(([v,l])=>`<button class="chip" data-pt="${v}" aria-pressed="${PT===v}">${l}</button>`).join('');
 const figs=FIGS.filter(([f])=>PT==='r'||['8','tie','dot'].includes(f));
 $('#pFig').innerHTML=`<div class="two"><label>Compás<select id="pTs"><option value="2">2/4</option><option value="3">3/4</option><option value="4" selected>4/4</option></select></label><label>Compases<select id="pB"><option>1</option><option selected>2</option></select></label></div>
  <label style="margin-top:14px">Tempo (negra)<select id="pBpm"><option>60</option><option selected>70</option><option>80</option><option>90</option></select></label>
  ${PT==='m'?`<div class="two" style="margin-top:14px"><label>Clave<select id="pC"><option value="g">Sol (en segunda línea)</option><option value="f">Fa (para bajo)</option></select></label><label>Movimiento<select id="pLv"><option value="step">Grados conjuntos</option><option value="leap">Con saltos</option></select></label></div>`:''}
  <label style="margin-top:14px">Qué entra (las negras siempre)<div class="checks">${figs.map(([f,l])=>`<button class="chip" data-pf="${f}" aria-pressed="${PF.includes(f)}">${l}</button>`).join('')}</div></label>`;
 $('#pFig').querySelector('#pTs').value='4';
}
function makeLink(){
 const v=$('#pTs').value,o={k:PT,name:$('#pName').value.trim()||'Práctica',for:$('#pFor').value.trim(),n:+$('#pN').value,rep:+$('#pRep').value,ts:+v,b:+$('#pB').value,bpm:+$('#pBpm').value,figs:PF.filter(f=>PT==='r'||['8','tie','dot'].includes(f)),seed:Math.floor(Math.random()*1e9)};
 if(PT==='m'){o.c=$('#pC').value;o.lv=$('#pLv').value}
 const url=location.href.split('#')[0]+'#v='+enc(o);
 $('#pOut').innerHTML=`<div class="out"><b>Link listo: “${esc(o.name)}”</b><span>${o.n} ejercicios de dictado ${PT==='r'?'rítmico':'melódico'}${o.for?' para '+esc(o.for):''}. Todos los que lo abran hacen los mismos ejercicios.</span><code>${esc(url.length>70?url.slice(0,70)+'…':url)}</code><div class="row"><button id="pShare">Compartir</button><button id="pCopy">Copiar</button><button id="pTry">Probarla</button></div></div>`;
 $('#pOut').dataset.url=url;$('#pOut').scrollIntoView({behavior:'smooth',block:'nearest'});
}

/* ---------- inicio ---------- */
function home(){
 const L=readLink();
 $('#sentBox').innerHTML=L?`<div class="sent"><small>Te mandaron una versión${L.for?' para '+esc(L.for):''}</small><b>${esc(L.name||'Práctica')}</b><span>${L.n} ejercicios de dictado ${L.k==='r'?'rítmico':'melódico'} · ${L.ts}/4${L.k==='m'?' · clave de '+(L.c==='f'?'fa':'sol'):''}${DB.sets[L.id]?' · tu último resultado: '+DB.sets[L.id].avg+'%':''}</span><button class="pri" id="goSet">${DB.sets[L.id]?'Hacerla de nuevo':'Empezar'}</button></div>`:'';
 const h=DB.hist,td=h.filter(x=>x.d===today()).length,avg=h.length?Math.round(h.slice(-30).reduce((a,b)=>a+b.p,0)/Math.min(30,h.length)):0;
 $('#stats').innerHTML=`<div><b>${h.length}</b><span>ejercicios hechos</span></div><div><b>${h.length?avg+'%':'–'}</b><span>promedio reciente</span></div><div><b>${td}</b><span>hoy</span></div>`;
 view('vHome');
}
function start(o,set){O={...o,figs:[...o.figs]};SET=set||null;IDX=0;SCORES=[];view('vEx');newEx()}

/* ---------- eventos ---------- */
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.home!==undefined){stopPlay();home();return}
 if(d.start){const o={...DEF[d.start],...(DB.opt[d.start]||{})};start(o);return}
 if(b.id==='goSet'){const L=readLink();start(L,L);return}
 if(b.id==='toProfe'){renderProfe();view('vProfe');return}
 if(b.id==='exBack'){stopPlay();home();return}
 if(b.id==='exPlay'){if(b.dataset.on){stopPlay();delete b.dataset.on;updSub();return}
  plays++;b.dataset.on=1;b.innerHTML=ICON.stop;playEx(EX,O,()=>{delete b.dataset.on;updSub()});updSub();b.innerHTML=ICON.stop;b.disabled=false;return}
 if(d.o||d.f)OPEN=true;
 if(d.o){O[d.o]=isNaN(+d.v)?d.v:+d.v;DB.opt[O.k]={...O};save();newEx();return}
 if(d.f){const i=O.figs.indexOf(d.f);if(i<0)O.figs.push(d.f);else O.figs.splice(i,1);DB.opt[O.k]={...O};save();newEx();return}
 if(b.classList.contains('cell')&&!checked){const bi=+d.b,ci=+d.c;ANS[bi].s[ci]=(ANS[bi].s[ci]+1)%3;renderGrid();renderActs();const nb=document.querySelector(`.cell[data-b="${bi}"][data-c="${ci}"]`);nb&&nb.focus({preventScroll:true});return}
 if(d.t!==undefined&&!checked){const bi=+d.t,b3=ANS[bi].sub===3;ANS[bi]={sub:b3?4:3,s:b3?[0,0,0,0]:[0,0,0]};renderGrid();renderActs();return}
 if(d.k!==undefined&&!checked){const k=+d.k;ac();tone(AC.currentTime+.01,freq(k),.5);const i=ANS.findIndex(v=>v===undefined);if(i>=0){ANS[i]=k;renderMel();renderActs()}return}
 if(b.id==='mUndo'){for(let i=ANS.length-1;i>0;i--)if(ANS[i]!==undefined&&ANS[i]!==null){ANS[i]=undefined;break}renderMel();renderActs();return}
 if(b.id==='aCheck'){check();return}
 if(b.id==='aClear'){if(O.k==='r')ANS=EX.beats.map(()=>({sub:4,s:[0,0,0,0]}));else ANS=EX.ev.map((e,i)=>e.r?null:(i===0?e.k:undefined));renderEx();return}
 if(b.id==='aSkip'){if(SET){SCORES[IDX]=0;if(IDX+1>=SET.n){finishSet();return}IDX++}newEx();return}
 if(b.id==='aNext'){if(SET){if(IDX+1>=SET.n){finishSet();return}IDX++}newEx();return}
 if(b.id==='dSend'){DB.name=$('#dName').value.trim();save();const avg=DB.sets[SET.id].avg;shareText(`${DB.name||'Alumno'} terminó “${SET.name}”: ${avg}% (${SET.n} ejercicios de dictado ${SET.k==='r'?'rítmico':'melódico'}). Detalle: ${SCORES.map((s,i)=>(i+1)+') '+(s||0)+'%').join(' · ')}`);return}
 if(b.id==='dAgain'){start(SET,SET);return}
 if(d.pt){PT=d.pt;renderProfe();return}
 if(d.pf){const i=PF.indexOf(d.pf);if(i<0)PF.push(d.pf);else PF.splice(i,1);b.setAttribute('aria-pressed',i<0);return}
 if(b.id==='pMake'){makeLink();return}
 if(b.id==='pCopy'){navigator.clipboard.writeText($('#pOut').dataset.url).then(()=>toast('Link copiado'),()=>toast('No se pudo copiar'));return}
 if(b.id==='pShare'){const u=$('#pOut').dataset.url;if(navigator.share)navigator.share({title:'Dictado',text:'Te armé esta práctica de dictado:',url:u}).catch(()=>{});else navigator.clipboard.writeText(u).then(()=>toast('Link copiado'));return}
 if(b.id==='pTry'){location.hash=$('#pOut').dataset.url.split('#')[1];const L=readLink();start(L,L);return}
});
addEventListener('hashchange',()=>{if(!$('#vEx').hidden)return;home()});
let rz;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{if(!$('#vEx').hidden){O.k==='r'?drawGridScore(checked):renderMel(checked)}},200)});

/* dibujitos de las tarjetas de inicio */
$('#artR').innerHTML=[1,0,1,1, 1,0,0,1, 2,0,1,0, 1,1,1,1].map((v,i)=>{const x=i*17.6+Math.floor(i/4)*8;return `<rect x="${x}" y="12" width="15" height="46" rx="5" fill="#eceff7"/>`+(v===1?`<circle cx="${x+7.5}" cy="35" r="5.5" fill="#16213e"/>`:v===2?`<rect x="${x+5}" y="28" width="5" height="14" rx="2" fill="#9aa3b8"/>`:'')}).join('');
$('#artM').innerHTML=[0,1,2,3,4].map(i=>`<line x1="0" x2="300" y1="${12+i*11}" y2="${12+i*11}" stroke="#c3cad9" stroke-width="1.5"/>`).join('')+[56,45,39,45,34,28,39,56].map((y,i)=>`<ellipse cx="${30+i*34}" cy="${y}" rx="7.5" ry="5.6" transform="rotate(-20 ${30+i*34} ${y})" fill="#16213e"/><line x1="${37+i*34}" x2="${37+i*34}" y1="${y-2}" y2="${y-30}" stroke="#16213e" stroke-width="2"/>`).join('');

if('serviceWorker' in navigator&&location.protocol==='https:')addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
home();
})();
