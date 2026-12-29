/* Rhythm Legends: dictado rítmico y melódico. Sin dependencias salvo VexFlow (vendor/vexflow.js) para la partitura. */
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
function rtone(t,d,D){const c=AC,g=c.createGain(),o=c.createOscillator(),o2=c.createOscillator(),g2=c.createGain();o.type='square';o.frequency.value=440;o2.type='triangle';o2.frequency.value=220;g2.gain.value=.6;
 const end=t+Math.max(.06,d*.9);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.16,t+.006);g.gain.exponentialRampToValueAtTime(.1,t+.06);g.gain.setValueAtTime(.1,end-.015);g.gain.exponentialRampToValueAtTime(.0001,end);
 const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=2400;o.connect(g);o2.connect(g2).connect(g);g.connect(f).connect(D||c.destination);o.start(t);o2.start(t);o.stop(end+.02);o2.stop(end+.02)}
function tone(t,f,d,D){const c=AC,g=c.createGain(),o=c.createOscillator(),o2=c.createOscillator();o.type='triangle';o.frequency.value=f;o2.frequency.value=f*2;const g2=c.createGain();g2.gain.value=.18;
 const end=t+Math.max(.15,d);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.5,t+.008);g.gain.exponentialRampToValueAtTime(.18,t+.25);g.gain.setValueAtTime(.18,end-.06);g.gain.exponentialRampToValueAtTime(.0001,end+.08);
 o.connect(g);o2.connect(g2).connect(g);g.connect(D||c.destination);o.start(t);o2.start(t);o.stop(end+.1);o2.stop(end+.1)}
const OCA={buf:null,p:null,fail:false};
function ocaLoad(){if(OCA.p)return OCA.p;ac();OCA.p=fetch('audio/ocarina_c5.mp3').then(r=>r.arrayBuffer()).then(b=>new Promise((ok,no)=>AC.decodeAudioData(b,ok,no))).then(d=>{OCA.buf=d}).catch(()=>{OCA.fail=true});return OCA.p}
function oca(t,d,D){if(!OCA.buf){rtone(t,d,D);return}const s=AC.createBufferSource(),g=AC.createGain();s.buffer=OCA.buf;const end=t+Math.min(OCA.buf.duration-.05,Math.max(.07,d*.92));
 g.gain.setValueAtTime(.55,t);g.gain.setValueAtTime(.55,end-.02);g.gain.linearRampToValueAtTime(0,end);s.connect(g).connect(D||AC.destination);s.start(t);s.stop(end+.02)}
let playT=0,OUT=null;
function stopPlay(){clearTimeout(playT);if(OUT){try{OUT.disconnect()}catch(e){}OUT=null}}
function playEx(ex,o,onEnd){if(o.k==='b'){playDrum(ex,o,onEnd);return}if(o.k==='j'){playBass(ex,o,onEnd);return}if(o.k==='k'){playKeys(ex,o,onEnd);return}
 if(o.k==='r'&&!OCA.buf&&!OCA.fail){ocaLoad().then(()=>playEx(ex,o,onEnd));return}
 ac();stopPlay();const D=OUT=AC.createGain();D.connect(AC.destination);const spb=60/o.bpm,t0=AC.currentTime+.15,cnt=o.ts,tot=(ex.beatsN)*spb;
 for(let i=0;i<cnt;i++)tick(t0+i*spb,i===0,D);
 const s=t0+cnt*spb;
 if(o.k==='r'){for(let i=0;i<ex.beatsN;i++)tick(s+i*spb,i%o.ts===0,D);const end=ex.beatsN*U;ex.ev.forEach((e,i)=>{if(e.r)return;const nx=i+1<ex.ev.length?ex.ev[i+1].t:end;oca(s+e.t/U*spb,(nx-e.t)/U*spb,D)})}
 else{ex.ev.forEach(e=>{if(!e.r)tone(s+e.t/U*spb,freq(e.k),e.d/U*spb*.92,D)})}
 playT=setTimeout(()=>{OUT=null;(onEnd||(()=>{}))()},(cnt*spb+tot+.3)*1000);
}


/* ---------- sala de ensayo: batería ---------- */
const KITN={H:'Platillo',S:'Caja',T:'Tom',K:'Bombo'},KITF={H:'kit_platillo',S:'kit_caja',T:'kit_tom',K:'kit_bombo'};
const KITI={H:'<svg viewBox="0 0 10 10"><path d="M1 6h8M2 4h6" stroke="#2b1a0a" stroke-width="1.6"/><circle cx="5" cy="5" r="1.2" fill="#2b1a0a"/></svg>',S:'<svg viewBox="0 0 10 10"><rect x="1.5" y="3" width="7" height="5" fill="#e8e0d0" stroke="#2b1a0a"/><path d="M1.5 4h7" stroke="#a8231a"/></svg>',T:'<svg viewBox="0 0 10 10"><rect x="2" y="3" width="6" height="5" fill="#3a7ad0" stroke="#2b1a0a"/><path d="M2 4h6" stroke="#fff"/></svg>',K:'<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="3.8" fill="#c8504a" stroke="#2b1a0a"/><circle cx="5" cy="5" r="1.6" fill="#f6e6bd"/></svg>'};
const KIT={buf:{},p:null};
function kitLoad(){if(KIT.p)return KIT.p;ac();KIT.p=Promise.all(Object.entries(KITF).map(([k,f])=>fetch('audio/'+f+'.mp3').then(r=>r.arrayBuffer()).then(b=>new Promise((ok,no)=>AC.decodeAudioData(b,ok,no))).then(d=>{KIT.buf[k]=d}).catch(()=>{})));return KIT.p}
function kitHit(k,t,v,D){const b=KIT.buf[k];if(!b)return;const s=AC.createBufferSource(),g=AC.createGain();s.buffer=b;g.gain.value=v;s.connect(g);g.connect(D);s.start(t)}
function drumGen(l,r){const n=l.st,B=2,T={H:[],S:[],T:[],K:[]};const R=a=>a[Math.floor(r()*a.length)];
 const bar=(g,bi)=>{const H=new Array(n).fill(0),S=H.slice(),Tm=H.slice(),K=H.slice(),q=n/8;
  if(g==='pc'){H.fill(1);const c=[2,6,R([1,3,4,5,7])];c.forEach(x=>S[x]=1);if(r()<.5)S[R([0,3,5,7])]=1}
  else if(g==='rock'||g==='sync'){for(let i=0;i<n;i+=q)H[i]=1;S[2*q]=S[6*q]=1;K[0]=1;
   if(g==='rock'){K[4*q]=1;if(r()<.6)K[R([3,5,7])*q]=1}else{const o=[1,3,5,7].sort(()=>r()-.5).slice(0,2);o.forEach(x=>K[x*q]=1);if(r()<.5)K[4*q]=1}}
  else if(g==='semi'){H.fill(1);S[4]=S[12]=1;K[0]=K[8]=1;K[R([3,6,10,11,14])]=1}
  else if(g==='fill'){if(bi===0){H.fill(1);S[4]=S[12]=1;K[0]=K[8]=1;K[R([6,10,14])]=1}else{for(let i=0;i<8;i++)H[i]=1;S[4]=1;K[0]=1;K[8]=1;for(let i=8;i<16;i++){if(i===8&&r()<.5)continue;if(r()<.85)(r()<.5?S:Tm)[i]=1}}}
  return {H,S,T:Tm,K}};
 for(let bi=0;bi<B;bi++){const g=l.g==='todo'?R(['rock','sync','semi','fill']):l.g;const b=bar(g,bi);if(l.g==='todo'&&n===16&&(g==='rock'||g==='sync')){}
  for(const p in T)T[p].push(...b[p])}
 for(const p in T)if(!l.parts.includes(p))T[p]=T[p].map(()=>0);return {n,B,parts:l.parts,tgt:T}}
function drumEmpty(){const a={};for(const p of EX.parts)a[p]=new Array(EX.n*EX.B).fill(0);return a}
function playDrum(ex,o,onEnd){if(!KIT.ready){kitLoad().then(()=>{KIT.ready=true;playDrum(ex,o,onEnd)});return}
 ac();stopPlay();const D=OUT=AC.createGain();D.connect(AC.destination);const spb=60/o.bpm,t0=AC.currentTime+.15,cnt=o.ts,step=spb*4/ex.n;
 for(let i=0;i<cnt;i++)tick(t0+i*spb,i===0,D);const s=t0+cnt*spb;
 for(let j=0;j<ex.n*ex.B;j++)for(const p of ex.parts)if(ex.tgt[p][j])kitHit(p,s+j*step,p==='H'?(j%(ex.n/4)===0?.55:.38):.9,D);
 playT=setTimeout(()=>{OUT=null;(onEnd||(()=>{}))()},(cnt*spb+ex.B*4*spb+.4)*1000)}
function renderDrum(res){const n=EX.n,cnt=n===8?['1','y','2','y','3','y','4','y']:['1','e','y','a','2','e','y','a','3','e','y','a','4','e','y','a'];let h='';
 for(let bi=0;bi<EX.B;bi++)for(let half=0;half<n/8;half++){const j0=half*8;h+=`<div class="lbl">Compás ${bi+1}${n===16?(half?' · pulsos 3 y 4':' · pulsos 1 y 2'):''}</div><div class="dg"><span></span>${cnt.slice(j0,j0+8).map(c=>`<span class="dh">${c}</span>`).join('')}`;
  for(const p of EX.parts){h+=`<span class="dr">${KITI[p]}<b>${KITN[p]}</b></span>`;for(let j=j0;j<j0+8;j++){const x=bi*n+j,v=ANS[p][x],t=EX.tgt[p][x];let cl=v?' on':'';if(res)cl+=v&&t?' ok':v&&!t?' bad':!v&&t?' miss':'';
   h+=`<button class="dc${j%(n/4)===0?' beat':''}${cl}" data-dp="${p}" data-dx="${x}" ${res?'disabled':''} aria-label="${KITN[p]}, compás ${bi+1}, ${cnt[j]}">${v||(res&&t)?KITI[p]:''}</button>`}}
  h+='</div>'}
 $('#exInput').innerHTML=h+`<div class="leg"><span>Tocá una casilla para marcar un golpe; otra vez para borrarlo.</span></div><div class="lbl">${res?'Así se escribe':'Tu escritura'}</div><div class="score" id="dscore"></div>`;
 drawDrum($('#dscore'),res?EX.tgt:ANS)}
function drawDrum(el,G){el.innerHTML='';const n=EX.n,W=Math.min(el.clientWidth||320,560),R=new VF.Renderer(el,VF.Renderer.Backends.SVG);R.resize(W,EX.B*118+10);const ctx=R.getContext();
 const du=n===8?'8':'16',per=n/4;
 for(let bi=0;bi<EX.B;bi++){const st=new VF.Stave(0,8+bi*118,W-6);if(bi===0)st.addClef('percussion').addTimeSignature('4/4');if(bi===EX.B-1)st.setEndBarType(VF.Barline.type.END);st.setContext(ctx).draw();
  const up=[],dn=[];
  for(let q=0;q<4;q++){const idx=[...Array(per)].map((_,k)=>bi*n+q*per+k);
   const hasU=idx.some(x=>G.H&&G.H[x]||G.S&&G.S[x]||G.T&&G.T[x]),hasD=idx.some(x=>G.K&&G.K[x]);
   if(!hasU)up.push(new VF.StaveNote({keys:['b/4'],duration:'qr',clef:'percussion'}));
   else idx.forEach(x=>{const k=[];if(G.T&&G.T[x])k.push('e/5');if(G.S&&G.S[x])k.push('c/5');if(G.H&&G.H[x])k.push('g/5/x2');up.push(k.length?new VF.StaveNote({keys:k,duration:du,stem_direction:1,clef:'percussion'}):new VF.StaveNote({keys:['b/4'],duration:du+'r',clef:'percussion'}))});
   if(!EX.parts.includes('K'))continue;
   if(!hasD)dn.push(new VF.StaveNote({keys:['d/4'],duration:'qr',clef:'percussion'}));
   else idx.forEach(x=>dn.push(G.K[x]?new VF.StaveNote({keys:['f/4'],duration:du,stem_direction:-1,clef:'percussion'}):new VF.StaveNote({keys:['d/4'],duration:du+'r',clef:'percussion'})))}
  const v1=new VF.Voice({num_beats:4,beat_value:4}).setStrict(false).addTickables(up),v2=new VF.Voice({num_beats:4,beat_value:4}).setStrict(false).addTickables(dn);
  const b1=VF.Beam.generateBeams(up,{groups:[new VF.Fraction(1,4)],stem_direction:1}),b2=VF.Beam.generateBeams(dn,{groups:[new VF.Fraction(1,4)],stem_direction:-1});
  const VV=dn.length?[v1,v2]:[v1];new VF.Formatter().joinVoices(VV).format(VV,W-(bi===0?90:30));VV.forEach(v=>v.draw(ctx,st));b1.concat(b2).forEach(b=>b.setContext(ctx).draw())}}


/* ---------- sala del bajo ---------- */
function genBass(r,o){
 const n=o.ts*o.b,beats=[];
 for(let i=0;i<n;i++){const c=[[1,0,0,0]];if(o.figs.includes('8'))c.push([1,0,1,0]);if(o.figs.includes('dot')&&i%2===0&&i<n-2)c.push([1,0,0,1]);beats.push({sub:4,s:pick(r,c)})}
 beats[n-1].s=[1,0,0,0];
 const ev=events(beats),T=21,lo=16,hi=28;let cur=T;
 ev.forEach((e,i)=>{if(e.r)return;if(i===0){e.k=T;return}let nx=cur;
  for(let t=0;t<20;t++){if(o.deg==='step')nx=cur+pick(r,[-1,1,-1,1,-2,2]);else if(o.deg==='walk')nx=cur+pick(r,[-1,1,-1,1,2,-2,3,-3]);else if(o.deg==='all')nx=cur+pick(r,[-4,-3,-2,-1,1,2,3,4]);else nx=T+pick(r,o.deg);if(nx>=lo&&nx<=hi&&(nx!==cur||o.deg.length<3))break}
  e.k=cur=nx});
 const nr=ev.filter(e=>!e.r);nr[nr.length-1].k=T;return {beats,ev}}
const BAJO={buf:null,p:null};
function bajoLoad(){if(BAJO.p)return BAJO.p;ac();BAJO.p=fetch('audio/bajo_c2.mp3').then(r=>r.arrayBuffer()).then(b=>new Promise((ok,no)=>AC.decodeAudioData(b,ok,no))).then(d=>{BAJO.buf=d}).catch(()=>{BAJO.fail=true});return BAJO.p}
const midiOf=i=>12*(Math.floor(i/7)+1)+SEMI[i%7];
function bajoNote(i,t,d,D){if(!BAJO.buf)return;const s=AC.createBufferSource(),g=AC.createGain();s.buffer=BAJO.buf;s.playbackRate.value=Math.pow(2,(midiOf(i)-36)/12);g.gain.setValueAtTime(.95,t);g.gain.setTargetAtTime(0,t+Math.max(.08,d-.06),.04);s.connect(g);g.connect(D);s.start(t);s.stop(t+d+.3)}
function playBass(ex,o,onEnd){if((!BAJO.buf&&!BAJO.fail)||!KIT.ready){Promise.all([bajoLoad(),kitLoad()]).then(()=>{KIT.ready=true;if(!BAJO.buf)BAJO.buf=null;playBass(ex,o,onEnd)});return}
 ac();stopPlay();const D=OUT=AC.createGain();D.connect(AC.destination);const spb=60/o.bpm,t0=AC.currentTime+.15,cnt=o.ts;
 for(let i=0;i<cnt;i++)tick(t0+i*spb,i===0,D);const s=t0+cnt*spb;
 for(let j=0;j<ex.beatsN*2;j++)kitHit('H',s+j*spb/2,j%2?.18:.28,D);
 ex.ev.forEach(e=>{if(!e.r)bajoNote(e.k,s+e.t/U*spb,e.d/U*spb*.95,D)});
 playT=setTimeout(()=>{OUT=null;(onEnd||(()=>{}))()},(cnt*spb+ex.beatsN*spb+.4)*1000)}


/* ===================== SALA DE TECLADO (Montañas Deliciosas) ===================== */
const KT=28; // Do 4: desde acá, clave de sol; abajo, clave de fa
const KCH={I:{r:21,t:[28,30,32],m:[28,30,32,35]},IV:{r:17,t:[31,33,35],m:[31,33,35]},V:{r:18,t:[32,34,36],m:[29,32,34]}};
function genKeys(r,o){
 const half=['dos','acorde','todo'].includes(o.mode),n=o.ts*o.b,beats=[];
 for(let i=0;i<n;i++)beats.push({sub:4,s:half&&i%2===1?[0,0,0,0]:[1,0,0,0]});
 const ev=events(beats),nr=ev.filter(e=>!e.r),walk=(lo,hi,first)=>{let cur=first;return nr.map((e,i)=>{if(i===0||i===nr.length-1)return first;let nx=cur;for(let t=0;t<20;t++){nx=cur+pick(r,[-2,-1,1,2,-1,1]);if(nx>=lo&&nx<=hi&&nx!==cur)break}return cur=nx})};
 if(o.mode==='sol')walk(28,33,28).forEach((k,i)=>nr[i].ks=[k]);
 else if(o.mode==='fa')walk(17,25,21).forEach((k,i)=>nr[i].ks=[k]);
 else if(o.mode==='alt'){let up=pick(r,[0,1]);nr.forEach((e,i)=>{if(i===0){e.ks=[28];return}if(pick(r,[0,1,1]))up=1-up;e.ks=[up?pick(r,[28,29,30,31,32]):pick(r,[19,20,21,22,23])]});nr[nr.length-1].ks=[21]}
 else if(o.mode==='dos')nr.forEach((e,i)=>{e.ks=i===0||i===nr.length-1?[21,28]:[pick(r,[18,19,20,21,22,23]),pick(r,[28,29,30,31,32])]});
 else{let prog=['I',...Array.from({length:nr.length-2},()=>pick(r,['IV','V','I','IV','V'])),'I'];for(let i=1;i<prog.length;i++)if(prog[i]===prog[i-1])prog[i]=prog[i]==='I'?'V':'I';prog[prog.length-1]='I';if(prog[prog.length-2]==='I')prog[prog.length-2]='V';
  nr.forEach((e,i)=>{const c=KCH[prog[i]];e.ks=o.mode==='acorde'?c.t.slice():[c.r,i===0||i===nr.length-1?28:pick(r,c.m)]})}
 nr.forEach(e=>e.ks.sort((a,b)=>a-b));return {beats,ev}}
const PIANO={lo:null,hi:null,p:null,fail:false};
function pianoLoad(){if(PIANO.p)return PIANO.p;ac();const get=f=>fetch('audio/'+f).then(r=>r.arrayBuffer()).then(b=>new Promise((ok,no)=>AC.decodeAudioData(b,ok,no)));
 PIANO.p=Promise.all([get('piano_c3.mp3'),get('piano_c5.mp3')]).then(([a,b])=>{PIANO.lo=a;PIANO.hi=b}).catch(()=>{PIANO.fail=true});return PIANO.p}
function pianoNote(i,t,d,D,v=.55){const m=midiOf(i),hi=i>=KT,buf=hi?PIANO.hi:PIANO.lo;if(!buf){tone(t,freq(i),Math.min(d,.6),D);return}
 const s=AC.createBufferSource(),g=AC.createGain();s.buffer=buf;s.playbackRate.value=Math.pow(2,(m-(hi?72:48))/12);g.gain.setValueAtTime(v,t);g.gain.setTargetAtTime(0,t+Math.max(.15,d-.05),.12);s.connect(g);g.connect(D||AC.destination);s.start(t);s.stop(t+d+1)}
function playKeys(ex,o,onEnd){if(!PIANO.lo&&!PIANO.fail){pianoLoad().then(()=>playKeys(ex,o,onEnd));return}
 ac();stopPlay();const D=OUT=AC.createGain();D.connect(AC.destination);const spb=60/o.bpm,t0=AC.currentTime+.15,cnt=o.ts;
 for(let i=0;i<cnt;i++)tick(t0+i*spb,i===0,D);const s=t0+cnt*spb;
 ex.ev.forEach(e=>{if(e.r||!e.ks)return;const v=e.ks.length>1?.42:.55;e.ks.forEach(k=>pianoNote(k,s+e.t/U*spb,e.d/U*spb*.97,D,v))});
 playT=setTimeout(()=>{OUT=null;(onEnd||(()=>{}))()},(cnt*spb+ex.beatsN*spb+.8)*1000)}
function drawGrand(el,pieces,o){
 el.innerHTML='';if(!VF){el.textContent='No se pudo cargar la partitura.';return}
 const ts=o.ts,nb=Math.ceil(pieces.reduce((a,p)=>Math.max(a,p.t+p.d),0)/(ts*U))||1,bars=Array.from({length:nb},()=>[]);pieces.forEach(p=>bars[Math.floor(p.t/(ts*U))].push(p));
 const W=Math.max(300,el.clientWidth-12),per=Math.max(1,Math.min(nb,Math.floor((W-30)/150))),rows=Math.ceil(nb/per),RH=226,bw=(W-22)/per;
 const R=new VF.Renderer(el,VF.Renderer.Backends.SVG);R.resize(W,rows*RH+6);const ctx=R.getContext();
 bars.forEach((bp,bi)=>{const row=Math.floor(bi/per),col=bi%per,first=col===0,x=16+col*bw,y=row*RH;
  const T=new VF.Stave(x,y+8,bw),B=new VF.Stave(x,y+112,bw);
  if(first){T.addClef('treble');B.addClef('bass')}if(bi===0){T.addTimeSignature(ts+'/4');B.addTimeSignature(ts+'/4')}
  if(bi===nb-1){T.setEndBarType(VF.Barline.type.END);B.setEndBarType(VF.Barline.type.END)}
  const sx=Math.max(T.getNoteStartX(),B.getNoteStartX());T.setNoteStartX(sx);B.setNoteStartX(sx);
  T.setContext(ctx).draw();B.setContext(ctx).draw();
  if(first){new VF.StaveConnector(T,B).setType(VF.StaveConnector.type.BRACE).setContext(ctx).draw();new VF.StaveConnector(T,B).setType(VF.StaveConnector.type.SINGLE_LEFT).setContext(ctx).draw()}
  new VF.StaveConnector(T,B).setType(bi===nb-1?VF.StaveConnector.type.BOLD_DOUBLE_RIGHT:VF.StaveConnector.type.SINGLE_RIGHT).setContext(ctx).draw();
  const mk=(clef,sel)=>bp.map(p=>{let [du,dots]=DMAP[p.d]||['q',0];if(p.wr)du='w';const ks=(p.ks||[]).filter(sel),ph=p.ph&&p.ph[clef];
   let n;if(ks.length)n=new VF.StaveNote({keys:ks.map(keyOf),duration:du,clef,auto_stem:true});
   else if(ph)n=new VF.StaveNote({keys:[clef==='bass'?'d/3':'b/4'],duration:du,clef,auto_stem:true});
   else n=new VF.StaveNote({keys:[clef==='bass'?'d/3':'b/4'],duration:du+'r',clef,align_center:!!p.wr});
   if(dots&&!p.wr)VF.Dot.buildAndAttach([n],{all:true});const col=ks.length?p.col:(ph?ph:null);if(col)n.setStyle({fillStyle:col,strokeStyle:col});return n});
  const vt=new VF.Voice({num_beats:ts,beat_value:4}).setMode(VF.Voice.Mode.SOFT).addTickables(mk('treble',k=>k>=KT)),vb=new VF.Voice({num_beats:ts,beat_value:4}).setMode(VF.Voice.Mode.SOFT).addTickables(mk('bass',k=>k<KT));
  new VF.Formatter().joinVoices([vt]).joinVoices([vb]).format([vt,vb],T.getNoteEndX()-sx-12);vt.draw(ctx,T);vb.draw(ctx,B)})}
let KCUR=[];
const kNeed=i=>EX.ev[i]&&EX.ev[i].ks?EX.ev[i].ks.length:1;
function renderKeys(res){
 const next=ANS.findIndex(v=>v===undefined),need=next<0?1:kNeed(next),multi=need>1,nr=EX.ev.filter(e=>!e.r).length,pos=next<0?0:EX.ev.slice(0,next+1).filter(e=>!e.r).length;
 const phStaff=O.mode==='sol'||O.mode==='acorde'?{treble:1}:O.mode==='fa'?{bass:1}:{treble:1,bass:1};
 const lbl=next<0?'Listo, corregí cuando quieras':multi?(need===3?`Acorde ${pos} de ${nr}: tocá sus 3 notas y después “Listo el acorde”.`:`Pulso ${pos} de ${nr}: tocá las 2 notas, una en cada mano, y después “Listo”.`):`Elegí la nota ${pos} de ${nr}. La primera ya está: es Do.`;
 const keys=[];for(let i=14;i<=37;i++){const on=!res&&KCUR.includes(i);keys.push(`<button class="wk${on?' on':''}${i===28?' c4':''}" data-pk="${i}" aria-label="${NAMES[i%7]} ${Math.floor(i/7)}"><span>${NAMES[i%7]}${i%7===0?`<small>${Math.floor(i/7)}</small>`:''}</span>${[0,1,3,4,5].includes(i%7)&&i<37?'<i class="bk"></i>':''}</button>`)}
 $('#exInput').innerHTML=`<div class="score" id="score"></div>
  ${res?'<div class="lbl">Así era</div><div class="score" id="score2"></div>':`<div class="lbl">${lbl}</div>
  <div class="pno" id="pno">${keys.join('')}</div><div class="mel-acts"><button id="kUndo">Borrar última</button>${multi&&next>=0?`<button class="pri" id="kOk" ${KCUR.length===need?'':'disabled'}>${need===3?'Listo el acorde':'Listo'}</button>`:''}</div>`}`;
 const pcs=notate(EX.ev,EX.beats,O.ts);
 pcs.forEach(p=>{if(p.r)return;const e=EX.ev[p.ev],a=ANS[p.ev];
  if(a===undefined){if(p.ev===next&&KCUR.length){p.ks=KCUR.slice();p.col='#2f55e4'}else p.ph={treble:phStaff.treble?(p.ev===next?'#2f55e4':'#c3cad9'):null,bass:phStaff.bass?(p.ev===next?'#2f55e4':'#c3cad9'):null}}
  else{p.ks=a;if(res&&p.ev>0)p.col=a.join()===e.ks.join()?'#16935f':'#d2334a'}});
 drawGrand($('#score'),pcs,{ts:O.ts});
 if(res){const p2=notate(EX.ev,EX.beats,O.ts);p2.forEach(p=>{if(!p.r)p.ks=EX.ev[p.ev].ks});drawGrand($('#score2'),p2,{ts:O.ts})}
 const pn=$('#pno');if(pn){const c=pn.querySelector(`[data-pk="${O.mode==='fa'?21:O.mode==='sol'||O.mode==='acorde'?28:19}"]`);if(c)pn.scrollLeft=Math.max(0,c.offsetLeft-20)}
}

/* ---------- guardado ---------- */
const LS='dictado_v1';let DB;try{DB=JSON.parse(localStorage.getItem(LS))||{}}catch(e){DB={}}
DB.hist=DB.hist||[];DB.sets=DB.sets||{};DB.opt=DB.opt||{};
const save=()=>{try{localStorage.setItem(LS,JSON.stringify(DB))}catch(e){}if(typeof nubeSync==='function')nubeSync()};
const today=()=>{const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()};

/* ---------- links de versiones ---------- */
const enc=o=>btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const dec=s=>{try{return JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g,'+').replace(/_/g,'/')))))}catch(e){return null}};
function readLink(){const m=location.hash.match(/v=([\w-]+)/);if(!m)return null;const v=dec(m[1]);if(!v||!v.k)return null;v.id=m[1].slice(0,40);return v}

/* ---------- estado ---------- */
const DEF={k:{k:'k',ts:4,b:2,bpm:72,figs:[],mode:'sol',rep:0},j:{k:'j',ts:4,b:2,bpm:72,figs:[],c:'f',lv:'step',rep:0},b:{k:'b',ts:4,b:2,bpm:84,figs:[],rep:0},r:{k:'r',ts:4,b:1,bpm:70,figs:['8','16'],rep:0},m:{k:'m',ts:4,b:2,bpm:72,figs:['8'],c:'g',lv:'step',rep:0}};
let OPEN=false,O,EX,ANS,SET=null,IDX=0,SCORES=[],plays=0,checked=false;
const MUS={a:null,src:null,want:null,on:true,unlocked:false};
function music(src){MUS.want=src;if(!MUS.on||!MUS.unlocked)src=null;if(src===MUS.src)return;
 const old=MUS.a;if(old){const t0=old.volume;let k=0;const iv=setInterval(()=>{k++;old.volume=Math.max(0,t0*(1-k/10));if(k>=10){clearInterval(iv);old.pause()}},40)}
 MUS.src=src;MUS.a=null;if(!src)return;
 const a=new Audio('audio/'+src+'.mp3');a.loop=true;a.volume=0;MUS.a=a;a.play().then(()=>{let k=0;const N=src==='menu'?50:10;const iv=setInterval(()=>{k++;if(MUS.a!==a){clearInterval(iv);return}a.volume=Math.min(.45,k*.45/N);if(k>=N)clearInterval(iv)},60)}).catch(()=>{MUS.src=null})}
function sfx(name,vol=.75){if(!MUS.on||!MUS.unlocked)return;const a=new Audio('audio/'+name+'.mp3');a.volume=vol;a.play().catch(()=>{})}
const VMUS={vHome:'menu',vAva:'menu',vBoard:'menu',vProfe:'menu',vEx:null,vDone:null};
const view=id=>{document.querySelectorAll('.view').forEach(v=>v.hidden=v.id!==id);scrollTo(0,0);
 if(id in VMUS)music(VMUS[id]);const mb=document.getElementById('musBtn');if(mb)mb.hidden=id==='vEx'};
function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),2200)}
const ICON={play:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>',stop:'<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>'};

function newEx(){
 stopPlay();delete $('#exPlay').dataset.on;
 const seed=SET?(SET.seed+IDX*7919):Math.floor(Math.random()*1e9),r=rng(seed);
 if(O.k==='b'){EX=drumGen(O,r);EX.beatsN=EX.B*4;ANS=drumEmpty()}
 else if(O.k==='r'){const beats=genRhythm(r,O);EX={beats,ev:events(beats),beatsN:beats.length};ANS=beats.map(b=>({sub:4,s:[0,0,0,0]}))}
 else if(O.k==='k'){const m=genKeys(r,O);EX={beats:m.beats,ev:m.ev,beatsN:m.beats.length};ANS=EX.ev.map((e,i)=>e.r?null:(i===0?e.ks.slice():undefined));KCUR=[]}
 else{const m=O.k==='j'?genBass(r,O):genMelody(r,O);EX={beats:m.beats,ev:m.ev,beatsN:m.beats.length};ANS=EX.ev.map((e,i)=>e.r?null:(i===0?e.k:undefined))}
 plays=0;checked=false;renderEx();
}

function renderEx(){
 const k=O.k;
 $('#exTitle').textContent=SET?(SET.name||'Versión'):(k==='r'?'Dictado rítmico':'Dictado melódico');if(k==='b')kitLoad();if(k==='j'){bajoLoad();kitLoad()}if(k==='k')pianoLoad();
 $('#exCount').textContent=SET?`Ejercicio ${IDX+1} de ${SET.n}`:'';
 $('#exProg').style.width=SET?(IDX/SET.n*100)+'%':'0';
 $('#exProg').parentElement.hidden=!SET;
 $('#exInfo').textContent=`${O.ts}/4 · ${O.b} ${O.b>1?'compases':'compás'} · ♩ = ${O.bpm}`;
 updSub();
 $('#exOpts').innerHTML=SET?'':`<details class="optd" ${OPEN?'open':''}><summary>Ajustes del ejercicio</summary><div class="opts">${optsHTML()}</div></details>`;
 $('#exRes').innerHTML='';
 if(k==='b')renderDrum();else if(k==='r')renderGrid();else if(k==='k')renderKeys();else renderMel();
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
 const done=O.k==='b'?Object.values(ANS).some(a=>a.some(Boolean)):O.k==='r'?ANS.some(b=>b.s.some(Boolean)):!ANS.includes(undefined);
 $('#exActs').innerHTML=checked?`<button class="pri" id="aNext">${SET&&IDX+1>=SET.n?'Ver resultado':'Siguiente'}</button>`
  :`<button class="pri" id="aCheck" ${done?'':'disabled'}>Corregir</button><button id="aClear">Borrar todo</button><button id="aSkip">${SET?'Saltear':'Otro ejercicio'}</button>`;
}

function check(){
 checked=true;let ok=0,tot=0;
 if(O.k==='b'){let A=0,S=0;for(const p of EX.parts)EX.tgt[p].forEach((t,x)=>{const v=ANS[p][x];if(t)A++;if(v)S++;if(t&&v)ok++});tot=Math.max(A,S);renderDrum(true)}
 else if(O.k==='r'){
  const a=events(EX.beats).filter(e=>e.t>0||!e.r||EX.beats[0].s[0]===2),s=events(ANS).filter(e=>e.t>0||!e.r||ANS[0].s[0]===2);
  const key=e=>e.t+(e.r?'r':'n'),A=new Set(a.map(key)),S=new Set(s.map(key));
  ok=[...A].filter(x=>S.has(x)).length;tot=Math.max(A.size,S.size);
  renderGrid(true);
 }else if(O.k==='k'){EX.ev.forEach((e,i)=>{if(e.r||i===0)return;tot++;if(ANS[i]&&ANS[i].join()===e.ks.join())ok++});renderKeys(true)}
 else{EX.ev.forEach((e,i)=>{if(e.r||i===0)return;tot++;if(ANS[i]===e.k)ok++});renderMel(true)}
 const pct=tot?Math.round(ok/tot*100):100;
 SCORES[IDX]=pct;
 DB.hist.push({d:today(),k:O.k,p:pct,v:SET?SET.id:0});if(DB.hist.length>500)DB.hist.splice(0,DB.hist.length-500);save();
 $('#exRes').innerHTML=`<div class="res ${pct===100?'ok':pct>=60?'mid':'bad'}"><b>${pct}%</b><span>${pct===100?'¡Perfecto!':O.k==='b'?`${ok} de ${tot} golpes en su lugar`:O.k==='r'?`${ok} de ${tot} golpes y silencios en su lugar`:O.k==='k'&&O.mode!=='sol'&&O.mode!=='fa'&&O.mode!=='alt'?`${ok} de ${tot} ${O.mode==='acorde'?'acordes':'pulsos'} bien`:`${ok} de ${tot} notas bien`}</span></div>`;
 updSub();renderActs();award(pct);
}

function finishSet(){
 if(SET.lvl){finishLevel();return}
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


/* ===================== JUEGO ===================== */
const LEVELS={
 r:[{t:'Negras y corcheas',figs:['8'],ts:4,b:1,bpm:70},{t:'Silencios',figs:['8','r'],ts:4,b:1,bpm:70},{t:'Semicorcheas',figs:['8','16'],ts:4,b:1,bpm:66},{t:'Semis y silencios',figs:['8','16','r'],ts:4,b:1,bpm:66},{t:'Puntillos',figs:['8','16','dot'],ts:4,b:1,bpm:66},{t:'Ligaduras',figs:['8','16','tie'],ts:4,b:2,bpm:70},{t:'Síncopas',figs:['8','16','sync','r'],ts:4,b:1,bpm:70},{t:'Tresillos',figs:['8','3','r'],ts:4,b:1,bpm:66},{t:'En 3/4',figs:['8','16','r','dot'],ts:3,b:2,bpm:72},{t:'Todo junto',figs:['8','16','r','dot','tie','3','sync'],ts:4,b:2,bpm:72}],
 b:[{t:'Platillo y caja',g:'pc',st:8,bpm:80,parts:['H','S']},{t:'Rock básico',g:'rock',st:8,bpm:84,parts:['H','S','K']},{t:'Bombo sincopado',g:'sync',st:8,bpm:84,parts:['H','S','K']},{t:'Semicorcheas en el platillo',g:'semi',st:16,bpm:72,parts:['H','S','K']},{t:'Fills con toms',g:'fill',st:16,bpm:72,parts:['H','S','T','K']},{t:'Todo junto',g:'todo',st:16,bpm:76,parts:['H','S','T','K']}],
 k:[{t:'Clave de sol',mode:'sol',bpm:72},{t:'Clave de fa',mode:'fa',bpm:72},{t:'Las dos claves',mode:'alt',bpm:72},{t:'Dos manos',mode:'dos',bpm:66},{t:'Acordes',mode:'acorde',bpm:66},{t:'Melodía y bajo',mode:'todo',bpm:66}],
 j:[{t:'Tónica y quinta',deg:[0,4,-3],figs:[],b:2,bpm:72},{t:'Con la octava',deg:[0,4,-3,7],figs:['8'],b:2,bpm:72},{t:'La escala',deg:'step',figs:['8'],b:2,bpm:72},{t:'Arpegios',deg:[0,2,4,7,-3,-5],figs:['8'],b:2,bpm:76},{t:'Walking bass',deg:'walk',figs:[],b:2,bpm:84},{t:'Todo junto',deg:'all',figs:['8','dot'],b:2,bpm:80}],
 m:[{t:'Sol: notas vecinas',c:'g',lv:'step',figs:[],b:1},{t:'Sol: con corcheas',c:'g',lv:'step',figs:['8'],b:2},{t:'Sol: con saltos',c:'g',lv:'leap',figs:['8'],b:2},{t:'Fa: notas vecinas',c:'f',lv:'step',figs:[],b:1},{t:'Fa: con corcheas',c:'f',lv:'step',figs:['8'],b:2},{t:'Fa: con saltos',c:'f',lv:'leap',figs:['8','dot'],b:2}]
};
const PLACE={k:["Llegada a las Montañas","El pastor Conocimiento","El pastor Experiencia","El pastor Vigilante","El pastor Sincero","El Monte Claro"],j:["La sala del polvo","Pasión y Paciencia","El fuego junto a la pared","El retrato","El palacio y el valiente","La despedida del Intérprete"],b:["La cámara de la Paz","Las cuatro doncellas","El estudio de los registros","La armería","La vista a las Montañas","El gran concierto"],r:["Ciudad de Destrucción", "Pantano del Desaliento", "La Puerta Estrecha", "Casa del Intérprete", "La Cruz", "Colina Dificultad", "Palacio Hermoso", "Valle de Humillación", "Feria de Vanidad", "Castillo de la Duda"],m:["Río de Agua de Vida", "Montañas Deliciosas", "Tierra Encantada", "Tierra de Beulá", "El Río", "Ciudad Celestial"]};
const SEALS=[["..................", "......KKKK........", ".....KHHHLKKKK....", "....KHHLLLLLBBK...", "...KHLDDDDDDBBBK..", "..KHLDDIIIIDLBBK..", ".KHHDDIIHEEILLBK..", ".KHLDIIIESSHILDK..", ".KHLDIIIESIISLDDK.", ".KLLDIIIESIIILDDK.", "..KLDIHEESIIILDDK.", "..KLDDEEESIILLDDK.", "..KBBLLSSSILLDDK..", "..KBBBLLLLLLDDK...", "...KBBBDDDDDDK....", "....KKKKDDDDK.....", "........KKKKD.....", "............K....."], ["..................", "......KKKK........", ".....KHHHLKKKK....", "....KHHLLLLLBBK...", "...KHLDDDDDDBBBK..", "..KHLDDIIIIDLBBK..", ".KHHDDIIHIIILLBK..", ".KHLDIIIESIIILDK..", ".KHLDIHEEEEIILDDK.", ".KLLDIISESSSILDDK.", "..KLDIIIESIIILDDK.", "..KLDDIIESIILLDDK.", "..KBBLLIISILLDDK..", "..KBBBLLLLLLDDK...", "...KBBBDDDDDDK....", "....KKKKDDDDK.....", "........KKKKD.....", "............K....."], ["..................", "......KKKK........", ".....KHHHLKKKK....", "....KHHLLLLLBBK...", "...KHLDDDDDDBBBK..", "..KHLDDIIIIDLBBK..", ".KHHDDIIHIIILLBK..", ".KHLDHIIESIHILDK..", ".KHLDEEIESHESLDDK.", ".KLLDEEEEEEESLDDK.", "..KLDEEEEEEESLDDK.", "..KLDDSSSSSSLLDDK.", "..KBBLLIIIILLDDK..", "..KBBBLLLLLLDDK...", "...KBBBDDDDDDK....", "....KKKKDDDDK.....", "........KKKKD.....", "............K....."]];
const SPAL={K:'#3e0905',D:'#7a130d',B:'#b3261c',L:'#cf3729',H:'#f4a28c',I:'#94180f',E:'#e2574a',S:'#4f0b07'},SOFF={K:'#b39b6c',D:'#c5ae80',B:'#d3bf92',L:'#d3bf92',H:'#d3bf92',I:'#cbb488',E:'#d3bf92',S:'#bfa676'};
const PX=(rows,pal,cls)=>{let r='';rows.forEach((row,y)=>{for(let x=0;x<row.length;x++){const c=row[x];if(c!=='.')r+=`<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${pal[c]}"/>`}});return `<svg class="${cls||''}" viewBox="0 0 ${rows[0].length} ${rows.length}" shape-rendering="crispEdges" aria-hidden="true">${r}</svg>`};
const SEAL=(n,on)=>PX(SEALS[n-1],on?SPAL:SOFF,'seal'+(on?'':' off'));
const CARGA=PX(["...kk....","..kssk...",".kssssk..","kssrssskk","ksrrrsssk","kssrssssk","ksssssssk",".kssssskk","..kkkkk.."],{k:'#2b1a0a',s:'#8a5a2b',r:'#c9a26b'},'carga');
const CRUZ=PX(["..kk..","..kk..","kkkkkk","kkkkkk","..kk..","..kk..","..kk..","..kk..","..kk.."],{k:'#2b1a0a'},'');
const FLORON=`<div class="floron">${PX(["..........k..........","....g....kyk....g....","gggggg..kyyyk..gggggg","....g....kyk....g....","..........k.........."],{g:'#2b1a0a',k:'#2b1a0a',y:'#a8231a'},'')}</div>`;
const ROMBO=PX(["...k...","..kyk..",".kyyyk.","kyyyyyk",".kyyyk.","..kyk..","...k..."],{k:'#2b1a0a',y:'#a8231a'},'rombo');
const conCarga=()=>!DB.lv.r4;
MUS.on=DB.musica!==false;
const TEACH={"k":[["Cristiano llega a las Montañas Deliciosas: jardines, viñas y fuentes de agua donde descansar.", "Empezá por la mano derecha y una nota por vez. El Do del centro es tu casa: desde ahí, escuchá si la melodía sube o baja.", "En lugares de delicados pastos me hará yacer: Junto á aguas de reposo me pastoreará.", "Salmo 23:2"], ["El pastor Conocimiento recibe a los peregrinos y les enseña a mirar con atención.", "Ahora la mano izquierda, en clave de fa. Las notas graves también cantan: escuchalas con la misma atención.", "Porque Jehová da la sabiduría, Y de su boca viene el conocimiento y la inteligencia.", "Proverbios 2:6"], ["El pastor Experiencia les muestra el camino que otros ya recorrieron.", "La melodía salta de una mano a la otra. Primero decidí si suena aguda o grave, y después buscá la nota.", "Y la paciencia, prueba; y la prueba, esperanza;", "Romanos 5:4"], ["El pastor Vigilante cuida el camino desde lo alto y no se duerme.", "Dos notas a la vez, una en cada mano. Escuchá primero la de abajo y después la de arriba.", "Velad y orad, para que no entréis en tentación: el espíritu á la verdad está presto, mas la carne enferma.", "Mateo 26:41"], ["El pastor Sincero los reúne alrededor del fuego: juntos, nadie se queda solo.", "Un acorde son tres notas que suenan juntas. Do, Fa y Sol: aprendé a reconocer cómo suena cada uno.", "Y si alguno prevaleciere contra el uno, dos estarán contra él; y cordón de tres dobleces no presto se rompe.", "Eclesiastés 4:12"], ["Desde el Monte Claro, los pastores le prestan un catalejo: a lo lejos brillan las puertas de la Ciudad Celestial.", "Melodía en la derecha y bajo en la izquierda: así se toca una canción. Escuchá todo junto, como lo vas a tocar.", "Ahora vemos por espejo, en obscuridad; mas entonces veremos cara á cara: ahora conozco en parte; mas entonces conoceré como soy conocido.", "1 Corintios 13:12"]],"j":[["El Intérprete muestra una sala llena de polvo: primero la riegan y después la barren.", "Una buena base es simple y limpia. La tónica y la quinta sostienen toda la canción.", "", ""], ["Dos niños esperan: Pasión quiere todo ya, Paciencia sabe esperar.", "El bajo no se apura. Cada nota llega a su tiempo, ni antes ni después.", "", ""], ["Un fuego sigue encendido porque alguien, detrás de la pared, le echa aceite sin que se vea.", "La línea del bajo sostiene a todos desde atrás, como el aceite escondido que mantiene el fuego.", "", ""], ["El retrato de un hombre que mira hacia arriba, con el Libro en la mano.", "Los arpegios suben y bajan por el acorde. Mirá hacia dónde va la línea.", "", ""], ["Un hombre valiente se abre paso hasta entrar al palacio.", "El walking bass camina con decisión: una nota por pulso, siempre hacia adelante.", "", ""], ["El Intérprete despide a Cristiano con todo lo que le mostró.", "Ya tenés la base: escuchar, escribir y sostener. Ahora, a tocar con la banda.", "", ""]],"b":[["Cristiano descansa en una cámara llamada Paz antes de seguir el camino.", "Prepararse empieza por la calma. Antes de tocar mucho, aprendé a tocar poco y bien: el platillo marca el paso y la caja responde.", "Para todas las cosas hay sazón, y todo lo que se quiere debajo del cielo, tiene su tiempo.", "Eclesiastés 3:1"], ["Discreción, Prudencia, Piedad y Caridad conversan con Cristiano, cada una a su turno.", "El bombo y la caja conversan como en una mesa: cada uno habla en su momento y escucha al otro.", "¡Mirad cuán bueno y cuán delicioso es Habitar los hermanos igualmente en uno!", "Salmo 133:1"], ["Le muestran los registros antiguos, llenos de cosas que no se ven a simple vista.", "Hay golpes escondidos entre los pulsos. Escuchar con atención es descubrir lo que no se ve.", "Cantadle canción nueva: Hacedlo bien tañendo con júbilo.", "Salmo 33:3"], ["Antes de partir, equipan a Cristiano con todo lo que va a necesitar.", "Las manos se entrenan con paciencia. Más notas, el mismo pulso: así te preparás para lo que viene.", "Bendito sea Jehová, mi roca, Que enseña mis manos á la batalla, Y mis dedos á la guerra.", "Salmo 144:1"], ["Desde lo alto del palacio le muestran las Montañas Deliciosas, lo que le espera más adelante.", "Un fill mira hacia adelante: anuncia lo que viene y une una parte con la siguiente.", "Alzaré mis ojos á los montes, De donde vendrá mi socorro.", "Salmo 121:1"], ["Descansado y preparado, el peregrino sale del palacio listo para seguir.", "El descanso y el ensayo tienen un propósito: servir con lo que aprendiste.", "Todo lo que respira alabe á Jah. Aleluya.", "Salmo 150:6"]],"r": [["Cristiano lee el Libro, descubre la carga que lleva en la espalda y decide salir de su ciudad, aunque nadie lo acompañe.", "Todo camino empieza con una decisión. No necesitás saberlo todo: Dios te pide dar el primer paso.", "Venid a mí todos los que estáis trabajados y cargados, que yo os haré descansar.", "Mateo 11:28"], ["Por el peso de la carga, Cristiano se hunde en un pantano. Su compañero se vuelve atrás, pero llega Ayuda y lo saca.", "El desánimo le llega a todos. Si te hundís, pedí ayuda: Él te levanta y endereza tus pasos.", "E hízome sacar de un lago de miseria, del lodo cenagoso; y puso mis pies sobre peña, y enderezó mis pasos.", "Salmo 40:2"], ["Cristiano llega a una puerta angosta. Golpea, Buena Voluntad le abre y lo hace pasar de un tirón.", "El camino se abre a quien golpea la puerta. Volvé a pedir con fe.", "Pedid, y se os dará; buscad, y hallaréis; llamad, y se os abrirá.", "Mateo 7:7"], ["En la casa del Intérprete, Cristiano ve escenas que le enseñan lecciones para el viaje. Mira y escucha antes de seguir.", "Antes de hacer cualquier cosa, escuchá la voz de Dios.", "Oirá el sabio, y aumentará el saber; y el entendido adquirirá consejo.", "Proverbios 1:5"], ["Frente a la cruz, la carga se suelta de los hombros de Cristiano, rueda y desaparece. Sigue el camino liviano y con alegría.", "Soltá en la cruz toda carga que no venga de Cristo.", "Porque mi yugo es fácil, y ligera mi carga.", "Mateo 11:30"], ["Ante una colina empinada, otros toman atajos y se pierden. Cristiano elige subir por el camino difícil.", "En todo tiempo, el Señor te da la capacidad de seguir adelante. La dificultad es tu oportunidad de verlo claramente.", "Los que esperan a Jehová tendrán nuevas fuerzas; levantarán las alas como águilas, correrán, y no se cansarán.", "Isaías 40:31"], ["En el Palacio Hermoso, Cristiano descansa, comparte la mesa y recibe una armadura para lo que viene.", "Descansar también es parte del camino. En Él te preparás para lo que viene.", "Vestíos de toda la armadura de Dios, para que podáis estar firmes.", "Efesios 6:11"], ["En el valle, Cristiano enfrenta a Apolión. Cae, pero se levanta y lo vence con firmeza.", "Cuando algo cuesta, no huyas: enfrentalo paso a paso, firme en Él.", "Resistid al diablo, y de vosotros huirá.", "Santiago 4:7"], ["En la Feria de Vanidad todo está a la venta y todos gritan. Cristiano y Fiel no se dejan distraer.", "Hay mucho ruido alrededor, pero no te distraigas: poné la mirada y el oído en aquel que te llamó.", "El mundo se pasa, y su concupiscencia; mas el que hace la voluntad de Dios, permanece para siempre.", "1 Juan 2:17"], ["El Gigante Desesperación encierra a Cristiano y a Esperanza en el Castillo de la Duda. Hasta que recuerda que tiene en el pecho una llave llamada Promesa, que abre todas las puertas.", "Nunca estás tan encerrado como parece: Su promesa es tu llave. Usá todo lo que Él te dio para vencer.", "Mantengamos firme la profesión de nuestra fe sin fluctuar; que fiel es el que prometió.", "Hebreos 10:23"]], "m": [["Junto a un río de agua clara y prados verdes, los peregrinos beben, descansan y recuperan fuerzas.", "Tomate un tiempo para detenerte. En Él encontrás descanso y fuerzas nuevas para seguir el camino.", "Junto a aguas de reposo me pastoreará.", "Salmo 23:2"], ["En las Montañas Deliciosas, unos pastores les prestan un catalejo y desde allí ven a lo lejos la puerta de la ciudad.", "Mirar la meta da fuerzas para el camino. Como en una melodía, no importa cada nota suelta, sino el propósito eterno que Dios tiene para vos.", "Alzaré mis ojos a los montes, de donde vendrá mi socorro.", "Salmo 121:1"], ["En la Tierra Encantada el aire da sueño. Para no dormirse, los peregrinos conversan y se mantienen atentos.", "No te dejes adormecer por la comodidad. Mantenete despierto y atento a Su voz.", "No durmamos como los demás; antes velemos y seamos templados.", "1 Tesalonicenses 5:6"], ["En Beulá el aire es dulce, se escuchan cantos y se ve la ciudad cerca. Es tiempo de alegría.", "Hay tiempos de alegría en el camino: disfrutalos y alabá a Dios con una canción nueva.", "Cantad a Jehová canción nueva; cantad a Jehová, toda la tierra.", "Salmo 96:1"], ["Para llegar hay que cruzar un río profundo. Cristiano teme hundirse, pero Esperanza lo sostiene y le recuerda que el fondo es firme.", "Cuando el miedo te quiera hundir, recordá que Él va a tu lado en cada paso.", "Cuando pasares por las aguas, yo seré contigo; y por los ríos, no te anegarán.", "Isaías 43:2"], ["Del otro lado los reciben con trompetas y cantos, y entran por las puertas de la Ciudad Celestial.", "Cristiano llegó al fin de la carrera. A vos te queda mucho camino por delante: te esperan más aventuras.", "He peleado la buena batalla, he acabado la carrera, he guardado la fe.", "2 Timoteo 4:7"]]};
function renderIntro(k,i){const [b,e,v,ref]=TEACH[k][i],l=LEVELS[k][i],st=DB.lv[k+i]||0,boss=i===LEVELS[k].length-1;
 $('#vIntro').innerHTML=`<div class="top"><button class="ghost" data-home>‹ Mapa</button><h2>Etapa ${i+1}</h2></div>
 <div class="intro${boss?' bossi':''}"><span class="mut">${k==='k'?'Las Montañas Deliciosas · teclado':k==='j'?'La Casa del Intérprete · bajo':k==='b'?'La sala de música del Palacio Hermoso · batería':k==='r'?'El camino del ritmo':'El camino de la melodía'}${boss?' · etapa final':''}</span><h1>${esc(PLACE[k][i])}</h1><img class="grab" src="grabados/${k}${i+1}.png" alt="Grabado de ${esc(PLACE[k][i])}">${st?`<div class="stars">${[1,2,3].map(n=>SEAL(n,st>=n)).join('')}</div>`:''}
 <div class="card"><small>En el libro</small><p><span class="capi">${esc(b[0])}</span>${esc(b.slice(1))}</p></div>
 ${v?`${FLORON}<blockquote><p>“${esc(v)}”</p><cite>${esc(ref)} (Reina-Valera 1909)</cite></blockquote>`:''}
 ${FLORON}<div class="card"><small>La enseñanza</small><p>${esc(e)}</p></div>
 ${FLORON}<div class="card prac"><small>Qué vas a practicar</small><b>${esc(l.t)}</b><span class="mut">5 ejercicios · necesitás 60 % para avanzar</span></div>
 <button class="pri big" id="goStage">${st?'Volver a recorrer esta etapa':'Empezar la etapa'}</button></div>`;
 $('#goStage').onclick=()=>startLevel(k,i);view('vIntro');music(k==='b'||k==='j'||k==='k'?'menu':k+(i+1));scrollTo(0,0)}
DB.lv=DB.lv||{};DB.pts=DB.pts||0;DB.ava=DB.ava||null;
let MAP=DB.map||'r',COMBO=0,RUN=0;
const LOCK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
const FIRE='<svg viewBox="0 0 24 24"><path d="M12 2c1 4 5 5.5 5 11a5 5 0 0 1-10 0c0-2.5 1.2-4 2.5-5 .2 1.6.9 2.6 2 3 .5-3.5-.5-6 .5-9z" fill="#ff7a2f"/><path d="M12 13c.6 1.6 2 2.2 2 4a2 2 0 0 1-4 0c0-1.2.6-2 1.2-2.6.2.8.5 1.2.8 1.3z" fill="#ffd25c"/></svg>';
const COIN='<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="#f2b705"/><circle cx="12" cy="12" r="6.5" fill="none" stroke="#d99a00" stroke-width="1.6"/><path d="M12 8.5v7" stroke="#8a5f00" stroke-width="2" stroke-linecap="round"/></svg>';
const fmtN=n=>Math.round(n).toLocaleString('es-AR');
const starsFor=p=>p>=95?3:p>=80?2:p>=60?1:0;
const lvKey=(k,i)=>k+i;
/* premios: piezas del personaje que se ganan al pasar etapas */
const PREMIOS={a:{sombrero:['r',2,'Sombrero de peregrino'],corona:['m',5,'Corona']},ro:{capa:['r',4,'Capa de peregrino']},ob:{libro:['r',0,'Libro'],rollo:['r',3,'Rollo'],baston:['r',5,'Bastón'],llave:['r',9,'Llave'],farol:['m',2,'Farol']}};
const bloqueado=(key,v)=>{const p=(PREMIOS[key]||{})[v];return !!p&&!(DB.lv||{})[lvKey(p[0],p[1])]};
const premioDe=(k,i)=>{for(const key in PREMIOS)for(const v in PREMIOS[key]){const p=PREMIOS[key][v];if(p[0]===k&&p[1]===i)return {key,v,nom:p[2]}}return null};
const unlocked=(k,i)=>k==='k'&&i===0?(DB.lv[lvKey('j',5)]||0)>0:k==='j'&&i===0?(DB.lv[lvKey('m',5)]||0)>0:k==='b'&&i===0?(DB.lv[lvKey('r',9)]||0)>0:i===0||(DB.lv[lvKey(k,i-1)]||0)>0;

/* muñequito: cada alumno arma el suyo */
const PAL=['#4C6FD6','#D9653B','#2F8F6B','#C2477A','#B8862B','#6A5FC9'];
const INS=[['bat','Batería'],['baj','Bajo'],['gui','Guitarra'],['tec','Teclado'],['voz','Voz'],['otr','Otro']];
function hex2(c){return [1,3,5].map(i=>parseInt(c.slice(i,i+2),16))}
function mix(c,t,a){const A=hex2(c),B=hex2(t);return '#'+A.map((v,i)=>Math.round(v+(B[i]-v)*a).toString(16).padStart(2,'0')).join('')}
/* personajes: piezas pixel art (de las hojas de Ivo) que se combinan por capas en un canvas 56x84 */
const PJ={W:56,H:84,idx:{"h_puntas": [0, 0], "h_corto": [56, 0], "h_rulos": [112, 0], "h_peinado": [168, 0], "h_rapado": [224, 0], "h_nada": [280, 0], "h_largo": [336, 0], "h_melena": [392, 0], "h_colita": [0, 84], "h_trenzas": [56, 84], "h_rodete": [112, 84], "h_rulosl": [168, 84], "t_lisa": [224, 84], "t_lisaf": [280, 84], "t_rayas": [336, 84], "t_campera": [392, 84], "t_buzo": [0, 168], "t_chaleco": [56, 168], "t_capa": [112, 168], "t_vestido": [168, 168], "b_jean": [224, 168], "b_jeanf": [280, 168], "b_pantalon": [336, 168], "b_short": [392, 168], "b_pollera": [0, 252], "x_anteojos": [56, 252], "x_auris": [112, 252], "x_gorra": [168, 252], "x_sombrero": [224, 252], "x_corona": [280, 252], "x_barba": [336, 252], "x_mono": [392, 252], "x_vincha": [0, 336], "o_palillos": [56, 336], "o_guitarra": [112, 336], "o_bajo": [168, 336], "o_micro": [224, 336], "o_flauta": [280, 336], "o_violin": [336, 336], "o_libro": [392, 336], "o_rollo": [0, 420], "o_baston": [56, 420], "o_farol": [112, 420], "o_llave": [168, 420], "h_puntas~negro": [0, 504], "h_corto~negro": [56, 504], "h_rulos~negro": [112, 504], "h_peinado~negro": [168, 504], "h_rapado~negro": [224, 504], "h_puntas~rubio": [280, 504], "h_corto~rubio": [336, 504], "h_rulos~rubio": [392, 504], "h_peinado~rubio": [0, 588], "h_rapado~rubio": [56, 588], "h_puntas~pelirrojo": [112, 588], "h_corto~pelirrojo": [168, 588], "h_rulos~pelirrojo": [224, 588], "h_peinado~pelirrojo": [280, 588], "h_rapado~pelirrojo": [336, 588], "h_largo~negro": [392, 588], "h_melena~negro": [0, 672], "h_colita~negro": [56, 672], "h_trenzas~negro": [112, 672], "h_rodete~negro": [168, 672], "h_rulosl~negro": [224, 672], "h_largo~rubio": [280, 672], "h_melena~rubio": [336, 672], "h_colita~rubio": [392, 672], "h_trenzas~rubio": [0, 756], "h_rodete~rubio": [56, 756], "h_rulosl~rubio": [112, 756], "h_largo~pelirrojo": [168, 756], "h_melena~pelirrojo": [224, 756], "h_colita~pelirrojo": [280, 756], "h_trenzas~pelirrojo": [336, 756], "h_rodete~pelirrojo": [392, 756], "h_rulosl~pelirrojo": [0, 840], "t_rayas~azul": [56, 840], "t_campera~azul": [112, 840], "t_buzo~azul": [168, 840], "t_vestido~azul": [224, 840], "t_rayas~verde": [280, 840], "t_campera~verde": [336, 840], "t_buzo~verde": [392, 840], "t_vestido~verde": [0, 924], "t_rayas~bordo": [56, 924], "t_campera~bordo": [112, 924], "t_buzo~bordo": [168, 924], "t_vestido~bordo": [224, 924], "b_jean~gris": [280, 924], "b_pantalon~gris": [336, 924], "b_short~gris": [392, 924], "b_pollera~gris": [0, 1008], "b_jeanf~gris": [56, 1008], "b_jean~beige": [112, 1008], "b_pantalon~beige": [168, 1008], "b_short~beige": [224, 1008], "b_pollera~beige": [280, 1008], "b_jeanf~beige": [336, 1008], "b_jean~marron": [392, 1008], "b_pantalon~marron": [0, 1092], "b_short~marron": [56, 1092], "b_pollera~marron": [112, 1092], "b_jeanf~marron": [168, 1092]},ready:false,px:null,mk:null,cache:{}};
(function(){let n=0;const im1=new Image(),im2=new Image();const done=()=>{if(++n<2)return;const cv=document.createElement('canvas');cv.width=im1.width;cv.height=im1.height;const c=cv.getContext('2d',{willReadFrequently:true});c.drawImage(im1,0,0);PJ.px=c.getImageData(0,0,cv.width,cv.height);c.clearRect(0,0,cv.width,cv.height);c.drawImage(im2,0,0);PJ.mk=c.getImageData(0,0,cv.width,cv.height);PJ.ready=true;
 try{if(!$('#vHome').hidden)home();else if(!$('#vBoard').hidden)renderBoard()}catch(e){}try{if(!$('#vAva').hidden)renderAva()}catch(e){}};
 im1.onload=done;im2.onload=done;im1.src='pixel/pj.png';im2.src='pixel/pjm.png'})();
const HCOL=[null];
const HC=[['','Castaño','#6b4423'],['negro','Negro','#1E1A1A'],['rubio','Rubio','#D9B060'],['pelirrojo','Pelirrojo','#B5512A']];
const TC=[['','Original','#c9b28a'],['azul','Azul','#2a3a78'],['verde','Verde','#2f5a3a'],['bordo','Bordó','#6e1f33']];
const PC=[['','Original','#4a6a9c'],['gris','Gris','#3a3c44'],['beige','Beige','#c9b08a'],['marron','Marrón','#5a3a22']];
const HCOLV=['#6b4423','#1E1A1A','#D9B060','#B5512A','#B8BCC4','#3B5BDB'];
const SKIN=[null,'#C98E63','#9C6644','#6B4430'];
const SKINV=['#F0C8A0','#C98E63','#9C6644','#6B4430'];
const TCOL=[null];
const TCOLV=['#c9b28a','#2F55E4','#E23D5B','#2F8F6B','#F2B705','#8E5BD6','#3A3A44'];
const EYES=[['marron','Marrón',null,'#5a3a22'],['celeste','Celeste','#4a8fd0','#4a8fd0'],['verde','Verde','#3f9a4a','#3f9a4a'],['negro','Negro','#2a2228','#2a2228']];
const OBJ=[['palillos','Palillos'],['guitarra','Guitarra'],['bajo','Bajo'],['micro','Micrófono'],['flauta','Flauta'],['violin','Violín'],['libro','Libro'],['rollo','Rollo'],['baston','Bastón'],['farol','Farol'],['llave','Llave'],['nada','Nada']];
const GEN=[['m','Varón'],['f','Mujer']];
const HAIR_G={m:[['puntas','En puntas'],['corto','Corto'],['rulos','Rulos'],['peinado','Peinado al costado'],['rapado','Rapado'],['nada','Pelado']],f:[['largo','Largo'],['melena','Melena'],['colita','Colita'],['trenzas','Trenzas'],['rodete','Rodete'],['rulosl','Rulos largos']]};
const ROPA_G={m:[['remera','Remera'],['rayada','Remera rayada'],['campera','Campera'],['buzo','Buzo'],['chaleco','Chaleco'],['capa','Capa de peregrino']],f:[['remera','Remera'],['rayada','Remera rayada'],['campera','Campera'],['buzo','Buzo'],['chaleco','Chaleco'],['capa','Capa de peregrino'],['vestido','Vestido']]};
const PANT_G={m:[['jean','Jean'],['pantalon','Pantalón'],['short','Short']],f:[['jean','Jean'],['pantalon','Pantalón'],['pollera','Pollera'],['short','Short']]};
const ACC_G={m:[['nada','Nada'],['anteojos','Anteojos'],['auris','Auriculares'],['gorra','Gorra'],['sombrero','Sombrero de peregrino'],['barba','Barba'],['corona','Corona']],f:[['nada','Nada'],['anteojos','Anteojos'],['auris','Auriculares'],['gorra','Gorra'],['sombrero','Sombrero de peregrino'],['vincha','Vincha'],['mono','Moño'],['corona','Corona']]};
const GDEF={m:{h:'puntas',ro:'campera',pa:'jean',a:'nada'},f:{h:'melena',ro:'rayada',pa:'pollera',a:'mono'}};
const genOf=v=>v&&v.g?v.g:((v&&(['largo','trenzas','rodete','melena','colita','rulosl'].includes(v.h)||v.ro==='vestido'||v.pa==='pollera'))?'f':'m');
const AVDEF2={g:'m',s:1,h:'puntas',hc:0,oj:'marron',a:'nada',ro:'campera',sh:0,pa:'jean',pc:0,ob:'palillos',c:0};
const I2O={bat:'palillos',gui:'guitarra',baj:'bajo',tec:'libro',voz:'micro',otr:'flauta'};
function avNorm(x){const a={...AVDEF2,...(x||{})};if(!(x||{}).ob&&a.i)a.ob=I2O[a.i]||a.ob;const g=a.g=genOf(a);
 if(!HAIR_G[g].some(o=>o[0]===a.h))a.h=GDEF[g].h;
 if(a.ro==='remera'&&a.es==='rayas')a.ro='rayada';if(!ROPA_G[g].some(o=>o[0]===a.ro))a.ro=GDEF[g].ro;
 if(!PANT_G[g].some(o=>o[0]===a.pa))a.pa=GDEF[g].pa;if(!ACC_G[g].some(o=>o[0]===a.a))a.a='nada';
 if(!OBJ.some(o=>o[0]===a.ob))a.ob='palillos';if(!EYES.some(o=>o[0]===a.oj))a.oj='marron';
 a.s=(+a.s||0)%SKIN.length;a.hc=(+a.hc||0)%HC.length;a.sh=(+a.sh||0)%TC.length;a.pc=(+a.pc||0)%PC.length;return a}
function pjDraw(a){
 const W=PJ.W,H=PJ.H,out=new Uint8ClampedArray(W*H*4),cls=new Uint8Array(W*H),P=PJ.px,M=PJ.mk,AW=P.width;
 const top={remera:a.g==='f'?'lisaf':'lisa',rayada:'rayas'}[a.ro]||a.ro,bot=(a.pa==='jean'&&a.g==='f')?'jeanf':a.pa;
 const vr=(n,c)=>c&&PJ.idx[n+'~'+c]?n+'~'+c:n;const L=[vr('b_'+bot,PC[a.pc][0]),vr('t_'+top,TC[a.sh][0]),vr('h_'+a.h,HC[a.hc][0])];if(a.a&&a.a!=='nada')L.push('x_'+a.a);if(a.ob&&a.ob!=='nada')L.push('o_'+a.ob);
 const lum=(r,g,b)=>r*.299+g*.587+b*.114;
 const rec=(buf,cl,want,target)=>{if(!target)return;const v=[];for(let i=0;i<W*H;i++)if(cl[i]===want&&buf[i*4+3])v.push(lum(buf[i*4],buf[i*4+1],buf[i*4+2]));if(!v.length)return;v.sort((p,q)=>p-q);const ref=v[Math.floor(v.length*.6)]||1;
  const hl=new Set();if(want===4){for(let i=0;i<W*H;i++)if(cl[i]===4&&buf[i*4+3]&&lum(buf[i*4],buf[i*4+1],buf[i*4+2])>170)hl.add(i);for(const side of [0,1]){const P=[];for(let i=0;i<W*H;i++)if(cl[i]===4&&buf[i*4+3]&&((i%W)>=28)===!!side)P.push([i,lum(buf[i*4],buf[i*4+1],buf[i*4+2])]);if(!P.length)continue;const ls=P.map(p=>p[1]).sort((p,q)=>p-q),th=ls[Math.floor(ls.length*.5)];const D=P.filter(p=>p[1]<=th).map(p=>p[0]);const y0=Math.min(...D.map(i=>(i/W)|0));const row=D.filter(i=>((i/W)|0)===y0+1);const pick=(row.length?row:D).reduce((m,i)=>(i%W)>(m%W)?i:m);hl.add(pick);buf.set([246,242,236],pick*4)}}
  const t=hex2(target);for(let i=0;i<W*H;i++){if(cl[i]!==want||!buf[i*4+3])continue;if(want===4&&hl.has(i))continue;const r=lum(buf[i*4],buf[i*4+1],buf[i*4+2])/ref;for(let k=0;k<3;k++)buf[i*4+k]=r<=1?t[k]*r:t[k]+(255-t[k])*Math.min(1,r-1)*.35}};
 let hand=null;
 const px=(x,y,c)=>{if(x<0||y<0||x>=W||y>=H)return;const t=hex2(c),i=(y*W+x)*4;out[i]=t[0];out[i+1]=t[1];out[i+2]=t[2];out[i+3]=255;cls[y*W+x]=0};
 if(a.carga){const cx=28,cy=41,rx=19,ry=15;for(let y=cy-ry-1;y<=cy+ry+1;y++)for(let x=cx-rx-1;x<=cx+rx+1;x++){const d=((x-cx)/rx)**2+((y-cy)/ry)**2;if(d>1.08)continue;
   const q=(x-cx)+(y-cy)*1.3;let c=d>.86?'#2b1a0a':(q<-12?'#c08850':q<4?'#9a6634':q<16?'#7a4a24':'#5c3418');
   if(d<=.86&&(x*3+y*5)%11===0)c='#6a3e1c';px(x,y,c)}
  for(let x=cx-3;x<=cx+3;x++){px(x,cy-ry-2,'#2b1a0a');px(x,cy-ry-1,'#d8b878')}px(cx-1,cy-ry-3,'#d8b878');px(cx+1,cy-ry-3,'#d8b878');px(cx-2,cy-ry-4,'#2b1a0a');px(cx+2,cy-ry-4,'#2b1a0a')}
 let clip=-1;if(a.a==='gorra'||a.a==='sombrero'){const p=PJ.idx['x_'+a.a];let t=H,b=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(P.data[((p[1]+y)*AW+p[0]+x)*4+3]){t=Math.min(t,y);b=Math.max(b,y)}clip=Math.round(t+(b-t)*.6)}
 for(const n of L){const p=PJ.idx[n];if(!p)continue;const buf=new Uint8ClampedArray(W*H*4),cl=new Uint8Array(W*H);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const s=((p[1]+y)*AW+p[0]+x)*4,d=(y*W+x)*4;buf[d]=P.data[s];buf[d+1]=P.data[s+1];buf[d+2]=P.data[s+2];buf[d+3]=P.data[s+3];cl[y*W+x]=Math.round(M.data[s]/40)}
  if(n[0]==='h'){for(let i=0;i<W*H;i++)if(cl[i]===4){const x=i%W,y=(i/W)|0;if(y<27||y>33||x<19||x>35)cl[i]=1}for(let i=0;i<clip*W;i++)if(cl[i]!==1)buf[i*4+3]=0;if(clip>0)for(let k=0;k<3;k++)for(let y=1;y<Math.min(H-1,clip+12);y++)for(let x=1;x<W-1;x++){const i=y*W+x;if(!buf[i*4+3])continue;let c=0;for(const d of [1,-1,W,-W])if(buf[(i+d)*4+3])c++;if(c<2)buf[i*4+3]=0}rec(buf,cl,2,HCOL[a.hc]);rec(buf,cl,4,(EYES.find(e=>e[0]===a.oj)||EYES[0])[2])}
  if(n[0]==='t'&&!['chaleco','capa','rayada'].includes(a.ro))rec(buf,cl,3,TCOL[a.sh]);
  for(let i=0;i<W*H;i++)if(buf[i*4+3]>0){out.set(buf.subarray(i*4,i*4+4),i*4);cls[i]=cl[i]}
  if(n[0]==='t'){hand={buf,cl};if(a.carga)for(const [x0,dx] of [[21,-1],[34,1]])for(let k=0;k<12;k++){const x=x0+Math.round(dx*k/5),y=43+k;px(x,y,'#3a2210');px(x-dx,y,'#7a4a24')}}}
 if(hand&&['guitarra','bajo','micro','flauta'].includes(a.ob))for(let y=50;y<67;y++)for(let x=34;x<W;x++){const i=y*W+x;if(hand.cl[i]===1&&hand.buf[i*4+3]){out.set(hand.buf.subarray(i*4,i*4+4),i*4);cls[i]=1}}
 rec(out,cls,1,SKIN[a.s]);
 if(a.carga&&a.grillete){for(let x=17;x<=24;x++){px(x,73,'#2b2b33');px(x,74,'#9aa0aa');px(x,75,'#5a5e68')}
  const lk=[[15,75],[13,76],[11,77],[9,78]];for(const [x,y] of lk){px(x,y,'#5a5e68');px(x+1,y,'#9aa0aa');px(x,y-1,'#2b2b33')}
  const bx=7,by=79,r=4.5;for(let y=by-5;y<=by+5;y++)for(let x=bx-5;x<=bx+5;x++){const d=Math.hypot(x-bx,y-by);if(d<=r+.5)px(x,y,d>r-.6?'#1a1a20':(x-bx)+(y-by)<-3?'#8a8f99':(x-bx)+(y-by)<2?'#4a4e58':'#2e3038')}px(bx-2,by-2,'#d8dce4')}
 const cv=document.createElement('canvas');cv.width=W;cv.height=H;cv.getContext('2d').putImageData(new ImageData(out,W,H),0,0);return cv.toDataURL()}
function ava(x,carga){const a=avNorm(x||(typeof DB!=='undefined'&&DB.ava)||{});a.carga=!!carga;a.grillete=a.carga,bg=PAL[(+a.c||0)%PAL.length];
 let img='';if(PJ.ready){const key=JSON.stringify([a.g,a.s,a.h,a.hc,a.oj,a.a,a.ro,a.sh,a.pa,a.pc,a.ob,!!a.carga,!!a.grillete]);img=PJ.cache[key]||(PJ.cache[key]=pjDraw(a))}
 return `<svg viewBox="0 6 60 80" shape-rendering="crispEdges" role="img" aria-label="Muñequito"><rect y="6" width="60" height="80" fill="${bg}"/><rect y="66" width="60" height="20" fill="#00000022"/>${img?`<image href="${img}" x="2" y="2" width="56" height="84" style="image-rendering:pixelated"/>`:''}</svg>`}
let AV=null,AT='h';
const rnd=n=>Math.floor(Math.random()*n);
function renderAva(){
 if(!AV){AV={...avNorm(DB.ava||{}),name:DB.name||''}}
 const tabs=[['g','Persona'],['h','Pelo'],['f','Cara'],['ro','Ropa'],['a','Extras'],['ob','Objeto'],['col','Fondo']];const g=genOf(AV);
 const opt=(key,list)=>`<div class="avgrid">${list.map(([k,l])=>bloqueado(key,k)&&AV[key]!==k?`<button class="lock" disabled aria-label="${l}: se gana en ${PLACE[PREMIOS[key][k][0]][PREMIOS[key][k][1]]}">${ava({...AV,[key]:k})}<span class="candado">${PX(['.kkk.','k...k','k...k','kkkkk','kyyyk','kykyk','kyyyk','kkkkk'],{k:'#2b1a0a',y:'#f2b705'},'cand')}</span><small>${PLACE[PREMIOS[key][k][0]][PREMIOS[key][k][1]]}</small></button>`:`<button data-av="${key}" data-v="${k}" aria-pressed="${AV[key]===k}">${ava({...AV,[key]:k})}${l}</button>`).join('')}</div>`;
 const sw=(key,list,lab)=>`<div class="lbl" style="margin:0">${lab}</div><div class="sw">${list.map((c,i)=>`<button data-av="${key}" data-v="${i}" data-num style="background:${c}" aria-pressed="${AV[key]===i}" aria-label="${lab} ${i+1}"></button>`).join('')}</div>`;
 const swk=(key,list,lab)=>`<div class="lbl" style="margin:0">${lab}</div><div class="sw">${list.map(([k,l,_,c])=>`<button data-av="${key}" data-v="${k}" style="background:${c}" aria-pressed="${AV[key]===k}" aria-label="${lab}: ${l}"></button>`).join('')}</div>`;
 const tit=t=>`<div class="lbl" style="margin:4px 0 0">${t}</div>`;
 const genB=`<div class="gen">${GEN.map(([k,l])=>`<button data-gen="${k}" aria-pressed="${g===k}">${ava({...AV,...(g===k?{}:GDEF[k]),g:k})}<b>${l}</b></button>`).join('')}</div>`;
 const colT=['rayada','campera','buzo','vestido'].includes(AV.ro);
 const body={g:genB,h:sw('hc',HC.map(c=>c[2]),'Color de pelo')+opt('h',HAIR_G[g]),f:sw('s',SKINV,'Tono de piel')+swk('oj',EYES.map(e=>[e[0],e[1],0,e[3]]),'Color de ojos'),
  ro:tit('Arriba')+(colT?sw('sh',TC.map(c=>c[2]),'Color'):'')+opt('ro',ROPA_G[g])+tit('Abajo')+sw('pc',PC.map(c=>c[2]),'Color')+opt('pa',PANT_G[g]),
  a:opt('a',ACC_G[g]),ob:opt('ob',OBJ),col:sw('c',PAL,'Fondo')}[AT];
 $('#vAva').innerHTML=`<div class="top"><button class="ghost" data-home>‹ Volver</button><h2>Tu muñequito</h2></div>
  <div class="card" style="display:grid;gap:14px"><div class="avbig">${ava(AV)}</div>
  <button id="avRnd" class="dice">Al azar</button>
  <label style="display:grid;gap:6px;font-weight:700;color:var(--mut);font-size:14px">Tu nombre<input id="avName" value="${esc(AV.name)}" placeholder="Cómo te llamás"></label>
  <div class="avtabs">${tabs.map(([k,l])=>`<button data-at="${k}" aria-pressed="${AT===k}">${l}</button>`).join('')}</div>
  <div style="display:grid;gap:12px">${body}</div>
  <button class="pri" id="avSave">Listo</button></div>`;
}
/* mapa */
function renderMap(){
 {const L=LEVELS[MAP];let i=L.findIndex((_,j)=>unlocked(MAP,j)&&!DB.lv[MAP+j]);const fin=i<0;if(fin)i=L.length-1;
  const done=L.every((_,j)=>DB.lv[MAP+j]);const g=$('#goOn');
  g.innerHTML=MAP==='k'&&!unlocked('k',0)?`<small>Sala del teclado</small><b>Se abre al terminar la sala del bajo</b><span>Completá la Casa del Intérprete</span>`:MAP==='j'&&!unlocked('j',0)?`<small>Sala del bajo</small><b>Se abre al terminar el camino de la melodía</b><span>Llegá a la Ciudad Celestial</span>`:MAP==='b'&&!unlocked('b',0)?`<small>Sala de música</small><b>Se abre al terminar el camino del ritmo</b><span>Vencé al Gigante en el Castillo de la Duda</span>`:done&&(MAP==='b'||MAP==='j')?`<small>Sala completa</small><b>${esc(PLACE.b[L.length-1])}</b><span>Repetí las etapas para sumar sellos</span>`:done?`<small>Camino completo</small><b>Ver tu rollo</b><span>${MAP==='r'?'El camino del ritmo':'El camino de la melodía'}</span>`:`<small>${fin?'Camino completo':'Tu próxima etapa'}</small><b>${esc(PLACE[MAP][i])}</b><span>${fin?'Repetila para sumar sellos':'Etapa '+(i+1)+' · '+esc(L[i].t)}</span>`;
  if((MAP==='b'||MAP==='j'||MAP==='k')&&!unlocked(MAP,0)){delete g.dataset.lvl;delete g.dataset.rollo}else if(done&&(MAP==='b'||MAP==='j'||MAP==='k')){delete g.dataset.rollo;g.dataset.lvl=L.length-1}else if(done){delete g.dataset.lvl;g.dataset.rollo=MAP}else{delete g.dataset.rollo;g.dataset.lvl=i}}
 $('#mapIntro').textContent=MAP==='k'?'Las Montañas Deliciosas: los pastores muestran a lo lejos la Ciudad Celestial. Lo que aprendiste a escuchar, aplicado al teclado con las dos manos.':MAP==='j'?'La Casa del Intérprete: las lecciones que sostienen el camino, aplicadas al bajo.':MAP==='b'?'La sala de música del Palacio Hermoso: un lugar para descansar y prepararse, aplicando a la batería lo que aprendiste a escuchar.':MAP==='r'?'El camino del ritmo: de la Ciudad de Destrucción hasta vencer al Gigante Desesperación en el Castillo de la Duda.':'El camino de la melodía: cruzá el río y llegá a la Ciudad Celestial.';
 document.querySelectorAll('[data-map]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.map===MAP));
 const L=LEVELS[MAP],X=[.03,.45,.85,.35];
 const firstOpen=L.findIndex((_,i)=>unlocked(MAP,i)&&!DB.lv[lvKey(MAP,i)]);
 $('#map').innerHTML=L.map((l,i)=>{const st=DB.lv[lvKey(MAP,i)]||0,un=unlocked(MAP,i),cl=st?'done':i===firstOpen?'open':'';
  return `<div class="lvl" style="margin-left:calc(${X[i%4]} * (100% - 244px))"><button class="node ${cl}${i===L.length-1?' boss':''}" data-lvl="${i}" ${un?'':'disabled'} aria-label="Nivel ${i+1}: ${esc(l.t)}${un?'':', bloqueado'}">${un?i+1:LOCK}</button><div class="tx"><b>${esc(PLACE[MAP][i])}</b><span>${esc(l.t)}</span>${un?`<div class="stars">${[1,2,3].map(n=>SEAL(n,st>=n)).join('')}</div>`:''}</div></div>`}).join('');
 requestAnimationFrame(()=>{const m=$('#map'),r=m.getBoundingClientRect(),pts=[...m.querySelectorAll('.node')].map(n=>{const q=n.getBoundingClientRect();return [q.left-r.left+q.width/2,q.top-r.top+q.height/2]});
  const d=pts.map((p,i)=>i?`C ${pts[i-1][0]} ${(pts[i-1][1]+p[1])/2}, ${p[0]} ${(pts[i-1][1]+p[1])/2}, ${p[0]} ${p[1]}`:`M ${p[0]} ${p[1]}`).join(' ');
  m.insertAdjacentHTML('afterbegin',`<svg class="path" aria-hidden="true"><path d="${d}" fill="none" stroke="#c9d1e6" stroke-width="5" stroke-dasharray="2 12" stroke-linecap="round"/></svg>`)});
}
function startLevel(k,i){const l=LEVELS[k][i];const o={...DEF[k],...l,rep:0};start(o,{...o,lvl:{k,i},name:PLACE[k][i],n:5,seed:Math.floor(Math.random()*1e9),id:'L'+k+i})}

/* festejo */
function confetti(n=40){if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;const c=$('#confetti'),cols=['#2f55e4','#f2b705','#16935f','#ff6b6b','#16213e','#ff9f43'];
 for(let i=0;i<n;i++){const e=document.createElement('i');e.style.left=Math.random()*100+'%';e.style.background=cols[i%cols.length];e.style.setProperty('--dx',(Math.random()*160-80)+'px');e.style.setProperty('--r',(Math.random()*720-360)+'deg');e.style.animationDuration=(1.4+Math.random()*1.2)+'s';e.style.animationDelay=Math.random()*.25+'s';c.appendChild(e);setTimeout(()=>e.remove(),3000)}}
function floatTxt(t){const f=$('#float');f.textContent=t;f.classList.remove('go');void f.offsetWidth;f.classList.add('go')}
function jingle(kind){ac();const t=AC.currentTime+.02;
 const seq=kind==='perfect'?[[72,0],[76,.09],[79,.18],[84,.27]]:kind==='good'?[[72,0],[79,.12]]:[[55,0],[52,.14]];
 seq.forEach(([m,dt])=>tone(t+dt,440*Math.pow(2,(m-69)/12),kind==='bad'?.25:.22))}
function award(pct){
 const td=today();if(DB.sd!==td){const y=new Date();y.setDate(y.getDate()-1);const yd=y.getFullYear()+'-'+(y.getMonth()+1)+'-'+y.getDate();DB.sn=DB.sd===yd?(DB.sn||0)+1:1;DB.sd=td}
 if(pct===100)COMBO++;else COMBO=0;
 const mult=COMBO>=3?3:COMBO>=2?2:1,pts=Math.round(pct*10*mult);DB.pts+=pts;RUN+=pts;save();
 if(pts)floatTxt('+'+fmtN(pts)+(mult>1?'  x'+mult:''));
 if(pct===100){jingle('perfect');confetti(30)}else jingle(pct>=60?'good':'bad');
 showPts();
}
function showPts(){$('#exPts').innerHTML=`${COIN.replace('<svg','<svg width="20" height="20"')}${fmtN(DB.pts)}${COMBO>=2?`<span class="combo">x${COMBO>=3?3:2}</span>`:''}`}
function finishLevel(){
 const avg=Math.round(SCORES.reduce((a,b)=>a+(b||0),0)/SET.n),st=starsFor(avg),{k,i}=SET.lvl,key=lvKey(k,i),prev=DB.lv[key]||0;
 const gano=st&&!prev?premioDe(k,i):null,cayo=k==='r'&&i===4&&st&&!prev,rollo=k!=='b'&&k!=='j'&&k!=='k'&&st&&i===LEVELS[k].length-1;if(st>prev)DB.lv[key]=st;save();
 const next=LEVELS[k][i+1];
 $('#vDone').innerHTML=`<div class="top"><button class="ghost" data-home>‹ Mapa</button><h2>${esc(SET.name)}</h2></div>
  <div class="done card">${cayo?`<div class="cae"><div class="cruz">${CRUZ}</div><div class="yo">${ava()}</div><div class="fardo">${CARGA}</div></div><b class="cayo">¡La carga cayó!</b>`:''}<div class="bigstars">${[1,2,3].map(n=>`<span class="${st>=n?'on':''}" style="animation-delay:${n*.25}s">${SEAL(n,st>=n)}</span>`).join('')}</div>
  <b>${avg}%</b><span style="font-size:20px;font-weight:800">${st?(i===LEVELS[k].length-1?(k==='k'?'¡Viste la Ciudad Celestial desde el Monte Claro!':k==='j'?'¡Completaste la Casa del Intérprete!':k==='b'?'¡Tocaste el gran concierto!':k==='r'?'¡Venciste al Gigante Desesperación!':'¡Entraste a la Ciudad Celestial!'):st===3?'¡Perfecto, tres sellos!':`¡Llegaste a ${PLACE[SET.lvl.k][SET.lvl.i]}!`):'Casi: necesitás 60 % para pasar'}</span>
  <span class="mut">${esc(LEVELS[k][i].t)} · ganaste ${fmtN(RUN)} puntos${st>prev&&prev?' · mejoraste tu marca':''}</span>
  ${gano?`<div class="premio"><div class="yo">${ava({...(DB.ava||{}),[gano.key]:gano.v})}</div><div><b>¡Ganaste: ${esc(gano.nom)}!</b><button class="pri" data-ponerse="${gano.key}:${gano.v}">Ponérmelo</button></div></div>`:''}${st&&TEACH[k][i][2]?`<blockquote class="small"><p>“${esc(TEACH[k][i][2])}”</p><cite>${esc(TEACH[k][i][3])}</cite></blockquote>`:''}${rollo?`<button class="pri" data-rollo="${k}">Recibir el rollo del peregrino</button>`:''}${st&&next?`<button class="pri" id="lvNext">Seguir el camino: ${esc(PLACE[k][i+1])}</button>`:''}<button id="lvAgain">${st?'Repetir para más sellos':'Intentar de nuevo'}</button></div>`;
 view('vDone');if(st>=2)setTimeout(()=>confetti(60),300);if(st)setTimeout(()=>sfx('festejo'),200);
}


/* ===================== TABLERO DEL PROFE ===================== */
DB.board=DB.board||{};
function streakNow(){if(!DB.sd)return 0;const y=new Date();y.setDate(y.getDate()-1);const yd=y.getFullYear()+'-'+(y.getMonth()+1)+'-'+y.getDate();return DB.sd===today()||DB.sd===yd?(DB.sn||0):0}
function report(){const h=DB.hist,r=h.slice(-30);
 return {n:DB.name||'',av:DB.ava||null,pts:DB.pts||0,sn:streakNow(),lv:DB.lv||{},sets:Object.values(DB.sets).slice(-12).map(x=>[x.name,x.avg,x.d]),h:h.length,ha:r.length?Math.round(r.reduce((a,b)=>a+b.p,0)/r.length):0,t:Date.now()}}
const repLink=()=>location.href.split('#')[0]+'#p='+enc(report());
function readRep(){const m=location.hash.match(/p=([\w-]+)/);if(!m)return null;const r=dec(m[1]);return r&&r.t?r:null}
function progOf(lv,k){const L=LEVELS[k];let st=0,last=-1;L.forEach((_,i)=>{const v=lv[k+i]||0;st+=v;if(v)last=i});return {st,max:L.length*3,at:Math.min(last+2,L.length),done:last+1===L.length}}
function ago(t){const d=Math.floor((Date.now()-t)/864e5);return d<=0?'hoy':d===1?'ayer':`hace ${d} días`}
function repCard(r,full){const R=progOf(r.lv,'r'),M=progOf(r.lv,'m');
 return `<div class="kid card"><div class="kh">${ava(r.av)}<div><b>${esc(r.n||'Sin nombre')}</b><span class="mut">Actualizado ${ago(r.t)}</span></div></div>
 <div class="kst"><div><span>Rítmico</span><b>${R.done?'Completo':'Nivel '+R.at}</b><em>${SEAL(3,true)}${R.st}/${R.max}</em></div><div><span>Melódico</span><b>${M.done?'Completo':'Nivel '+M.at}</b><em>${SEAL(3,true)}${M.st}/${M.max}</em></div><div><span>Racha</span><b>${r.sn} ${r.sn===1?'día':'días'}</b><em>${fmtN(r.pts)} pts</em></div><div><span>Ejercicios</span><b>${r.h}</b><em>prom. ${r.h?r.ha+'%':'–'}</em></div></div>
 ${r.sets&&r.sets.length?`<details ${full?'open':''}><summary>Versiones que hizo (${r.sets.length})</summary>${r.sets.slice().reverse().map(([n,a,d])=>`<div class="vrow"><span>${esc(n||'Versión')}</span><b style="color:${a>=80?'var(--ok)':a>=60?'var(--warn)':'var(--bad)'}">${a}%</b></div>`).join('')}</details>`:''}
 </div>`}
function renderBoard(){const L=Object.entries(DB.board).sort((a,b)=>b[1].t-a[1].t);
 $('#vBoard').innerHTML=`<div class="top"><button class="ghost" data-home>‹ Volver</button><h2>Tablero del profe</h2></div>
 <div id="cloudB"><div class="card"><span class="mut">Cargando…</span></div></div>
 <div class="row" style="margin:14px 0"><button class="pri" id="toMake">Armar una versión</button></div>
 <h3 class="nsec">Alumnos que te mandaron su link</h3>
 ${L.length?L.map(([k,r])=>repCard(r)).join(''):`<div class="card empty"><b>Todavía no hay alumnos</b><span class="mut">Pediles que toquen “Mandar mi progreso al profe” en el inicio y te pasen el link. Al abrirlo, lo guardás acá.</span></div>`}`;
 renderCloud();const last=$('#vBoard').querySelectorAll('#vBoard > .kid');last.forEach((c,i)=>{if(!c.querySelector('.rm'))c.insertAdjacentHTML('beforeend',`<button class="ghost rm" data-rm="${esc(L[i][0])}">Sacar del tablero</button>`)})}
function homeRep(r){return `<div class="sent"><small>Te mandaron el progreso de un alumno</small>${repCard(r,true)}<button class="pri" id="saveRep">Guardar en mi tablero</button></div>`}



/* ===================== NUBE (Supabase) ===================== */
const SB_URL='https://ofpzqqdihoxsywsoonhv.supabase.co',SB_KEY='sb_publishable_cV0AWBE7Fq5TklzKQlIJVw_xw8w4wLV';
const APP_URL=location.origin+location.pathname;
let SBp=null;
function sb(){if(SBp)return SBp;SBp=new Promise((ok,no)=>{const mk=()=>ok(window.supabase.createClient(SB_URL,SB_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:'implicit'}}));
 if(window.supabase){mk();return}const t=document.createElement('script');t.src='lib/supabase.js';t.onload=mk;t.onerror=()=>{SBp=null;no(new Error('sin conexión'))};document.head.appendChild(t)});return SBp}
const nubeDatos=()=>{const d={...DB};delete d.board;delete d.nube;return d};
let NT=0;
function nubeSync(now){if(!DB.nube)return;perfilGuardar();clearTimeout(NT);NT=setTimeout(async()=>{try{if(!(await relink()))return;const c=await sb();const {error}=await c.rpc('guardar_progreso',{p_datos:nubeDatos()});if(error)throw error;DB.nube.ok=Date.now();try{localStorage.setItem(LS,JSON.stringify(DB))}catch(e){}const p=perfiles();if(p[DB.nube.codigo]){p[DB.nube.codigo].pend=0;perfilesSet(p)}}catch(e){}},now?50:3000)}
addEventListener('online',()=>nubeSync(true));
function ptsOf(d){return (d&&d.pts)||0}
async function nubeFlush(){clearTimeout(NT);if(!DB.nube)return true;try{if(!(await relink()))return false;const c=await sb();const {error}=await c.rpc('guardar_progreso',{p_datos:nubeDatos()});if(error)throw error;return true}catch(e){return false}}
function dbLimpio(){const keep={board:DB.board,tuto:DB.tuto,tips:DB.tips};DB=Object.assign({},keep);normDB()}
async function entrarCodigo(code){const c=await sb();let {data:{session}}=await c.auth.getSession();
 if(session&&session.user.email&&!session.user.is_anonymous)throw new Error('profe');
 if(!session){const w=$('#tsCode'),tok=await tsWait(w);if(!tok)throw new Error('captcha');const r=await c.auth.signInAnonymously({options:{captchaToken:tok}});tsReset(w);if(r.error)throw r.error}
 const otro=!!DB.nube;if(otro&&!(await nubeFlush()))throw new Error('Sin conexión: no pudimos guardar el progreso de '+DB.nube.apodo+'. Probá de nuevo con internet.');
 const {data,error}=await c.rpc('entrar_con_codigo',{p_codigo:code});if(error)throw error;if(!data)return null;
 const sv=data.datos;let msg='Tu progreso de este celu quedó guardado.';
 const loc=perfiles()[code];
 if(otro||loc){dbLimpio();msg='¡Hola, '+data.apodo+'! Empezás con tu propio progreso.'}
 if(loc&&loc.datos&&ptsOf(loc.datos)>ptsOf(sv)){const keep={board:DB.board,tuto:DB.tuto,tips:DB.tips};DB=Object.assign({},loc.datos,keep);normDB();msg='Seguís donde dejaste.'}
 else if(sv&&Object.keys(sv).length&&(otro||loc||ptsOf(sv)>=ptsOf(DB))){const keep={board:DB.board,tuto:DB.tuto,tips:DB.tips};DB=Object.assign({},sv,keep);normDB();msg='Recuperamos tu progreso guardado.'}
 DB.nube={apodo:data.apodo,codigo:code,ok:0};save();nubeSync(true);return {apodo:data.apodo,msg}}
function entrarSinRed(code){const l=perfiles()[code];if(!l)return null;const keep={board:DB.board,tuto:DB.tuto,tips:DB.tips};DB=Object.assign({},l.datos||{},keep);normDB();DB.nube={apodo:l.apodo,codigo:code,ok:0,pend:1};try{localStorage.setItem(LS,JSON.stringify(DB))}catch(e){}return {apodo:l.apodo,msg:'Sin internet: jugás igual y se guarda cuando vuelva la conexión.'}}
function normDB(){DB.lv=DB.lv||{};DB.hist=DB.hist||[];DB.sets=DB.sets||{};DB.board=DB.board||{};DB.pts=DB.pts||0}
let CSEL=null,CLIST=1;function codeOpen(){CSEL=null;CLIST=1;renderCode()}
function renderCode(err){const n=DB.nube;
 $('#vCode').innerHTML=`<div class="top"><button class="ghost" data-home>‹ Volver</button><h2>Tu cuenta</h2></div><div class="nk">
 ${n?`<span class="ntag">ALUMNO</span><h1>Hola, ${esc(n.apodo)}</h1><p class="sub">Tu progreso se guarda solo en la nube.${n.ok?' Última vez: '+ago(n.ok)+'.':''}</p>
  <div class="nbox"><b>Tu progreso no se pierde</b><p>• Tus etapas, tu muñequito y tus premios quedan guardados aunque cambies de celu.</p><p>• En otro celu, entrá con el mismo código.</p></div>
  <button id="codeOut">Salir de esta cuenta en este celu</button>`
 :(()=>{const pf=Object.values(perfiles()).sort((a,b)=>b.t-a.t),sel=CSEL&&perfiles()[CSEL];
  return pf.length&&!sel&&CLIST?`<span class="ntag">ALUMNO</span><h1>¿Quién juega?</h1><p class="sub">Tocá tu nombre. Si no estás, entrá con tu código.</p>
  <div class="quien">${pf.map(x=>`<button class="qbtn" data-quien="${esc(x.codigo)}">${ava((x.datos||{}).ava||{})}<span><b>${esc(x.apodo)}</b><small>${(ptsOf(x.datos)).toLocaleString('es-AR')} pts</small></span></button>`).join('')}</div>
  <button class="pri" data-quien="">Entrar con otro código</button>
  <div class="nbox"><b>Tu progreso no se pierde</b><p>• Cada uno juega con lo suyo, aunque compartan el celu.</p><p>• Sin internet también: se guarda cuando vuelva la conexión.</p></div>`:''})()||`<span class="ntag">ALUMNO</span><h1>${CSEL&&perfiles()[CSEL]?'Hola, '+esc(perfiles()[CSEL].apodo):'Entrá a tu camino'}</h1><p class="sub">${CSEL&&perfiles()[CSEL]?'Escribí tu código para entrar.':'Escribí el código que te dio el profe. No hace falta mail ni contraseña.'}</p>
  <div class="nbox"><input id="codeIn" class="codein" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" inputmode="text" aria-label="Código de 6 caracteres" placeholder="······">
  <div class="tsw" id="tsCode"></div><p class="nerr" role="alert">${err?esc(err):''}</p><button class="pri" id="codeGo">Entrar</button>${Object.keys(perfiles()).length?'<button class="lnk" data-quien="-">‹ Volver a ¿Quién juega?</button>':''}</div>
  <div class="nbox"><b>Tu progreso no se pierde</b><p>• Tus etapas, tu muñequito y tus premios quedan guardados aunque cambies de celu.</p><p>• El profe puede ayudarte justo en lo que más te cuesta.</p></div>
  <button class="lnk" data-home>Jugar sin cuenta (el progreso queda solo en este celu)</button>`}</div>`;
 view('vCode');tsMount($('#tsCode'));const i=$('#codeIn');if(i){i.addEventListener('input',()=>{i.value=i.value.toUpperCase().replace(/[^A-Z0-9]/g,'')});i.addEventListener('keydown',e=>{if(e.key==='Enter')$('#codeGo').click()})}}
async function codeGo(){const i=$('#codeIn'),v=(i.value||'').trim().toUpperCase(),b=$('#codeGo');if(v.length!==6){renderCode('El código tiene 6 letras y números.');return}
 b.disabled=true;b.textContent='Entrando…';
 if(!navigator.onLine&&perfiles()[v]){const r=entrarSinRed(v);if(r){CSEL=null;home();toast(`¡Listo, ${r.apodo}! ${r.msg}`);return}}
 try{const r=await entrarCodigo(v);if(r)CSEL=null;if(!r){renderCode('Ese código no existe. Revisalo con el profe.');return}home();toast(`¡Listo, ${r.apodo}! ${r.msg}`)}
 catch(e){if(!/intentos|profe/i.test(e.message||'')&&perfiles()[v]&&(!navigator.onLine||!/captcha/i.test(e.message||''))){const r=entrarSinRed(v);if(r){CSEL=null;home();toast(`¡Listo, ${r.apodo}! ${r.msg}`);return}}
  renderCode(/intentos|Sin conexión/i.test(e.message||'')?e.message:e.message==='profe'?'En este navegador estás entrado como profe. Para probar un código usá una ventana de incógnito o salí de la cuenta de profe.':/captcha/i.test(e.message||'')?'No pudimos comprobar que sos una persona. Esperá unos segundos y probá de nuevo.':'No se pudo conectar. Revisá tu internet y probá de nuevo.')}}
async function codeOut(){const ok=await nubeFlush();if(DB.nube&&DB.nube.codigo)perfilGuardar(!ok);else if(!ok){toast('Sin conexión: conectate a internet para salir sin perder progreso.');return}dbLimpio();save();home();toast(ok?'Saliste. Tu progreso quedó guardado.':'Saliste. Tu progreso quedó en este celu y se sube cuando haya internet.')}



/* ---- perfiles del celu (varios alumnos, sin internet) ---- */
const PK='dictado_perfiles';
function perfiles(){try{return JSON.parse(localStorage.getItem(PK)||'{}')}catch(e){return {}}}
function perfilesSet(p){try{localStorage.setItem(PK,JSON.stringify(p))}catch(e){/* lleno: recortar ejercicios viejos */for(const k in p){const h=(p[k].datos||{}).hist;if(h&&h.length>300)p[k].datos.hist=h.slice(-300)}try{localStorage.setItem(PK,JSON.stringify(p))}catch(e2){}}}
function perfilGuardar(pend){const n=DB.nube;if(!n||!n.codigo)return;const p=perfiles();p[n.codigo]={apodo:n.apodo,codigo:n.codigo,datos:nubeDatos(),t:Date.now(),pend:pend?1:(p[n.codigo]||{}).pend&&!n.ok?1:0};perfilesSet(p)}
function perfilQuitar(c){const p=perfiles();delete p[c];perfilesSet(p)}
async function relink(){const n=DB.nube;if(!n||!n.pend||!n.codigo)return true;try{const c=await sb();const {data:{session}}=await c.auth.getSession();if(!session)return false;const {data,error}=await c.rpc('entrar_con_codigo',{p_codigo:n.codigo});if(error||!data)return false;delete n.pend;return true}catch(e){return false}}

/* ---- captcha (Cloudflare Turnstile) ---- */
const TS_KEY='0x4AAAAAAHCpiCNigXL-THnP';let TSp=null;
function tsLoad(){if(TSp)return TSp;TSp=new Promise((ok,no)=>{if(window.turnstile){ok(window.turnstile);return}const t=document.createElement('script');t.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';t.async=true;t.onload=()=>ok(window.turnstile);t.onerror=()=>{TSp=null;no(new Error('captcha'))};document.head.appendChild(t)});return TSp}
async function tsMount(el){if(!el)return;try{const ts=await tsLoad();if(!el.isConnected)return;el.innerHTML='';delete el.dataset.tok;
 el.dataset.wid=ts.render(el,{sitekey:TS_KEY,theme:'light',language:'es',size:'flexible',callback:t=>{el.dataset.tok=t},'expired-callback':()=>{delete el.dataset.tok},'error-callback':()=>{delete el.dataset.tok}})}catch(e){}}
async function tsWait(el,ms=10000){const t0=Date.now();while(el&&!el.dataset.tok&&Date.now()-t0<ms)await new Promise(r=>setTimeout(r,200));return el&&el.dataset.tok||null}
function tsReset(el){if(!el)return;delete el.dataset.tok;try{window.turnstile.reset(el.dataset.wid)}catch(e){}}

/* ---- tablero del profe en la nube ---- */
let PROFE=null,CB={al:[],pr:{}},CBT=0;
function reportOf(d,apodo,t){d=d||{};const h=d.hist||[],r=h.slice(-30);let sn=0;if(d.sd){const y=new Date();y.setDate(y.getDate()-1);const yd=y.getFullYear()+'-'+(y.getMonth()+1)+'-'+y.getDate();sn=d.sd===today()||d.sd===yd?(d.sn||0):0}
 return {n:apodo,av:d.ava||null,pts:d.pts||0,sn,lv:d.lv||{},sets:Object.values(d.sets||{}).slice(-12).map(x=>[x.name,x.avg,x.d]),h:h.length,ha:r.length?Math.round(r.reduce((a,b)=>a+b.p,0)/r.length):0,t:t?Date.parse(t):0}}
const dOf=s=>{const [y,m,dd]=String(s).split('-').map(Number);return new Date(y,m-1,dd)};
const lvName=v=>{const m=/^L([rmbj])(\d+)$/.exec(v||'');return m&&LEVELS[m[1]]&&LEVELS[m[1]][+m[2]]?LEVELS[m[1]][+m[2]].t:null};
function aviso(d){d=d||{};const h=d.hist||[];if(!h.length)return 'Todavía no hizo ejercicios';
 const dias=Math.floor((Date.now()-dOf(h[h.length-1].d))/864e5);if(dias>=4)return `Hace ${dias} días que no practica`;
 const g={};h.slice(-30).forEach(x=>{const n=lvName(x.v);if(n)(g[n]=g[n]||[]).push(x.p)});let peor=null;
 Object.entries(g).forEach(([n,a])=>{if(a.length>=2){const m=a.reduce((p,q)=>p+q,0)/a.length;if(m<65&&(!peor||m<peor[1]))peor=[n,m]}});
 return peor?`Le cuesta: ${peor[0].toLowerCase()}`:''}
function fallan(){const g={},lim=Date.now()-7*864e5;Object.values(CB.pr).forEach(p=>((p.datos||{}).hist||[]).forEach(x=>{if(dOf(x.d)<lim)return;const n=lvName(x.v);if(n)(g[n]=g[n]||[]).push(x.p)}));
 return Object.entries(g).map(([n,a])=>[n,Math.round(a.reduce((p,q)=>p+q,0)/a.length),a.length]).sort((a,b)=>a[1]-b[1]).slice(0,8)}
async function profeSesion(){try{const c=await sb();const {data:{session}}=await c.auth.getSession();if(session&&session.user.email&&!session.user.is_anonymous){PROFE={c,u:session.user};await c.from('profes').upsert({user_id:session.user.id},{onConflict:'user_id',ignoreDuplicates:true});return PROFE}}catch(e){}PROFE=null;return null}
async function cargarNube(){const {c}=PROFE;const [a,p]=await Promise.all([c.from('alumnos').select('id,apodo,codigo,creado').order('creado'),c.from('progreso').select('alumno_id,datos,actualizado')]);
 if(a.error||p.error)throw a.error||p.error;CB.al=a.data;CB.pr={};p.data.forEach(x=>CB.pr[x.alumno_id]=x)}
function cloudHTML(nuevo){if(!PROFE)return `<div class="card nlog"><b>Tus alumnos, automáticamente</b><span class="mut">Entrá con tu mail y vas a ver el progreso de cada alumno sin que te manden nada. Te llega un link para entrar, sin contraseña.</span>
 <input id="pfMail" type="email" autocomplete="email" placeholder="tu@mail.com" aria-label="Tu mail"><div class="tsw" id="tsProfe"></div><p class="nerr" role="alert"></p><button class="pri" id="pfGo">Mandarme el link</button></div>`;
 const al=CB.al,hoy=al.filter(a=>((CB.pr[a.id]||{}).datos||{}).hist&&CB.pr[a.id].datos.hist.some(x=>x.d===today())).length;
 const rs=al.map(a=>{const p=CB.pr[a.id];return [a,reportOf(p&&p.datos,a.apodo,p?p.actualizado:a.creado),p?aviso(p.datos):'Todavía no entró con su código']});
 const conD=rs.filter(x=>x[1].h),prom=conD.length?Math.round(conD.reduce((s,x)=>s+x[1].ha,0)/conD.length):0,F=fallan();
 const quien=`<p class="mut pfwho">Entraste como profe con <b>${esc(PROFE.u.email||'')}</b></p>`;
 return `${quien}<div class="chips3"><div><b>${al.length}</b><span>alumnos</span></div><div><b>${hoy}</b><span>practicaron hoy</span></div><div><b>${conD.length?prom+'%':'–'}</b><span>promedio</span></div></div>
 ${nuevo?`<div class="card ncode"><span class="mut">Pasale este código a <b>${esc(nuevo.apodo)}</b>. Lo usa para entrar desde su celu, y otra vez si cambia de celu.</span><div class="codebig">${esc(nuevo.code)}</div><div class="row2"><button class="btn" id="cpCode" data-c="${esc(nuevo.code)}">Copiar</button><a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(`¡Hola ${nuevo.apodo}! Tu código para Rhythm Legends es ${nuevo.code}. Entrá a ${APP_URL} y tocá “Entrar con código”.`)}">Mandar por WhatsApp</a></div></div>`:''}
 <h3 class="nsec">Tus alumnos</h3>
 ${rs.length?rs.map(([a,r,w])=>`<div class="ncard">${repCard(r)}${w?`<p class="nwarn">${esc(w)}</p>`:''}<details class="nmore"><summary>Código y opciones</summary><div class="row2"><span class="codesm">${esc(a.codigo)}</span><button data-rmal="${a.id}">Borrar alumno</button></div></details></div>`).join(''):`<div class="card empty"><b>Todavía no agregaste alumnos</b><span class="mut">Tocá “Agregar alumno”, poné su apodo y pasale el código que te da el juego.</span></div>`}
 <div class="card nadd"><label for="alApodo"><b>Agregar alumno</b></label><input id="alApodo" maxlength="30" placeholder="Apodo (mejor sin apellido)"><button class="pri" id="alNew">Crear código</button></div>
 ${F.length?`<h3 class="nsec">Dónde fallan · últimos 7 días</h3><div class="card nfig">${F.map(([n,m,c])=>`<div class="fig"><span>${esc(n)}</span><div class="fbar"><i style="width:${m}%;background:${m<65?'var(--bad)':'#f2b705'}"></i></div><b>${m}%</b></div>`).join('')}<span class="mut">En rojo, lo que conviene repasar en clase.</span></div>`:''}
 <div class="row2"><button id="cbRef">Actualizar</button><button id="pfOut">Salir de la cuenta de profe</button></div>`}
async function renderCloud(nuevo){const el=$('#cloudB');if(!el)return;clearTimeout(CBT);
 await profeSesion();
 if(PROFE){try{await cargarNube()}catch(e){el.innerHTML=`<div class="card"><b>No se pudo cargar</b><span class="mut">Revisá tu internet y tocá Actualizar.</span><button id="cbRef">Actualizar</button></div>`;return}}
 if(!$('#cloudB'))return;$('#cloudB').innerHTML=cloudHTML(nuevo);tsMount($('#tsProfe'));
 if(PROFE)CBT=setTimeout(()=>{if(!$('#vBoard').hidden)renderCloud()},30000)}
async function pfGo(){const m=($('#pfMail').value||'').trim(),e=$('#cloudB .nerr');if(!/^\S+@\S+\.\S+$/.test(m)){e.textContent='Revisá el mail.';return}
 const b=$('#pfGo');b.disabled=true;b.textContent='Mandando…';
 try{const c=await sb();const w=$('#tsProfe'),tok=await tsWait(w);if(!tok)throw new Error('captcha');const {error}=await c.auth.signInWithOtp({email:m,options:{emailRedirectTo:APP_URL,shouldCreateUser:true,captchaToken:tok}});tsReset(w);if(error)throw error;
  $('#cloudB').innerHTML=`<div class="card nlog"><b>Revisá tu mail</b><span class="mut">Te mandamos un link a ${esc(m)}. Abrilo desde este mismo celu o compu y vas a volver acá ya adentro.</span></div>`}
 catch(e){b.disabled=false;b.textContent='Mandarme el link';e.textContent=/rate|seconds/i.test(e.message||'')?'Esperá un minuto antes de pedir otro link.':/captcha/i.test(e.message||'')?'No pudimos comprobar que sos una persona. Esperá unos segundos y probá de nuevo.':'No se pudo mandar. Revisá tu internet.'}}
async function alNew(){const i=$('#alApodo'),ap=(i.value||'').trim();if(!ap){i.focus();return}const b=$('#alNew');b.disabled=true;
 try{const {data,error}=await PROFE.c.rpc('crear_alumno',{p_apodo:ap});if(error)throw error;await renderCloud({apodo:ap,code:data})}catch(e){b.disabled=false;toast('No se pudo crear el alumno. Probá de nuevo.')}}
let RMC=null;
async function rmAl(id,b){if(RMC!==id){RMC=id;b.textContent='¿Seguro? Tocá de nuevo';return}RMC=null;try{const {error}=await PROFE.c.from('alumnos').delete().eq('id',id);if(error)throw error;renderCloud()}catch(e){toast('No se pudo borrar.')}}
async function pfOut(){try{await PROFE.c.auth.signOut()}catch(e){}PROFE=null;renderCloud()}
if(/access_token|error_description/.test(location.hash)){sb().then(async c=>{await c.auth.getSession();history.replaceState(null,'',APP_URL);PROFE=null;renderBoard();view('vBoard')}).catch(()=>{})}
if(DB.nube)setTimeout(()=>nubeSync(true),1500);

/* ===================== EL ROLLO ===================== */
const INSCR='Este rollo es solo una señal del camino. El verdadero rollo, el de la vida eterna, te espera mucho más adelante.';
const VERS=['“Sé fiel hasta la muerte, y yo te daré la corona de la vida.”','Apocalipsis 2:10'];
function rolloData(k){const L=LEVELS[k];return {k,name:DB.name||'Peregrino',sel:L.reduce((a,_,j)=>a+(DB.lv[k+j]||0),0),max:L.length*3,camino:k==='r'?'el camino del ritmo, desde la Ciudad de Destrucción hasta vencer al Gigante Desesperación':'el camino de la melodía, desde el Río de Agua de Vida hasta la Ciudad Celestial',fecha:new Date().toLocaleDateString('es-AR',{day:'numeric',month:'long',year:'numeric'})}}
function renderRollo(k,festejo){const r=rolloData(k);
 $('#vRollo').innerHTML=`<div class="top"><button class="ghost" data-home>‹ Mapa</button><h2>Camino completo</h2></div>
 <div class="rl"><h1>¡Completaste ${k==='r'?'el camino del ritmo':'el camino de la melodía'}!</h1>
 <div class="esc">${ava()}<img src="grabados/rollo.png" alt=""></div><b class="rec">Recibiste el rollo del peregrino</b>
 <div class="pergam"><span class="t">Rollo del peregrino</span><p><b>${esc(r.name)}</b> recorrió ${r.camino}.</p>
 <div class="sel">${SEAL(3,true)} ${r.sel} de ${r.max} sellos</div>
 <p class="ins">${INSCR}</p><span class="v">${VERS[0]} ${VERS[1]}</span><span class="f">${r.fecha}</span></div>
 <button class="pri" id="rlSave">Guardar el rollo</button><button id="rlSend">Mandárselo al profe</button></div>`;
 $('#vRollo').dataset.k=k;view('vRollo');music(null);if(festejo){sfx('rollo');setTimeout(()=>confetti(70),400)}}
function svgImg(svg){return new Promise(res=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>res(null);i.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg.replace('<svg','<svg xmlns="http://www.w3.org/2000/svg"'))})}
function wrap(c,txt,x,y,w,lh){const ws=txt.split(' ');let line='';for(const wd of ws){const t=line?line+' '+wd:wd;if(c.measureText(t).width>w&&line){c.fillText(line,x,y);y+=lh;line=wd}else line=t}if(line)c.fillText(line,x,y);return y+lh}
async function rolloPNG(k){const r=rolloData(k),W=1080,H=1500,cv=document.createElement('canvas');cv.width=W;cv.height=H;const c=cv.getContext('2d');
 try{await document.fonts.ready}catch(e){}
 const bg=await new Promise(res=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>res(null);i.src='pergamino.jpg'});
 if(bg)c.drawImage(bg,0,0,W,W*bg.height/bg.width);else{c.fillStyle='#ead6a4';c.fillRect(0,0,W,H)}
 c.fillStyle='#f6e7bfee';c.fillRect(90,200,W-180,H-330);c.lineWidth=8;c.strokeStyle='#2b1a0a';c.strokeRect(90,200,W-180,H-330);
 c.fillStyle='#ecd9a6';c.fillRect(60,170,W-120,46);c.fillRect(60,H-160,W-120,46);c.strokeRect(60,170,W-120,46);c.strokeRect(60,H-160,W-120,46);
 c.textAlign='center';c.fillStyle='#a8231a';c.font='34px "Press Start 2P",monospace';c.fillText('Rhythm Legends',W/2,110);
 c.fillStyle='#2b1a0a';c.font='30px "Press Start 2P",monospace';c.fillText('Rollo del peregrino',W/2,300);
 const av=await svgImg(ava());if(av)c.drawImage(av,W/2-90,330,180,240);
 c.font='600 40px Figtree,sans-serif';let y=wrap(c,r.name+' recorrió '+r.camino+'.',W/2,650,W-300,54);
 const se=await svgImg(SEAL(3,true));if(se)c.drawImage(se,W/2-210,y-10,64,64);c.font='800 40px Figtree,sans-serif';c.textAlign='left';c.fillText(r.sel+' de '+r.max+' sellos',W/2-130,y+38);c.textAlign='center';
 c.font='italic 600 46px "Cormorant Garamond",serif';y=wrap(c,INSCR,W/2,y+140,W-280,60);
 c.fillStyle='#a8231a';c.font='700 32px Figtree,sans-serif';y=wrap(c,VERS[0]+' '+VERS[1],W/2,y+30,W-300,44);
 c.fillStyle='#6b5236';c.font='500 30px Figtree,sans-serif';c.fillText(r.fecha,W/2,H-200);
 return new Promise(res=>cv.toBlob(res,'image/png'))}

/* ---------- inicio ---------- */
function home(){
 const L=readLink();
 const RP=readRep();
 $('#sentBox').innerHTML=RP?homeRep(RP):L?`<div class="sent"><small>Te mandaron una versión${L.for?' para '+esc(L.for):''}</small><b>${esc(L.name||'Práctica')}</b><span>${L.n} ejercicios de dictado ${L.k==='r'?'rítmico':'melódico'} · ${L.ts}/4${L.k==='m'?' · clave de '+(L.c==='f'?'fa':'sol'):''}${DB.sets[L.id]?' · tu último resultado: '+DB.sets[L.id].avg+'%':''}</span><button class="pri" id="goSet">${DB.sets[L.id]?'Hacerla de nuevo':'Empezar'}</button></div>`:'';
 const nm=DB.name;$('#me').innerHTML=`<button class="avb" id="toAva" aria-label="Cambiar mi muñequito">${ava(null,conCarga())}</button><div><h1>${nm?'Hola, '+esc(nm):'¡Bienvenido!'}</h1><div class="pills"><span class="pill">${COIN}${fmtN(DB.pts)} puntos</span><span class="pill">${FIRE}${streakNow()} ${streakNow()===1?'día':'días'} de racha</span></div></div>`;
 renderMap();
 const h=DB.hist,td=h.filter(x=>x.d===today()).length,avg=h.length?Math.round(h.slice(-30).reduce((a,b)=>a+b.p,0)/Math.min(30,h.length)):0;
 $('#stats').innerHTML=`<div><b>${h.length}</b><span>ejercicios hechos</span></div><div><b>${h.length?avg+'%':'–'}</b><span>promedio reciente</span></div><div><b>${td}</b><span>hoy</span></div>`;
 const tc=$('#toCode');if(tc)tc.innerHTML=DB.nube?`☁ Cuenta: ${esc(DB.nube.apodo)}`:Object.keys(perfiles()).length?'¿Quién juega?':'Entrar con código';const sp=$('#sendProg');if(sp)sp.hidden=!!DB.nube;
 view('vHome');
 if(!$('#tuto').hidden)tuto(TI);else if(!DB.tuto&&!DB.hist.length&&!readLink()&&!readRep()&&!/access_token/.test(location.hash))tuto(0);
}
function start(o,set){O={...o,figs:[...o.figs]};SET=set||null;IDX=0;SCORES=[];COMBO=0;RUN=0;view('vEx');newEx();showPts();if(!DB.tips&&!DB.hist.length)setTimeout(()=>tip(0),400)}


/* ---------- tutorial ---------- */
const MED=c=>`<img src="pixel/m_${c}.png" alt="" style="width:44px;height:44px;image-rendering:pixelated">`;
const TUTO=[
 ['Bienvenido, peregrino',()=>`<div class="tart">${ava(null,true)}</div><p>Sos un peregrino camino a la Ciudad Celestial, como Cristiano en <i>El progreso del peregrino</i>. En el viaje vas a aprender a escuchar y escribir música.</p><p>Primero armá tu muñequito tocando tu foto en el inicio.</p>`],
 ['El mapa',()=>`<div class="tart row">${MED('azul')}${MED('violeta')}${MED('rojo')}${MED('oro')}</div><p>Hay dos caminos: el del <b>ritmo</b> y el de la <b>melodía</b>. Cada parada es una etapa con una enseñanza del libro.</p><p>Tocá la etapa que brilla para seguir avanzando.</p>`],
 ['Cómo se juega',()=>`<ol class="tsteps"><li><b>Escuchá.</b> Tocá el botón amarillo. Primero suena un compás de cuenta.</li><li><b>Escribí</b> lo que oíste: en el ritmo marcás los golpes en la cuadrilla, en la melodía elegís las notas en el teclado.</li><li><b>Corregí.</b> Podés escuchar las veces que quieras antes.</li></ol>`],
 ['Sellos y premios',()=>`<div class="tseals"><div>${SEAL(1,true)}<b>60 %</b><span>pasás la etapa</span></div><div>${SEAL(2,true)}<b>80 %</b><span>muy bien</span></div><div>${SEAL(3,true)}<b>95 %</b><span>perfecto</span></div></div><p>En algunas etapas también ganás piezas nuevas para tu muñequito: sombrero, capa, bastón, farol…</p>`],
 ['Las salas de música',()=>`<div class="tart row">${MED('oro')}</div><p>Cuando terminás el camino del ritmo se abre la <b>sala de música</b>, para aplicarlo a la batería. Y cuando terminás el de la melodía, se abre la <b>Casa del Intérprete</b>, para el bajo.</p><p>¡Buen camino!</p>`]];
let TI=0;
function tuto(i){TI=i;const [t,f]=TUTO[i],last=i===TUTO.length-1;const el=$('#tuto');el.hidden=false;
 el.innerHTML=`<div class="tcard card" role="dialog" aria-modal="true" aria-labelledby="tutoT"><small class="tnum">${i+1} de ${TUTO.length}</small><h2 id="tutoT">${t}</h2>${f()}
 <div class="tdots">${TUTO.map((_,k)=>`<i class="${k===i?'on':''}"></i>`).join('')}</div>
 <div class="tnav">${i?'<button id="tPrev">Anterior</button>':'<button id="tSkip">Saltar</button>'}<button class="pri" id="tNext">${last?'¡A jugar!':'Siguiente'}</button></div></div>`;
 $('#tNext').focus()}
function tutoEnd(){$('#tuto').hidden=true;$('#tuto').innerHTML='';if(!DB.tuto){DB.tuto=1;save()}}
const TIPS=[['#exPlay','Tocá acá para escuchar. Primero suena un compás de cuenta.'],['#exInput','Escribí acá lo que escuchaste.'],['#exActs .pri','Cuando termines, tocá acá para corregir.']];
let TP=-1;
function tip(i){document.querySelectorAll('.tipon').forEach(e=>e.classList.remove('tipon'));const b=$('#tipb');
 if(i>=TIPS.length||$('#vEx').hidden){b.hidden=true;TP=-1;DB.tips=1;save();return}
 TP=i;const t=document.querySelector(TIPS[i][0]);if(!t){tip(i+1);return}
 t.classList.add('tipon');t.scrollIntoView({block:'center',behavior:'smooth'});
 b.innerHTML=`<p>${TIPS[i][1]}</p><button class="pri" id="tipOk">${i===TIPS.length-1?'¡Entendido!':'Siguiente'}</button>`;b.hidden=false;
 setTimeout(()=>{const r=t.getBoundingClientRect(),bh=b.offsetHeight,below=r.bottom+bh+16<innerHeight;b.style.top=(below?r.bottom+10:Math.max(8,r.top-bh-10))+'px';b.classList.toggle('up',!below)},350)}

/* ---------- eventos ---------- */
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(b.id==='toCode'){codeOpen();return}
 if(b.dataset.quien!==undefined){const q=b.dataset.quien;if(q==='-'){CSEL=null;CLIST=1}else if(q===''){CSEL=null;CLIST=0}else{CSEL=q;CLIST=1}renderCode();const i=$('#codeIn');if(i)setTimeout(()=>i.focus(),50);return}
 if(b.id==='codeGo'){codeGo();return}
 if(b.id==='codeOut'){codeOut();return}
 if(b.id==='pfGo'){pfGo();return}
 if(b.id==='pfOut'){pfOut();return}
 if(b.id==='cbRef'){renderCloud();return}
 if(b.id==='alNew'){alNew();return}
 if(d.rmal){rmAl(d.rmal,b);return}
 if(b.id==='cpCode'){navigator.clipboard&&navigator.clipboard.writeText(d.c).then(()=>toast('Código copiado'));return}
 if(b.id==='tNext'){if(TI<TUTO.length-1)tuto(TI+1);else tutoEnd();return}
 if(b.id==='tPrev'){tuto(TI-1);return}
 if(b.id==='tSkip'){tutoEnd();return}
 if(b.id==='toTuto'){tuto(0);return}
 if(b.id==='tipOk'){tip(TP+1);return}
 if(d.home!==undefined){stopPlay();home();return}
 if(d.rollo){renderRollo(d.rollo,b.closest('#vDone')!==null);return}
 if(b.id==='rlSave'){rolloPNG($('#vRollo').dataset.k).then(async bl=>{const f=new File([bl],'rollo-del-peregrino.png',{type:'image/png'});if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:'Rollo del peregrino'})}catch(e){}}else{const a=document.createElement('a');a.href=URL.createObjectURL(bl);a.download=f.name;a.click()}});return}
 if(b.id==='rlSend'){const k=$('#vRollo').dataset.k;shareText(`${DB.name||'Un alumno'} completó ${k==='r'?'el camino del ritmo':'el camino de la melodía'} en Rhythm Legends: ${repLink()}`);return}
 if(b.id==='musBtn'){MUS.on=!MUS.on;DB.musica=MUS.on;save();b.setAttribute('aria-pressed',MUS.on);b.setAttribute('aria-label',MUS.on?'Apagar la música':'Prender la música');if(MUS.on){MUS.unlocked=true;const w=MUS.want;MUS.src='__';music(w)}else{const w=MUS.want;music(null);MUS.want=w}return}
 if(d.map){MAP=d.map;DB.map=MAP;save();renderMap();return}
 if(d.lvl!==undefined){renderIntro(MAP,+d.lvl);return}
 if(b.id==='lvNext'){const {k,i}=SET.lvl;renderIntro(k,i+1);return}
 if(b.id==='lvAgain'){const {k,i}=SET.lvl;startLevel(k,i);return}
 if(b.id==='toAva'){AV=null;AT='g';renderAva();view('vAva');return}
 if(d.dp&&!checked){ANS[d.dp][+d.dx]^=1;renderDrum();renderActs();if(ANS[d.dp][+d.dx]&&KIT.ready){ac();kitHit(d.dp,AC.currentTime+.01,.7,AC.destination)}return}
 if(d.ponerse){const [kk,vv]=d.ponerse.split(':');DB.ava={...(DB.ava||{}),[kk]:vv};save();b.textContent='¡Listo!';b.disabled=true;AV=null;return}
 if(d.av){AV.name=$('#avName').value;AV[d.av]=d.num!==undefined?+d.v:d.v;renderAva();return}
 if(d.gen){AV.name=$('#avName').value;if(genOf(AV)!==d.gen)AV={...AV,...GDEF[d.gen]};AV.g=d.gen;AT='h';renderAva();return}
 if(d.at){AV.name=$('#avName').value;AT=d.at;renderAva();return}
 if(b.id==='avRnd'){const P=(L,key)=>{const ok=L.filter(o=>!key||!bloqueado(key,o[0]));return ok[rnd(ok.length)][0]};const g=genOf(AV);AV={...AV,g,name:$('#avName').value,h:P(HAIR_G[g]),hc:rnd(HC.length),sh:rnd(TC.length),pc:rnd(PC.length),s:rnd(SKIN.length),oj:P(EYES),a:P(ACC_G[g],'a'),ro:P(ROPA_G[g],'ro'),pa:P(PANT_G[g]),sh:rnd(TCOL.length),ob:P(OBJ,'ob'),c:rnd(PAL.length)};renderAva();return}
 if(b.id==='avSave'){const {name,...av}=AV;DB.ava=av;DB.name=$('#avName').value.trim();save();home();return}
 if(d.start){const o={...DEF[d.start],...(DB.opt[d.start]||{})};start(o);return}
 if(b.id==='goSet'){const L=readLink();start(L,L);return}
 if(b.id==='toProfe'||b.id==='toMake'){renderProfe();view('vProfe');return}
 if(b.id==='toBoard'||b.id==='backBoard'){renderBoard();view('vBoard');return}
 if(d.rm){if(confirm('¿Sacar a este alumno del tablero?')){delete DB.board[d.rm];save();renderBoard()}return}
 if(b.id==='saveRep'){const r=readRep();const k=(r.n||'sin nombre').trim().toLowerCase();if(!DB.board[k]||DB.board[k].t<=r.t)DB.board[k]=r;save();history.replaceState(null,'',location.pathname);toast(`Guardado: ${r.n||'Sin nombre'}`);renderBoard();view('vBoard');return}
 if(b.id==='sendProg'){if(!DB.name){toast('Primero poné tu nombre en tu muñequito');AV=null;renderAva();view('vAva');return}shareText(`Progreso de ${DB.name} en Rhythm Legends: ${repLink()}`);return}
 if(b.id==='exBack'){stopPlay();home();return}
 if(b.id==='exPlay'){if(b.dataset.on){stopPlay();delete b.dataset.on;updSub();return}
  plays++;b.dataset.on=1;b.innerHTML=ICON.stop;playEx(EX,O,()=>{delete b.dataset.on;updSub()});updSub();b.innerHTML=ICON.stop;b.disabled=false;return}
 if(d.o||d.f)OPEN=true;
 if(d.o){O[d.o]=isNaN(+d.v)?d.v:+d.v;DB.opt[O.k]={...O};save();newEx();return}
 if(d.f){const i=O.figs.indexOf(d.f);if(i<0)O.figs.push(d.f);else O.figs.splice(i,1);DB.opt[O.k]={...O};save();newEx();return}
 if(b.classList.contains('cell')&&!checked){const bi=+d.b,ci=+d.c;ANS[bi].s[ci]=(ANS[bi].s[ci]+1)%3;renderGrid();renderActs();const nb=document.querySelector(`.cell[data-b="${bi}"][data-c="${ci}"]`);nb&&nb.focus({preventScroll:true});return}
 if(d.t!==undefined&&!checked){const bi=+d.t,b3=ANS[bi].sub===3;ANS[bi]={sub:b3?4:3,s:b3?[0,0,0,0]:[0,0,0]};renderGrid();renderActs();return}
 if(d.k!==undefined&&!checked){const k=+d.k;ac();tone(AC.currentTime+.01,freq(k),.5);const i=ANS.findIndex(v=>v===undefined);if(i>=0){ANS[i]=k;renderMel();renderActs()}return}
 if(d.pk!==undefined&&!checked){const k=+d.pk;ac();if(!PIANO.lo&&!PIANO.fail)pianoLoad();pianoNote(k,AC.currentTime+.01,.7);const i=ANS.findIndex(v=>v===undefined);if(i<0)return;const need=kNeed(i);
  if(need===1){ANS[i]=[k];KCUR=[]}else{const j=KCUR.indexOf(k);if(j>=0)KCUR.splice(j,1);else{KCUR.push(k);if(KCUR.length>need)KCUR.shift()}}const sl=$('#pno')?$('#pno').scrollLeft:0;renderKeys();renderActs();if($('#pno'))$('#pno').scrollLeft=sl;return}
 if(b.id==='kOk'){const i=ANS.findIndex(v=>v===undefined);if(i>=0&&KCUR.length===kNeed(i)){ANS[i]=KCUR.slice().sort((a,b)=>a-b);KCUR=[]}const sl=$('#pno')?$('#pno').scrollLeft:0;renderKeys();renderActs();if($('#pno'))$('#pno').scrollLeft=sl;return}
 if(b.id==='kUndo'){if(KCUR.length)KCUR.pop();else for(let i=ANS.length-1;i>0;i--)if(ANS[i]!==undefined&&ANS[i]!==null){ANS[i]=undefined;break}const sl=$('#pno')?$('#pno').scrollLeft:0;renderKeys();renderActs();if($('#pno'))$('#pno').scrollLeft=sl;return}
 if(b.id==='mUndo'){for(let i=ANS.length-1;i>0;i--)if(ANS[i]!==undefined&&ANS[i]!==null){ANS[i]=undefined;break}renderMel();renderActs();return}
 if(b.id==='aCheck'){check();return}
 if(b.id==='aClear'){if(O.k==='r')ANS=EX.beats.map(()=>({sub:4,s:[0,0,0,0]}));else if(O.k==='k'){ANS=EX.ev.map((e,i)=>e.r?null:(i===0?e.ks.slice():undefined));KCUR=[]}else ANS=EX.ev.map((e,i)=>e.r?null:(i===0?e.k:undefined));renderEx();return}
 if(b.id==='aSkip'){if(SET){SCORES[IDX]=0;if(IDX+1>=SET.n){finishSet();return}IDX++}newEx();return}
 if(b.id==='aNext'){if(SET){if(IDX+1>=SET.n){finishSet();return}IDX++}newEx();return}
 if(b.id==='dSend'){DB.name=$('#dName').value.trim();save();const avg=DB.sets[SET.id].avg;shareText(`${DB.name||'Alumno'} terminó “${SET.name}”: ${avg}% (${SET.n} ejercicios de dictado ${SET.k==='r'?'rítmico':'melódico'}). Detalle: ${SCORES.map((s,i)=>(i+1)+') '+(s||0)+'%').join(' · ')}\nMi progreso: ${repLink()}`);return}
 if(b.id==='dAgain'){start(SET,SET);return}
 if(d.pt){PT=d.pt;renderProfe();return}
 if(d.pf){const i=PF.indexOf(d.pf);if(i<0)PF.push(d.pf);else PF.splice(i,1);b.setAttribute('aria-pressed',i<0);return}
 if(b.id==='pMake'){makeLink();return}
 if(b.id==='pCopy'){navigator.clipboard.writeText($('#pOut').dataset.url).then(()=>toast('Link copiado'),()=>toast('No se pudo copiar'));return}
 if(b.id==='pShare'){const u=$('#pOut').dataset.url;if(navigator.share)navigator.share({title:'Rhythm Legends',text:'Te armé esta práctica de dictado:',url:u}).catch(()=>{});else navigator.clipboard.writeText(u).then(()=>toast('Link copiado'));return}
 if(b.id==='pTry'){location.hash=$('#pOut').dataset.url.split('#')[1];const L=readLink();start(L,L);return}
});
addEventListener('hashchange',()=>{if(!$('#vEx').hidden||!$('#vBoard').hidden||/access_token/.test(location.hash))return;home()});
let rz;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{if(!$('#vEx').hidden){O.k==='b'?drawDrum($('#dscore'),checked?EX.tgt:ANS):O.k==='r'?drawGridScore(checked):O.k==='k'?(()=>{const sl=$('#pno')?$('#pno').scrollLeft:0;renderKeys(checked);if($('#pno'))$('#pno').scrollLeft=sl})():renderMel(checked)}},200)});

/* dibujitos de las tarjetas de inicio */
{let r='',x=0;const K='#2b1a0a';[1,0,1,1, 1,0,0,1, 2,0,1,0, 1,1,1,1].forEach((v,i)=>{if(i&&i%4===0)x+=4;
 r+=`<rect x="${x}" y="0" width="7" height="14" fill="#e6cf98"/><rect x="${x}" y="13" width="7" height="1" fill="#c9ad72"/>`;
 if(v===1)r+=`<rect x="${x+2}" y="5" width="3" height="4" fill="${K}"/><rect x="${x+1}" y="6" width="5" height="2" fill="${K}"/>`;
 if(v===2)r+=`<rect x="${x+3}" y="3" width="1" height="8" fill="#a8231a"/>`;x+=8});
 $('#artR').setAttribute('viewBox',`0 0 ${x-1} 14`);$('#artR').setAttribute('shape-rendering','crispEdges');$('#artR').innerHTML=r}
$('#artM').innerHTML=[0,1,2,3,4].map(i=>`<line x1="0" x2="300" y1="${12+i*11}" y2="${12+i*11}" stroke="#8a7350" stroke-width="1.5"/>`).join('')+[56,45,39,45,34,28,39,56].map((y,i)=>`<ellipse cx="${30+i*34}" cy="${y}" rx="7.5" ry="5.6" transform="rotate(-20 ${30+i*34} ${y})" fill="#2b1a0a"/><line x1="${37+i*34}" x2="${37+i*34}" y1="${y-2}" y2="${y-30}" stroke="#2b1a0a" stroke-width="2"/>`).join('');

if('serviceWorker' in navigator&&location.protocol==='https:'){const habia=!!navigator.serviceWorker.controller;let rl=false;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(habia&&!rl){rl=true;location.reload()}});addEventListener('load',()=>navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>r.update()).catch(()=>{}))}
if(/[?&]test\b/.test(location.search))window.__A={ava,HAIR_G,ROPA_G,PANT_G,ACC_G,EYES,OBJ,PJ};
if(/[?&]test\b/.test(location.search))window.__T={perfect(){ANS=O.k==='b'?JSON.parse(JSON.stringify(EX.tgt)):O.k==='r'?JSON.parse(JSON.stringify(EX.beats)):EX.ev.map(e=>e.r?null:e.k);check()},partial(){if(O.k==='b'){ANS=drumEmpty();ANS.H=[...EX.tgt.H]}else if(O.k!=='r')ANS=EX.ev.map((e,i)=>e.r?null:(i<2?e.k:undefined));check()}};
document.addEventListener('pointerdown',()=>{if(MUS.unlocked)return;MUS.unlocked=true;const w=MUS.want;MUS.src='__';music(w)},{capture:true});
const mb=$('#musBtn');if(mb){mb.setAttribute('aria-pressed',MUS.on);mb.setAttribute('aria-label',MUS.on?'Apagar la música':'Prender la música')}
home();
})();
