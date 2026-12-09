// @ts-nocheck
// Игровой движок «Инцидент на Юпитере 2011» (порт оригинала jupiter + правки)
import * as THREE from 'three';
import { buildKeyModel } from './models.js';
import { getCtx, isMuted } from '../lib/sound';

export function createGame(root, cb) {
'use strict';
const $=id=>root.querySelector('#'+id);
const listeners=[];
const on=(t,ev,fn,o)=>{t.addEventListener(ev,fn,o);listeners.push([t,ev,fn,o]);};
let destroyed=false,running=false,rafId=0,touchMode=false;
const rnd=(a,b)=>a+Math.random()*(b-a);
const rint=(a,b)=>Math.floor(rnd(a,b+1));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const D2R=Math.PI/180;
const NIGHT_LEN=225; // секунд на ночь

/* =============================== AUDIO =============================== */
const A={ctx:null};
function makeNoise(sec,brown){
  const c=A.ctx,n=c.sampleRate*sec,b=c.createBuffer(1,n,c.sampleRate),d=b.getChannelData(0);let l=0;
  for(let i=0;i<n;i++){const w=Math.random()*2-1;if(brown){l=(l+0.02*w)/1.02;d[i]=l*3.5;}else d[i]=w;}
  return b;
}
function distCurve(k){const n=2048,c=new Float32Array(n);for(let i=0;i<n;i++){const x=i*2/n-1;c[i]=(3+k)*x*20*D2R/(Math.PI+k*Math.abs(x));}return c;}
function initAudio(){
  if(A.ctx){if(A.ctx.state==='suspended')A.ctx.resume();return;}
  let c;
  try{c=A.ctx=getCtx();}catch(e){return;}
  A.master=c.createGain();A.master.gain.value=isMuted()?0:0.85;
  const comp=c.createDynamicsCompressor();A.master.connect(comp);comp.connect(c.destination);
  A.noise=makeNoise(2,false);A.brown=makeNoise(4,true);
  // эхо-шина
  A.fx=c.createGain();const dl=c.createDelay(1);dl.delayTime.value=0.23;const fb=c.createGain();fb.gain.value=0.38;
  const lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.value=2400;
  A.fx.connect(dl);dl.connect(lp);lp.connect(fb);fb.connect(dl);lp.connect(A.master);
  // гул станции
  const dg=c.createGain();dg.gain.value=0;dg.connect(A.master);dg.gain.linearRampToValueAtTime(0.5,c.currentTime+3);
  [[38,'sawtooth'],[38.8,'sawtooth'],[57.2,'triangle'],[19,'sine']].forEach(a=>{
    const o=c.createOscillator();o.type=a[1];o.frequency.value=a[0];
    const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=150;o.connect(f);f.connect(dg);o.start();
  });
  const lfo=c.createOscillator();lfo.frequency.value=0.13;const lg=c.createGain();lg.gain.value=0.15;lfo.connect(lg);lg.connect(dg.gain);lfo.start();
  const air=c.createBufferSource();air.buffer=A.brown;air.loop=true;const af=c.createBiquadFilter();af.type='lowpass';af.frequency.value=420;
  const ag=c.createGain();ag.gain.value=0.35;air.connect(af);af.connect(ag);ag.connect(A.master);air.start();
  A.drone=dg;
  // гул прожектора
  A.hum=c.createGain();A.hum.gain.value=0;A.hum.connect(A.master);
  [100,150.5].forEach(f=>{const o=c.createOscillator();o.type='square';o.frequency.value=f;const fl=c.createBiquadFilter();fl.type='lowpass';fl.frequency.value=380;o.connect(fl);fl.connect(A.hum);o.start();});
  // шум планшета
  A.camN=c.createGain();A.camN.gain.value=0;const cn=c.createBufferSource();cn.buffer=A.noise;cn.loop=true;
  const cf=c.createBiquadFilter();cf.type='highpass';cf.frequency.value=2500;cn.connect(cf);cf.connect(A.camN);A.camN.connect(A.master);cn.start();
  // рокот Мастера
  A.rumble=c.createGain();A.rumble.gain.value=0;A.rumble.connect(A.master);
  [27,40.5].forEach(f=>{const o=c.createOscillator();o.type='sine';o.frequency.value=f;o.connect(A.rumble);o.start();});
}
function sg(g,v,t){if(g&&A.ctx)g.gain.setTargetAtTime(v,A.ctx.currentTime,t||0.06);}
function outNode(pan){
  const c=A.ctx;if(!pan||!c.createStereoPanner)return A.master;
  const p=c.createStereoPanner();p.pan.value=clamp(pan,-1,1);p.connect(A.master);return p;
}
function envG(g,t,a,d,v){g.gain.cancelScheduledValues(t);g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(v,0.0002),t+a);g.gain.exponentialRampToValueAtTime(0.0001,t+a+d);}
function nb(t,dur,vol,type,f,q,dest,f2){
  const c=A.ctx,s=c.createBufferSource();s.buffer=A.noise;s.loop=true;
  const fl=c.createBiquadFilter();fl.type=type;fl.frequency.setValueAtTime(f,t);if(f2)fl.frequency.exponentialRampToValueAtTime(f2,t+dur);fl.Q.value=q;
  const g=c.createGain();envG(g,t,Math.min(0.01,dur/3),dur,vol);
  s.connect(fl);fl.connect(g);g.connect(dest||A.master);s.start(t);s.stop(t+dur+0.1);
}
function tn(t,f,type,dur,vol,dest,f2){
  const c=A.ctx,o=c.createOscillator();o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+dur);
  const g=c.createGain();envG(g,t,Math.min(0.01,dur/3),dur,vol);o.connect(g);g.connect(dest||A.master);o.start(t);o.stop(t+dur+0.1);
}
function sfxDoor(){
  if(!A.ctx)return;const t=A.ctx.currentTime;
  tn(t,90,'sine',0.5,0.9,null,28);nb(t,0.35,0.55,'bandpass',900,2.5);nb(t+0.05,0.7,0.18,'highpass',3200,0.5);
  [310,523,877,1260,1710].forEach((f,i)=>tn(t+0.02,f*(1+Math.random()*0.02),'sine',0.9,0.10/(i*0.5+1)));
}
function sfxClick(){if(!A.ctx)return;const t=A.ctx.currentTime;tn(t,1100,'square',0.04,0.12);nb(t,0.03,0.2,'highpass',3000,1);}
function sfxStatic(dur,vol){if(!A.ctx)return;nb(A.ctx.currentTime,dur||0.3,vol||0.45,'bandpass',1800,0.35);}
function sfxThump(pan,vol){if(!A.ctx)return;const t=A.ctx.currentTime,d=outNode(pan);tn(t,130,'sine',0.35,vol||0.6,d,38);nb(t,0.1,(vol||0.6)*0.5,'lowpass',500,1,d);}
function sfxBang(pan){if(!A.ctx)return;const t=A.ctx.currentTime,d=outNode(pan);tn(t,180,'sine',0.5,0.9,d,45);nb(t,0.25,0.6,'bandpass',700,2,d);[420,690].forEach(f=>tn(t,f,'sine',0.6,0.15,d));}
function sfxStep(pan,near){if(!A.ctx)return;const t=A.ctx.currentTime,d=outNode(pan),v=0.12+near*0.12;tn(t,95,'sine',0.25,v,d,45);nb(t,0.12,v*0.8,'bandpass',420+near*200,1.2,d);nb(t+0.45,0.12,v*0.6,'bandpass',380,1.2,d);}
function sfxScrape(dur,pan){
  if(!A.ctx)return;const c=A.ctx,t=c.currentTime,d=outNode(pan);
  const s=c.createBufferSource();s.buffer=A.noise;s.loop=true;const f=c.createBiquadFilter();f.type='bandpass';f.Q.value=14;
  f.frequency.setValueAtTime(1200,t);f.frequency.linearRampToValueAtTime(3400,t+dur*0.5);f.frequency.linearRampToValueAtTime(1500,t+dur);
  const g=c.createGain();g.gain.value=0.16;const lfo=c.createOscillator();lfo.type='sawtooth';lfo.frequency.value=14;const lg=c.createGain();lg.gain.value=0.14;lfo.connect(lg);lg.connect(g.gain);
  const ge=c.createGain();ge.gain.setValueAtTime(0.0001,t);ge.gain.linearRampToValueAtTime(1,t+0.3);ge.gain.setValueAtTime(1,t+dur-0.3);ge.gain.linearRampToValueAtTime(0.0001,t+dur);
  s.connect(f);f.connect(g);g.connect(ge);ge.connect(d);s.start(t);s.stop(t+dur+0.1);lfo.start(t);lfo.stop(t+dur+0.1);
}
function sfxCreak(){if(!A.ctx)return;const t=A.ctx.currentTime,d=outNode(rnd(-0.8,0.8));tn(t,rnd(60,110),'sawtooth',rnd(0.6,1.2),0.05,d,rnd(40,160));nb(t,0.6,0.04,'bandpass',rnd(300,900),8,d);}
function sfxStinger(){if(!A.ctx)return;const t=A.ctx.currentTime;tn(t,880,'sawtooth',0.7,0.22,null,1900);tn(t,932,'sawtooth',0.7,0.2,null,2100);nb(t,0.4,0.5,'highpass',2500,0.6);tn(t,60,'sine',0.6,0.6,null,30);}
function sfxLure(){if(!A.ctx)return;const t=A.ctx.currentTime;for(let i=0;i<3;i++)tn(t+i*0.16,1250,'sine',0.1,0.18,A.fx);nb(t,0.5,0.15,'bandpass',2500,2,A.fx);}
function sfxFlash(){if(!A.ctx)return;const t=A.ctx.currentTime;nb(t,0.22,0.5,'highpass',3500,0.7);tn(t,2400,'sine',0.25,0.1,null,600);}
function sfxPowerDown(){if(!A.ctx)return;const t=A.ctx.currentTime;tn(t,260,'sawtooth',1.8,0.4,null,22);nb(t,1.2,0.3,'lowpass',700,0.7,null,60);sg(A.hum,0,0.05);sg(A.camN,0,0.05);}
function vowel(t0,dur,vol,f1,f2,dest,send){
  const c=A.ctx,s=c.createBufferSource();s.buffer=A.noise;s.loop=true;const g=c.createGain();envG(g,t0,0.05,dur,vol);
  [[f1,5],[f2,9]].forEach(a=>{const b=c.createBiquadFilter();b.type='bandpass';b.frequency.value=a[0];b.Q.value=a[1];s.connect(b);b.connect(g);});
  g.connect(dest);if(send){const sd=c.createGain();sd.gain.value=send;g.connect(sd);sd.connect(A.fx);}
  s.start(t0);s.stop(t0+dur+0.2);
}
function whisperKeys(pan,vol,deep){
  if(!A.ctx)return;const t=A.ctx.currentTime,d=outNode(pan),k=deep?0.6:1,v=(vol||0.6);
  for(let i=0;i<2;i++){
    const t0=t+i*0.8+rnd(0,0.06);
    nb(t0,0.05,v*0.9,'highpass',2400*k,0.7,d);
    vowel(t0+0.04,0.3,v*2.4,300*k,2450*k,d,0.35);
    nb(t0+0.34,0.42,v*0.8,'highpass',5200*k,0.5,d);
  }
}
function sfxScream(){
  if(!A.ctx)return;const c=A.ctx,t=c.currentTime;
  const ws=c.createWaveShaper();ws.curve=distCurve(90);const sg2=c.createGain();sg2.gain.value=0.9;ws.connect(sg2);sg2.connect(A.master);
  [520,783,1046,1400].forEach((f,i)=>{
    const o=c.createOscillator();o.type='sawtooth';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*2.3,t+0.22);
    o.frequency.linearRampToValueAtTime(f*1.4,t+1.5);const lf=c.createOscillator();lf.frequency.value=30+i*7;const lg=c.createGain();lg.gain.value=f*0.06;lf.connect(lg);lg.connect(o.frequency);
    const g=c.createGain();g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(0.35,t+0.03);g.gain.exponentialRampToValueAtTime(0.0001,t+1.8);
    o.connect(g);g.connect(ws);o.start(t);o.stop(t+1.9);lf.start(t);lf.stop(t+1.9);
  });
  nb(t,1.6,0.9,'bandpass',2200,0.3);tn(t,70,'sine',1.4,1.0,null,22);
}
function sfxWin(){if(!A.ctx)return;const t=A.ctx.currentTime;[659,880,1175,1568,1319].forEach((f,i)=>{tn(t+i*0.45,f,'sine',2.2,0.18,A.fx);tn(t+i*0.45,f*2.01,'sine',1.4,0.05,A.fx);});}
function sfxLoseStatic(){if(!A.ctx)return;nb(A.ctx.currentTime,2.8,0.5,'bandpass',1500,0.3);tn(A.ctx.currentTime,1000,'sine',2.5,0.12);}
const MEL=[0,0,7,0,5,3,0,-2,0,0,7,0,5,3,2,-5,0,3,7,12,10,7,3,0];
function startJingle(){
  if(!A.ctx||A.jOn)return;A.jOn=true;let i=0,delay=320;
  const step=()=>{
    if(!A.jOn)return;const c=A.ctx,t=c.currentTime,n=MEL[i%MEL.length],f=220*Math.pow(2,n/12)*(1+(Math.random()-0.5)*0.03*(i/10));
    const ws=c.createWaveShaper();ws.curve=distCurve(8+i);const lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.value=1800;ws.connect(lp);lp.connect(A.master);
    [0,14].forEach(dt=>{const o=c.createOscillator();o.type='square';o.frequency.setValueAtTime(f,t);o.detune.value=dt;if(Math.random()<0.2)o.frequency.exponentialRampToValueAtTime(f*0.5,t+0.28);
      const g=c.createGain();envG(g,t,0.01,0.3,0.1);o.connect(g);g.connect(ws);o.start(t);o.stop(t+0.4);});
    i++;delay+=7;A.jT=setTimeout(step,delay);
  };step();
}
function stopJingle(){A.jOn=false;clearTimeout(A.jT);}
function stopAllSound(){stopJingle();sg(A.hum,0,0.02);sg(A.camN,0,0.02);sg(A.rumble,0,0.1);try{speechSynthesis.cancel();}catch(e){}}

/* голосовая имитация */
const LINES=[
  {who:'SPEED',text:'Bro, open the airlock... keys... o algo...',lang:'en-US'},
  {who:'CASE',text:'Chat... are you seeing this? Keys... keys...',lang:'en-US'},
  {who:'KAI',text:'Hello? Is anyone there? I can see the keys...',lang:'en-US'},
  {who:'SPEED',text:'Yo yo yo, it is me. Open up. Keys...',lang:'en-US'},
  {who:'ЭКИПАЖ',text:'Открой шлюз, это я... ключи... или что-то...',lang:'ru-RU'},
  {who:'ЭКИПАЖ',text:'Европа, ответь... кей... кей...',lang:'ru-RU'},
  {who:'???',text:'Keys... keys... o algo...',lang:'en-US'}
];
let subTimer=0;
function showSub(txt){const s=$('sub');s.textContent=txt;s.classList.add('on');clearTimeout(subTimer);subTimer=setTimeout(()=>s.classList.remove('on'),3800);}
function mimic(line,pitchLow){
  line=line||LINES[rint(0,LINES.length-1)];
  showSub('['+line.who+'] «'+line.text+'»');
  if(!('speechSynthesis' in window))return;
  try{
    speechSynthesis.cancel();
    const u=new SpeechSynthesisUtterance(line.text);u.lang=line.lang;u.pitch=pitchLow?0.05:rnd(0.1,0.5);u.rate=rnd(0.65,0.9);u.volume=0.55;
    const vs=speechSynthesis.getVoices();const pre=line.lang.slice(0,2);const v=vs.find(x=>x.lang&&x.lang.indexOf(pre)===0);if(v)u.voice=v;
    speechSynthesis.speak(u);
  }catch(e){}
}

/* =============================== THREE: БАЗА =============================== */
const canvas=$('c');
const renderer=new THREE.WebGLRenderer({canvas:canvas,antialias:true,powerPreference:'high-performance'});
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
renderer.setClearColor(0x000000);
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(75,1,0.05,400);
camera.position.set(0,1.2,0);camera.rotation.order='YXZ';scene.add(camera);
const camCam=new THREE.PerspectiveCamera(62,1,0.05,90);camCam.layers.enable(1);
function onResize(){
  const w=window.innerWidth,h=window.innerHeight;renderer.setSize(w,h,false);
  camera.aspect=w/h;camCam.aspect=w/h;camera.fov=w/h<1.5?Math.min(100,75+(1.5-w/h)*34):75;camera.updateProjectionMatrix();camCam.updateProjectionMatrix();
}
on(window,'resize',onResize);

// освещение
const ambMain=new THREE.AmbientLight(0x6a7a99,0.62);scene.add(ambMain);
const ambCam=new THREE.AmbientLight(0xffffff,0.6);ambCam.layers.set(1);scene.add(ambCam);
const camLamp=new THREE.PointLight(0xffffff,0.9,32);camLamp.layers.set(1);scene.add(camLamp);
const roomL1=new THREE.PointLight(0x9fc0ff,1.0,14);roomL1.position.set(-1.2,3.0,-0.8);scene.add(roomL1);
const roomL2=new THREE.PointLight(0xff6a40,0.45,12);roomL2.position.set(1.4,2.6,-3.2);scene.add(roomL2);
const jumpLight=new THREE.PointLight(0xffffff,0,8);jumpLight.position.set(0,0.3,-0.2);camera.add(jumpLight);

/* текстуры */
function tex(w,h,fn,rep){
  const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c);if(rep){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep[0],rep[1]);}
  t.anisotropy=4;return t;
}
const wallTex=tex(256,256,(x,w,h)=>{
  x.fillStyle='#566170';x.fillRect(0,0,w,h);
  for(let i=0;i<1800;i++){x.fillStyle='rgba(0,0,0,'+Math.random()*0.08+')';x.fillRect(Math.random()*w,Math.random()*h,2,2);}
  x.strokeStyle='#2b323c';x.lineWidth=6;x.strokeRect(3,3,w-6,h-6);
  x.strokeStyle='rgba(255,255,255,.1)';x.lineWidth=2;x.strokeRect(10,10,w-20,h-20);
  x.fillStyle='#262b33';[[20,20],[236,20],[20,236],[236,236]].forEach(p=>{x.beginPath();x.arc(p[0],p[1],5,0,7);x.fill();});
},[1,1]);
const floorTex=tex(256,256,(x,w,h)=>{
  x.fillStyle='#3a4048';x.fillRect(0,0,w,h);x.strokeStyle='#22262c';x.lineWidth=4;x.strokeRect(2,2,w-4,h-4);
  x.strokeStyle='rgba(255,255,255,.07)';for(let i=16;i<w;i+=16){x.beginPath();x.moveTo(i,6);x.lineTo(i,h-6);x.stroke();}
  for(let i=0;i<1500;i++){x.fillStyle='rgba(0,0,0,'+Math.random()*0.12+')';x.fillRect(Math.random()*w,Math.random()*h,2,2);}
},[5,5]);
function doorTexMake(label){
  return tex(256,512,(x,w,h)=>{
    x.fillStyle='#5d6874';x.fillRect(0,0,w,h);
    for(let i=0;i<2500;i++){x.fillStyle='rgba(0,0,0,'+Math.random()*0.1+')';x.fillRect(Math.random()*w,Math.random()*h,2,2);}
    function hz(y0){x.save();x.beginPath();x.rect(0,y0,w,60);x.clip();x.fillStyle='#e8b800';x.fillRect(0,y0,w,60);x.fillStyle='#111';for(let i=-80;i<w+80;i+=40){x.beginPath();x.moveTo(i,y0);x.lineTo(i+20,y0);x.lineTo(i+60,y0+60);x.lineTo(i+40,y0+60);x.fill();}x.restore();}
    hz(10);hz(h-70);
    x.strokeStyle='#2a3038';x.lineWidth=8;x.strokeRect(14,90,w-28,h-180);
    x.beginPath();x.arc(w/2,h/2,52,0,7);x.stroke();x.beginPath();x.moveTo(w/2-52,h/2);x.lineTo(w/2+52,h/2);x.moveTo(w/2,h/2-52);x.lineTo(w/2,h/2+52);x.stroke();
    x.fillStyle='#e8e8e8';x.font='bold 30px Courier New';x.textAlign='center';x.fillText(label,w/2,130);
    x.fillStyle='#c33';x.font='bold 20px Courier New';x.fillText('ГЕРМОДВЕРЬ',w/2,h-110);
  });
}
function signTex(txt,col,w,h){
  return tex(w||256,h||64,(x,W,H)=>{x.fillStyle='#0b0f12';x.fillRect(0,0,W,H);x.strokeStyle=col;x.lineWidth=3;x.strokeRect(3,3,W-6,H-6);x.fillStyle=col;x.font='bold '+Math.floor(H*0.5)+'px Courier New';x.textAlign='center';x.textBaseline='middle';x.fillText(txt,W/2,H/2+2);});
}
const telTex=tex(256,160,(x,w,h)=>{
  x.fillStyle='#021a12';x.fillRect(0,0,w,h);x.fillStyle='#4f8';x.font='13px Courier New';
  const L=['EUROPA-4 // LIFE SUP: OK','ORBIT: JUPITER 421.6k KM','CREW: 0 / 6 ?!','COMMS: NO CARRIER','REACTOR: 100%','KEYS........DETECTED','> o algo...','> _'];
  L.forEach((s,i)=>x.fillText(s,8,22+i*17));x.strokeStyle='#4f8';x.strokeRect(2,2,w-4,h-4);
});
const glowTex=tex(64,64,(x,w,h)=>{const g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(0.25,'rgba(255,255,255,.55)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);});

/* материалы */
const matWall=new THREE.MeshLambertMaterial({map:wallTex,color:0xc4cedb});
const matDark=new THREE.MeshLambertMaterial({color:0x1d2229});
const matMetal=new THREE.MeshLambertMaterial({color:0x6b7480});
const matCorr=new THREE.MeshLambertMaterial({color:0x4a5563,side:THREE.BackSide});
const matRib=new THREE.MeshLambertMaterial({color:0x252b34});

function addMesh(parent,geo,mat,x,y,z){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m;}
function makeWall(w,h,holes,mat){
  const s=new THREE.Shape();s.moveTo(-w/2,0);s.lineTo(w/2,0);s.lineTo(w/2,h);s.lineTo(-w/2,h);s.lineTo(-w/2,0);
  (holes||[]).forEach(r=>{const p=new THREE.Path();p.moveTo(r[0],r[1]);p.lineTo(r[2],r[1]);p.lineTo(r[2],r[3]);p.lineTo(r[0],r[3]);p.lineTo(r[0],r[1]);s.holes.push(p);});
  const g=new THREE.ExtrudeGeometry(s,{depth:0.3,bevelEnabled:false});g.translate(0,0,-0.3);
  return new THREE.Mesh(g,mat||matWall);
}
const R=5,WALL_W=2*R*Math.tan(Math.PI/8),WALL_H=3.4;
function wallGroup(a){const g=new THREE.Group();g.position.set(Math.sin(a*D2R)*R,0,-Math.cos(a*D2R)*R);g.rotation.y=-a*D2R;scene.add(g);return g;}

/* ===== комната ===== */
const floor=new THREE.Mesh(new THREE.CylinderGeometry(5.42,5.42,0.2,8),new THREE.MeshLambertMaterial({map:floorTex,color:0xaab4c0}));floor.rotation.y=Math.PI/8;floor.position.y=-0.1;scene.add(floor);
const ceil=new THREE.Mesh(new THREE.CylinderGeometry(5.42,5.42,0.2,8),new THREE.MeshLambertMaterial({color:0x39414c}));ceil.rotation.y=Math.PI/8;ceil.position.y=WALL_H+0.1;scene.add(ceil);
// потолочные лампы и трубы
[[-1.2,-0.8],[1.4,-3.2],[-3,-3],[3,-0.5]].forEach(p=>addMesh(scene,new THREE.BoxGeometry(0.9,0.05,0.25),new THREE.MeshBasicMaterial({color:0xcfe0ff}),p[0],WALL_H-0.03,p[1]));
[-2.2,2.2].forEach(x=>{const m=addMesh(scene,new THREE.CylinderGeometry(0.12,0.12,10,8),matMetal,x,WALL_H-0.2,0);m.rotation.x=Math.PI/2;});

const doorLamps=[];
const clickables=[];
const wallC=wallGroup(0);
// центральная стена: обзорное окно + вентиляционная решётка
wallC.add(makeWall(WALL_W,WALL_H,[[-1.5,0.85,1.5,2.2],[-0.5,2.45,0.5,3.05]]));
// рама окна
[[0,2.24,3.2,0.08],[0,0.82,3.2,0.08]].forEach(p=>addMesh(wallC,new THREE.BoxGeometry(p[2],p[3],0.12),new THREE.MeshBasicMaterial({color:0x2a6a8a}),p[0],p[1],0.0));
const glass=addMesh(wallC,new THREE.PlaneGeometry(3,1.35),new THREE.MeshBasicMaterial({color:0x88aacc,transparent:true,opacity:0.07,depthWrite:false}),0,1.525,-0.1);
// вентиляция
const ventRecess=addMesh(wallC,new THREE.BoxGeometry(1.0,0.6,1.8),new THREE.MeshLambertMaterial({color:0x252a30,side:THREE.BackSide}),0,2.75,-1.2);
for(let i=-2;i<=2;i++)addMesh(wallC,new THREE.BoxGeometry(0.035,0.6,0.04),matMetal,i*0.2,2.75,-0.06);
addMesh(wallC,new THREE.BoxGeometry(1.14,0.07,0.1),matMetal,0,3.09,0.0);
addMesh(wallC,new THREE.BoxGeometry(1.14,0.07,0.1),matMetal,0,2.41,0.0);
const hatchGeo=new THREE.BoxGeometry(1.06,0.66,0.05);hatchGeo.translate(0,-0.33,0);
const hatchMesh=new THREE.Mesh(hatchGeo,new THREE.MeshLambertMaterial({color:0x808a96,map:wallTex}));hatchMesh.position.set(0,3.08,0.03);hatchMesh.scale.y=0.001;wallC.add(hatchMesh);
const ventLight=new THREE.PointLight(0xffffff,0,9);ventLight.position.set(0,2.75,-0.7);wallC.add(ventLight);
addMesh(wallC,new THREE.PlaneGeometry(0.9,0.2),new THREE.MeshBasicMaterial({map:signTex('ВЕНТ-ШАХТА','#e8b800',256,56)}),0,3.25,0.01);
// панель вентиляции
addMesh(wallC,new THREE.BoxGeometry(1.5,0.5,0.08),matDark,0,0.46,0.04);
function makeButton(parent,x,y,z,color,act,label,extra){
  const m=new THREE.Mesh(new THREE.CylinderGeometry(0.1,0.1,0.07,20),new THREE.MeshLambertMaterial({color:color,emissive:0x000000}));
  m.rotation.x=Math.PI/2;m.position.set(x,y,z);parent.add(m);
  const hit=new THREE.Mesh(new THREE.CylinderGeometry(0.19,0.19,0.1,10),new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));
  hit.rotation.x=Math.PI/2;hit.position.set(x,y,z+0.02);parent.add(hit);
  hit.userData=Object.assign({act:act,label:label,btn:m,color:color},extra||{});clickables.push(hit);
  return m;
}
function labelPlane(parent,txt,x,y,z,w){addMesh(parent,new THREE.PlaneGeometry(w||0.36,0.1),new THREE.MeshBasicMaterial({map:signTex(txt,'#cfe',256,70),transparent:true}),x,y,z);}
const bHatch=makeButton(wallC,-0.4,0.52,0.1,0xe8b800,'hatch','ЗАСЛОНКА ВЕНТИЛЯЦИИ [X]');labelPlane(wallC,'ЗАСЛОНКА',-0.4,0.34,0.085);
const bFlash=makeButton(wallC,0.4,0.52,0.1,0x2aa8ff,'flash','ВСПЫШКА В ШАХТУ [F]');labelPlane(wallC,'ВСПЫШКА',0.4,0.34,0.085);
// стены по бокам и сзади
[-90,90,-135,135,180].forEach(a=>{
  const g=wallGroup(a);g.add(makeWall(WALL_W,WALL_H));
  if(Math.abs(a)===90){
    addMesh(g,new THREE.PlaneGeometry(1.8,1.1),new THREE.MeshBasicMaterial({map:telTex}),0,1.6,0.01);
    addMesh(g,new THREE.PlaneGeometry(1.2,0.3),new THREE.MeshBasicMaterial({map:signTex(a<0?'ЕВРОПА-4':'EUROPA-4','#cfe',256,64)}),0,2.6,0.01);
  }
});

/* ===== шлюзы и коридоры ===== */
function buildAirlock(angle,s,name){
  const g=wallGroup(angle);
  const X=(a,b)=>s>0?[a,b]:[-b,-a];
  const dx=X(-1.6,-0.4),wx=X(-0.15,1.05);
  g.add(makeWall(WALL_W,WALL_H,[[dx[0],0,dx[1],2.2],[wx[0],1.0,wx[1],2.0]]));
  const doorX=-1.0*s,winX=0.45*s,bx=1.7*s;
  const slab=new THREE.Mesh(new THREE.BoxGeometry(1.2,2.25,0.12),new THREE.MeshLambertMaterial({map:doorTexMake(name),color:0xdddddd}));
  slab.position.set(doorX,3.43,-0.15);g.add(slab);
  addMesh(g,new THREE.PlaneGeometry(1.2,1.0),new THREE.MeshBasicMaterial({color:0x99bbdd,transparent:true,opacity:0.06,depthWrite:false}),winX,1.5,-0.1);
  addMesh(g,new THREE.PlaneGeometry(1.1,0.28),new THREE.MeshBasicMaterial({map:signTex('ШЛЮЗ '+name,'#ff5a4a',256,64)}),doorX,2.55,0.01);
  const lamp=addMesh(g,new THREE.SphereGeometry(0.07,8,6),new THREE.MeshBasicMaterial({color:0x330000}),doorX,2.35,0.05);doorLamps.push(lamp);
  // панель кнопок
  addMesh(g,new THREE.BoxGeometry(0.44,1.3,0.08),matDark,bx,1.3,0.04);
  const side=s>0?'L':'R';
  const bd=makeButton(g,bx,1.7,0.1,0xcc1111,'door','ГЕРМОДВЕРЬ '+(s>0?'ЛЕВАЯ [Q]':'ПРАВАЯ [E]'),{side:side});labelPlane(g,'ДВЕРЬ',bx,1.52,0.085);
  const bl=makeButton(g,bx,1.18,0.1,0xeeeeee,'light','ПРОЖЕКТОР (ДЕРЖАТЬ) '+(s>0?'[Z]':'[C]'),{side:side});labelPlane(g,'СВЕТ',bx,1.0,0.085);
  // коридор
  const L=11,W=4,H=3.2;
  const box=addMesh(g,new THREE.BoxGeometry(W,H,L),matCorr,0,H/2,-0.3-L/2);
  for(let z=-1.5;z>-11;z-=2.2){
    addMesh(g,new THREE.BoxGeometry(W,0.14,0.22),matRib,0,H-0.07,z);
    [-1,1].forEach(sx=>addMesh(g,new THREE.BoxGeometry(0.2,H,0.22),matRib,sx*(W/2-0.1),H/2,z));
    addMesh(g,new THREE.BoxGeometry(0.12,0.06,0.12),new THREE.MeshBasicMaterial({color:0xaa1111}),0,H-0.16,z);
  }
  addMesh(g,new THREE.PlaneGeometry(W,H),new THREE.MeshBasicMaterial({color:0x2a0505}),0,H/2,-L-0.28);
  addMesh(g,new THREE.PlaneGeometry(1.4,0.35),new THREE.MeshBasicMaterial({map:signTex('ВЫХОД','#a22',256,64)}),0,2.3,-L-0.27);
  const lampL=new THREE.PointLight(0xe6f0ff,0,18);lampL.position.set(0,2.9,-2.6);g.add(lampL);
  return {g:g,slab:slab,lamp:lampL,btnDoor:bd,btnLight:bl,doorLamp:lamp,s:s};
}
const AL=buildAirlock(-45,1,'А'),AR=buildAirlock(45,-1,'Б');
const corrL=AL.g,corrR=AR.g;

/* ===== консоль ===== */
const desk=new THREE.Group();scene.add(desk);
addMesh(desk,new THREE.BoxGeometry(3.2,0.7,0.9),new THREE.MeshLambertMaterial({color:0x2c333c}),0,0.35,-1.3);
const dPanel=new THREE.Group();dPanel.position.set(0,0.98,-1.62);dPanel.rotation.x=-0.5;desk.add(dPanel);
addMesh(dPanel,new THREE.BoxGeometry(3.2,0.6,0.08),matDark,0,0,0);
const screenMats=[];
[-1.0,0,1.0].forEach(x=>{const m=new THREE.MeshBasicMaterial({map:telTex,color:0xaaaaaa});screenMats.push(m);addMesh(dPanel,new THREE.PlaneGeometry(0.85,0.5),m,x,0,0.05);});
for(let i=0;i<6;i++)addMesh(desk,new THREE.BoxGeometry(0.1,0.03,0.1),new THREE.MeshBasicMaterial({color:i%2?0xff3030:0x30ff60}),-1.4+i*0.16,0.72,-1.0);

/* ===== космос за окном ===== */
const jupTex=tex(1024,512,(x,w,h)=>{
  const pal=[[214,176,132],[168,112,72],[236,214,178],[140,88,58],[224,190,150],[190,130,86],[246,232,206],[120,80,60]];
  const bandAt=y=>{const v=0.5+0.5*Math.sin(y*0.055)*0.6+0.25*Math.sin(y*0.17+1.3)+0.15*Math.sin(y*0.41+2);return clamp(v,0,0.999);};
  for(let y=0;y<h;y++){
    const v=bandAt(y)*(pal.length-1),i=Math.floor(v),f=v-i,a=pal[i],b=pal[i+1];
    x.fillStyle='rgb('+Math.round(lerp(a[0],b[0],f))+','+Math.round(lerp(a[1],b[1],f))+','+Math.round(lerp(a[2],b[2],f))+')';x.fillRect(0,y,w,1);
  }
  for(let i=0;i<900;i++){
    const px=Math.random()*w,py=Math.random()*h,rw=rnd(20,120),rh=rnd(1,4),light=Math.random()<0.5;
    x.fillStyle=light?'rgba(255,240,215,.10)':'rgba(70,40,20,.12)';
    [0,-w,w].forEach(o=>{x.beginPath();x.ellipse(px+o,py,rw,rh,0,0,7);x.fill();});
  }
  const gx=300,gy=330,g=x.createRadialGradient(gx,gy,4,gx,gy,70);g.addColorStop(0,'rgba(170,40,20,1)');g.addColorStop(0.6,'rgba(200,80,40,.95)');g.addColorStop(1,'rgba(200,100,60,0)');
  x.save();x.translate(gx,gy);x.scale(1.8,1);x.translate(-gx,-gy);x.fillStyle=g;x.beginPath();x.arc(gx,gy,70,0,7);x.fill();x.restore();
  x.strokeStyle='rgba(255,230,200,.35)';x.lineWidth=3;x.beginPath();x.ellipse(gx,gy,135,52,0,0,7);x.stroke();
});
jupTex.wrapS=THREE.RepeatWrapping;
const jupMat=new THREE.ShaderMaterial({
  uniforms:{map:{value:jupTex},off:{value:0}},
  vertexShader:'varying vec2 vUv;varying vec3 vN;void main(){vUv=uv;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:'uniform sampler2D map;uniform float off;varying vec2 vUv;varying vec3 vN;void main(){vec3 n=normalize(vN);vec3 c=texture2D(map,vec2(vUv.x+off,vUv.y)).rgb;float d=max(dot(n,normalize(vec3(0.6,0.25,0.75))),0.0);float rim=pow(1.0-max(n.z,0.0),3.0);gl_FragColor=vec4(c*(0.07+d*1.15)+vec3(0.3,0.16,0.08)*rim*0.3,1.0);}'
});
const jupiter=new THREE.Mesh(new THREE.SphereGeometry(12,48,32),jupMat);jupiter.position.set(-12,-1,-34);jupiter.rotation.y=0.35;scene.add(jupiter);
const io=new THREE.Mesh(new THREE.SphereGeometry(1.1,16,12),new THREE.MeshBasicMaterial({color:0xd8c58a}));scene.add(io);
{
  const n=1600,p=new Float32Array(n*3);
  for(let i=0;i<n;i++){const u=Math.random()*2-1,t=Math.random()*Math.PI*2,r=Math.sqrt(1-u*u);p[i*3]=r*Math.cos(t)*250;p[i*3+1]=u*250;p[i*3+2]=r*Math.sin(t)*250;}
  const gg=new THREE.BufferGeometry();gg.setAttribute('position',new THREE.BufferAttribute(p,3));
  scene.add(new THREE.Points(gg,new THREE.PointsMaterial({size:1.7,sizeAttenuation:false,color:0xffffff})));
}
// солнечная панель за окном
const panelTex=tex(128,256,(x,w,h)=>{x.fillStyle='#0b1a3a';x.fillRect(0,0,w,h);x.strokeStyle='#3a5a9a';x.lineWidth=2;for(let i=0;i<=w;i+=16){x.beginPath();x.moveTo(i,0);x.lineTo(i,h);x.stroke();}for(let j=0;j<=h;j+=16){x.beginPath();x.moveTo(0,j);x.lineTo(w,j);x.stroke();}});
const solar=addMesh(scene,new THREE.BoxGeometry(0.06,2.2,3.6),new THREE.MeshBasicMaterial({map:panelTex,color:0x8899bb}),-2.6,1.7,-8);solar.rotation.y=0.3;solar.rotation.x=0.25;

/* ===== комнаты камер (слой 1) ===== */
function roomShell(g,w,h,d,col){addMesh(g,new THREE.BoxGeometry(w,h,d),new THREE.MeshLambertMaterial({color:col,side:THREE.BackSide}),0,h/2,0);}
function setLayer(o,l){o.traverse(c=>c.layers.set(l));}
// CAM 1: криосон
const cryo=new THREE.Group();cryo.position.set(600,0,0);scene.add(cryo);
roomShell(cryo,12,4,12,0x4d5864);
for(let i=0;i<6;i++){
  const x=-4.5+i*1.8,pod=new THREE.Group();pod.position.set(x,0,-5);cryo.add(pod);
  addMesh(pod,new THREE.CylinderGeometry(0.75,0.8,0.3,12),matMetal,0,0.15,0);
  addMesh(pod,new THREE.CylinderGeometry(0.6,0.6,2.3,12),new THREE.MeshLambertMaterial({color:0xa5dcff,transparent:true,opacity:0.3,emissive:0x153b55}),0,1.45,0);
  addMesh(pod,new THREE.CylinderGeometry(0.75,0.7,0.3,12),matMetal,0,2.75,0);
  addMesh(pod,new THREE.BoxGeometry(0.25,0.08,0.05),new THREE.MeshBasicMaterial({color:i===2?0xff3030:0x40ff80}),0,0.5,0.82);
}
for(let i=0;i<3;i++)addMesh(cryo,new THREE.BoxGeometry(0.4,1.6,0.4),matMetal,-5.5,0.8,-3+i*3);
addMesh(cryo,new THREE.BoxGeometry(2.4,0.9,1.0),matDark,3,0.45,3);
setLayer(cryo,1);
// CAM 4: реактор
const reactor=new THREE.Group();reactor.position.set(600,0,40);scene.add(reactor);
roomShell(reactor,14,8,14,0x40484f);
const core=addMesh(reactor,new THREE.CylinderGeometry(1.1,1.1,7,16),new THREE.MeshBasicMaterial({color:0xffcf80}),0,3.5,-5);
const reactorRings=[];
[1.5,3.5,5.5].forEach((y,i)=>{const r=addMesh(reactor,new THREE.TorusGeometry(1.8,0.14,8,28),matMetal,0,y,-5);r.rotation.x=Math.PI/2+i*0.15;reactorRings.push(r);});
[-5,5].forEach(x=>{addMesh(reactor,new THREE.CylinderGeometry(0.5,0.5,8,10),matMetal,x,4,-6);});
addMesh(reactor,new THREE.BoxGeometry(4,0.6,1.5),matDark,-4.5,0.3,3);
setLayer(reactor,1);
// CAM 5: вентиляция
const vent=new THREE.Group();vent.position.set(600,0,80);scene.add(vent);
addMesh(vent,new THREE.BoxGeometry(3.4,3.4,24),new THREE.MeshLambertMaterial({color:0x56606b,side:THREE.BackSide}),0,1.7,-9);
for(let z=1;z>-20;z-=2){
  addMesh(vent,new THREE.BoxGeometry(3.4,0.12,0.15),matRib,0,3.34,z);addMesh(vent,new THREE.BoxGeometry(3.4,0.12,0.15),matRib,0,0.06,z);
  [-1,1].forEach(sx=>addMesh(vent,new THREE.BoxGeometry(0.12,3.4,0.15),matRib,sx*1.64,1.7,z));
}
for(let i=-2;i<=2;i++)addMesh(vent,new THREE.BoxGeometry(0.05,3,0.05),matMetal,i*0.55,1.7,-20.6);
setLayer(vent,1);
// тумблер: обновить мировые матрицы
scene.updateMatrixWorld(true);

/* камеры */
const CAMS=[null,
  {n:1,name:'CAM 01 — ОТСЕК КРИОСНА',parent:cryo,pos:[0,3.5,5.5],look:[0,1.0,-3],fov:64},
  {n:2,name:'CAM 02 — КОРИДОР A',parent:corrL,pos:[0,3.1,-0.4],look:[0,0.5,-6],fov:62},
  {n:3,name:'CAM 03 — КОРИДОР B',parent:corrR,pos:[0,3.1,-3.4],look:[0,0.5,-9],fov:62},
  {n:4,name:'CAM 04 — РЕАКТОРНЫЙ ОТСЕК',parent:reactor,pos:[0,5.2,6.5],look:[0,2.0,-3],fov:68},
  {n:5,name:'CAM 05 — ВЕНТИЛЯЦИЯ',parent:vent,pos:[0,1.5,1.2],look:[0,1.0,-12],fov:70}
];
const camPos=new THREE.Vector3(),camLook=new THREE.Vector3();

/* =============================== МОДЕЛИ КЕЕВ =============================== */
function buildKey(type){return buildKeyModel(type,{});}
function setPose(model,pose){
  const u=model.userData;u.pose=pose;
  u.inner.rotation.x=pose==='crawl'?0.55:(pose==='grille'?0.25:0);
  u.legs.visible=pose!=='grille';
}

/* слоты */
const SL={
  cryoA:{p:cryo,x:-2.4,z:-3,ry:0.25},cryoB:{p:cryo,x:2.6,z:-3.3,ry:-0.2},
  reactB:{p:reactor,x:-3.4,z:-2.2,ry:0.3},reactM:{p:reactor,x:0.4,z:-1.8,sc:2.2},
  L1:{p:corrL,x:0.35,z:-9.5},L2:{p:corrL,x:0.1,z:-5.2},L3:{p:corrL,x:0.3,z:-1.7},
  R2:{p:corrR,x:-0.2,z:-7},R3:{p:corrR,x:-0.5,z:-2.8},R4:{p:corrR,x:-0.3,z:-1.5},
  V0:{p:vent,x:0,z:-11,sc:0.95,pose:'crawl'},V1:{p:vent,x:0.1,z:-5,sc:0.95,pose:'crawl'},
  V2:{p:wallC,x:0,y:1.93,z:-0.7,sc:0.42,pose:'grille'},
  winM:{p:scene,x:-1.6,y:-1.9,z:-9,sc:2.2}
};
function mkKey(id,type,last,interval,slots,rooms,pan){
  const m=buildKey(type);
  return {id:id,model:m,stage:0,last:last,interval:interval,slots:slots,rooms:rooms,pan:pan,level:0,freeze:0,timer:0,doorT:0,attackAt:5,warned:false,seed:Math.random()*100};
}
const K={
  alpha:mkKey('alpha','alpha',3,5.0,[SL.cryoA,SL.L1,SL.L2,SL.L3],[1,2,2,null],-0.7),
  beta:mkKey('beta','beta',4,4.2,[SL.cryoB,SL.reactB,SL.R2,SL.R3,SL.R4],[1,4,3,3,null],0.7),
  skel:mkKey('skel','skel',2,5.5,[SL.V0,SL.V1,SL.V2],[5,5,null],0),
  master:mkKey('master','master',2,1,[null,SL.reactM,SL.winM],[0,4,null],0)
};
function placeKey(k){
  const s=k.slots[k.stage],m=k.model;
  if(!s){if(m.parent)m.parent.remove(m);return;}
  s.p.add(m);m.position.set(s.x||0,s.y||0,s.z||0);m.rotation.set(0,s.ry||0,0);m.scale.setScalar(s.sc||1);m.visible=true;
  setPose(m,s.pose||'stand');
}

/* =============================== СОСТОЯНИЕ ИГРЫ =============================== */
const BASE_CFG={
  1:{alpha:4,beta:1,skel:0,master:0,drain:1,desc:'Только основы. Первый Кей бродит по левому коридору.',story:'Экипаж не отвечает. Дежурство начинается.'},
  2:{alpha:6,beta:4,skel:2,master:0,drain:1.03,desc:'Появляется второй Кей и вентиляция.',story:'В вентиляции кто-то скребётся...'},
  3:{alpha:8,beta:7,skel:5,master:2,drain:1.07,desc:'Просыпается Master Key.',story:'Огромный ключ смотрит из реактора.'},
  4:{alpha:11,beta:10,skel:8,master:4,drain:1.12,desc:'Кеи действуют слаженно.',story:'Они учатся. Они говорят голосами экипажа.'},
  5:{alpha:15,beta:14,skel:12,master:7,drain:1.18,desc:'Ночь кошмара. Удачи.',story:'Последняя смена. Дожить до рассвета.'}
};
function cfgFor(n){
  if(BASE_CFG[n])return BASE_CFG[n];
  const k=Math.max(1,n-5);
  return {alpha:Math.min(20,Math.round(15+k*1.5)),beta:Math.min(20,Math.round(14+k*1.5)),skel:Math.min(20,Math.round(12+k*2)),master:Math.min(20,Math.round(7+k*2.5)),drain:Math.min(1.7,1.18+k*0.04),desc:'Бесконечный режим',story:'Бесконечный режим. Кеи не засыпают.'};
}
const NIGHT_CFG=new Proxy({},{get:(_,n)=>typeof n==='symbol'?undefined:cfgFor(parseInt(n,10))});
const G={state:'menu',night:1,t:0,power:100,tablet:false,cam:1,tabletCd:0,
  doorL:{pos:0,target:0},doorR:{pos:0,target:0},hatch:{pos:0,target:0},
  holdL:false,holdR:false,keyL:false,keyR:false,lightL:false,lightR:false,
  flashCd:0,lureCd:0,lureTimes:[],powerOut:false,outT:0,outScare:12,
  anger:0,unwatched:0,voiceT:8,creakT:6,camGlitchT:4,briefed:false,scareT:0,scareType:'alpha',stingerL:false,stingerR:false,flashT:0};
let time=0,realStart=performance.now();


function usage(){return 1+(G.doorL.target?1:0)+(G.doorR.target?1:0)+(G.lightL?1:0)+(G.lightR?1:0)+(G.tablet?1:0)+(G.hatch.target?1:0);}
function toast(msg,ms){const t=$('toast');t.textContent=msg;t.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove('on'),ms||3000);}
function showScreen(id){root.querySelectorAll('.screen').forEach(s=>s.classList.remove('show'));if(id)$(id).classList.add('show');}

function resetKeys(){
  const cfg=NIGHT_CFG[G.night];
  K.alpha.level=cfg.alpha;K.beta.level=cfg.beta;K.skel.level=cfg.skel;K.master.level=cfg.master;
  Object.keys(K).forEach(id=>{const k=K[id];k.stage=0;k.freeze=rnd(2,6);k.timer=0;k.doorT=0;k.warned=false;placeKey(k);});
  K.alpha.freeze=rnd(6,14);K.beta.freeze=rnd(14,24);K.skel.freeze=rnd(18,30);
}
function startNight(n){
  G.night=n;G.state='card';stopAllSound();
  camera.remove(K.alpha.model);
  Object.assign(G,{t:0,power:100,tablet:false,tabletCd:0,holdL:false,holdR:false,keyL:false,keyR:false,lightL:false,lightR:false,flashCd:0,lureCd:0,lureTimes:[],powerOut:false,outT:0,anger:0,unwatched:0,voiceT:rnd(10,16),creakT:5,stingerL:false,stingerR:false,flashT:0});
  G.doorL.pos=G.doorL.target=0;G.doorR.pos=G.doorR.target=0;G.hatch.pos=G.hatch.target=0;
  resetKeys();yaw=0;yawVel=0;
  canvas.className='';$('tint').classList.remove('on');$('camui').classList.remove('show');$('hud').classList.remove('show');
  $('hud').classList.remove('tab');$('camTitle').textContent='';$('cardT').textContent='НОЧЬ '+n+(n>5?' ∞':'');$('cardS').innerHTML='12:00 AM — «ЕВРОПА-4»<br><span style="font-size:.72em;color:#ffd24a">'+NIGHT_CFG[n].story+'</span>';
  $('nightLbl').textContent='НОЧЬ '+n+(n>5?' ∞':'');$('warn').textContent='';
  showScreen('screen-card');
  if(A.ctx){sg(A.drone,0.5,0.5);}
  setTimeout(()=>{
    if(G.state!=='card')return;
    showScreen(null);$('hud').classList.add('show');G.state='play';
    toast(touchMode?'Тяните экран — поворот. Кнопки снизу — двери, свет, вентиляция, планшет.':'Мышь у края экрана — поворот. Красные кнопки — двери. ПРОБЕЛ — планшет.',5500);
    $('help').style.display=touchMode?'none':'block';
  },3000);
}
function winNight(){
  G.state='win';stopAllSound();$('hud').classList.remove('show');canvas.className='';$('tint').classList.remove('on');sfxWin();
  const r=(cb.onWin&&cb.onWin(G.night))||{};
  $('winSub').textContent=r.sub||'Связь восстановлена.';
  $('btnNext').style.display=r.ending?'none':'';
  $('btnEnd').style.display=r.ending?'':'none';
  $('btnNext').textContent=G.night>=5?'СЛЕДУЮЩАЯ НОЧЬ ∞':'СЛЕДУЮЩАЯ НОЧЬ';
  setTimeout(()=>{if(G.state==='win')showScreen('screen-win');},600);
}
function gameOver(){
  G.state='over';camera.remove(K[G.scareType].model);K[G.scareType].model.visible=false;
  jumpLight.intensity=0;canvas.className='';stopAllSound();sfxLoseStatic();
  $('noise').classList.add('burst');setTimeout(()=>$('noise').classList.remove('burst'),400);
  const who={alpha:'KEY-ALPHA',beta:'KEY-BETA',skel:'SKELETON KEY',master:'MASTER KEY'}[G.scareType];
  $('loseSub').textContent='ПОТЕРЯ СИГНАЛА // '+who+(G.powerOut?' // РЕАКТОР ОБЕСТОЧЕН':'')+' // '+$('clock').textContent;
  const lr=(cb.onLose&&cb.onLose(G.night))||{};
  if(lr.sub)$('loseSub').textContent+=' // '+lr.sub;
  $('btnRetry').textContent=G.night>5?'ЗАНОВО (НОЧЬ 6)':'ПОВТОРИТЬ НОЧЬ';
  showScreen('screen-lose');
}

/* ---- скример ---- */
function startScare(type){
  if(G.state!=='play')return;
  G.state='scare';G.scareT=0;G.scareType=type;
  if(G.tablet){G.tablet=false;$('hud').classList.remove('tab');}
  $('camui').classList.remove('show');$('hud').classList.remove('show');$('tint').classList.remove('on');canvas.className='';
  stopAllSound();sfxScream();
  const m=K[type].model;camera.add(m);m.visible=true;setPose(m,'stand');m.rotation.set(0,0,0);
  jumpLight.intensity=3;ambMain.intensity=1.0;
  camera.position.set(0,1.2,0);
}
function updateScare(dt){
  G.scareT+=dt;const t=G.scareT,m=K[G.scareType].model,u=m.userData;
  const p=Math.min(1,t/0.26),e=1-Math.pow(1-p,3);
  const big=G.scareType==='master'?1.15:1.0;
  const sc=lerp(1.0,1.75,e)*big+Math.sin(t*40)*0.04;
  m.scale.setScalar(sc);
  const sh=(t>0.26?0.06:0.02);
  m.position.set(rnd(-sh,sh),-u.headY*sc+0.05+rnd(-sh,sh),-lerp(3.4,0.95,e)+rnd(-sh,sh));
  u.head.rotation.set(rnd(-0.15,0.15),rnd(-0.3,0.3),rnd(-0.4,0.4));
  u.arms[0].rotation.x=Math.sin(t*30)*0.8;u.arms[1].rotation.x=-Math.sin(t*30)*0.8;
  jumpLight.intensity=Math.random()<0.3?0.5:3.5;
  camera.rotation.z=rnd(-0.05,0.05)*(t>0.2?1:0);
  if(t>0.3)canvas.classList.add('glitch');
  const nz=$('noise');nz.style.opacity=(t>0.6&&Math.random()<0.4)?'0.7':'';
  if(t>2.0){camera.rotation.z=0;nz.style.opacity='';gameOver();}
}

/* ---- планшет, камеры ---- */
function toggleTablet(force){
  if(G.state!=='play'||G.powerOut&&!force)return;
  if(G.tabletCd>0&&!force)return;
  G.tabletCd=0.35;G.tablet=!G.tablet;
  $('camui').classList.toggle('show',G.tablet);$('hud').classList.toggle('tab',G.tablet);canvas.classList.toggle('cam',G.tablet);$('tint').classList.toggle('on',G.tablet);
  sfxClick();burstNoise(0.28);sfxStatic(0.3,0.4);sg(A.camN,G.tablet?0.05:0,0.05);
  if(G.tablet){selectCam(G.cam,true);if(!toggleTablet.seen){toggleTablet.seen=1;toast('Выберите камеру 1–5. «Аудио-маяк» (L) отвлекает Кеев в выбранной комнате.',5000);}}
  else{$('camTitle').textContent='';}
}
function burstNoise(ms){const n=$('noise');n.classList.add('burst');setTimeout(()=>n.classList.remove('burst'),ms||250);}
function selectCam(n,silent){
  G.cam=n;const c=CAMS[n];
  camPos.set(c.pos[0],c.pos[1],c.pos[2]);c.parent.localToWorld(camPos);
  camLook.set(c.look[0],c.look[1],c.look[2]);c.parent.localToWorld(camLook);
  camCam.fov=c.fov;camCam.updateProjectionMatrix();camLamp.position.copy(camPos);
  $('camTitle').textContent=c.name;
  root.querySelectorAll('.cb').forEach(b=>b.classList.toggle('sel',parseInt(b.dataset.cam,10)===n));
  if(!silent){burstNoise(0.25);sfxStatic(0.25,0.35);}
}
root.querySelectorAll('.cb').forEach(b=>b.addEventListener('click',e=>{e.stopPropagation();selectCam(parseInt(b.dataset.cam,10));b.blur();}));
$('tabletBar').addEventListener('click',()=>toggleTablet());

/* ---- действия ---- */
function toggleDoor(side){
  if(G.state!=='play'||G.powerOut||G.tablet&&false)return;
  const d=side==='L'?G.doorL:G.doorR;d.target=d.target?0:1;sfxDoor();
}
function toggleHatch(){if(G.state!=='play'||G.powerOut)return;G.hatch.target=G.hatch.target?0:1;sfxDoor();}
function flashVent(){
  if(G.state!=='play'||G.powerOut||G.flashCd>0)return;
  G.flashCd=3;G.power-=0.7;G.flashT=0.28;sfxFlash();
  const s=K.skel;
  if(s.level>0&&(s.stage===2||(s.stage===1&&Math.random()<0.45))){retreat(s);sfxStinger();showSub('[SKELETON KEY] ...kkkh... keys...');}
}
function useLure(){
  if(G.state!=='play'||!G.tablet||G.lureCd>0||G.powerOut)return;
  G.lureCd=14;G.power-=2;sfxLure();
  setTimeout(()=>mimic({who:'МАЯК',text:['Over here... keys...','Сюда... ключи...','Hey... come here... o algo...'][rint(0,2)],lang:Math.random()<0.4?'ru-RU':'en-US'},true),500);
  const now=time;G.lureTimes=G.lureTimes.filter(x=>now-x<42);G.lureTimes.push(now);
  if(G.lureTimes.length>=3&&K.master.level>0){G.anger+=18*(G.lureTimes.length-2);toast('⚠ Сигнал привлёк что-то огромное...',2500);}
  ['alpha','beta','skel'].forEach(id=>{
    const k=K[id];if(k.level<=0)return;
    if(k.rooms[k.stage]===G.cam&&k.stage>0){k.stage=Math.max(0,k.stage-rint(1,2));k.freeze=7;k.timer=0;placeKey(k);}
  });
}
$('lureBtn').addEventListener('click',e=>{e.stopPropagation();useLure();$('lureBtn').blur();});
function retreat(k){
  k.stage=k.id==='alpha'?1:(k.id==='beta'?rint(0,1):0);k.freeze=rnd(3.5,7);k.timer=0;k.doorT=0;k.warned=false;placeKey(k);
}

/* ---- ввод ---- */
let mouseX=0,mouseY=0,yaw=0,yawVel=0,keyLeft=false,keyRight=false,hovered=null;
const ray=new THREE.Raycaster(),ndc=new THREE.Vector2();
on(window,'mousemove',e=>{
  const nxx=(e.clientX/window.innerWidth)*2-1,nyy=(e.clientY/window.innerHeight)*2-1;if(!touchMode){mouseX=nxx;mouseY=nyy;}
  const tip=$('tip');
  if(G.state==='play'&&!G.tablet){
    ndc.set(nxx,-nyy);ray.setFromCamera(ndc,camera);
    const hit=ray.intersectObjects(clickables,false)[0];hovered=hit?hit.object:null;
    if(hovered){tip.style.display='block';tip.textContent=hovered.userData.label;tip.style.left=(e.clientX+16)+'px';tip.style.top=(e.clientY+12)+'px';document.body.style.cursor='pointer';}
    else{tip.style.display='none';document.body.style.cursor='default';}
  }else{tip.style.display='none';hovered=null;document.body.style.cursor='default';}
});
on(document,'mouseleave',()=>{mouseX=0;mouseY=0;});
on(window,'mousedown',e=>{
  if(e.target!==canvas||G.state!=='play'||G.tablet||!hovered||e.button!==0)return;
  const u=hovered.userData;
  if(u.act==='door'){toggleDoor(u.side);}
  else if(u.act==='light'){if(u.side==='L')G.holdL=true;else G.holdR=true;sfxClick();}
  else if(u.act==='hatch'){toggleHatch();}
  else if(u.act==='flash'){flashVent();}
});
on(window,'mouseup',()=>{G.holdL=false;G.holdR=false;});
on(window,'blur',()=>{G.holdL=G.holdR=G.keyL=G.keyR=false;keyLeft=keyRight=false;});
on(window,'keydown',e=>{
  if(!running)return;
  if(e.code==='Space')e.preventDefault();
  if(e.repeat)return;
  switch(e.code){
    case 'KeyA':case 'ArrowLeft':keyLeft=true;break;
    case 'KeyD':case 'ArrowRight':keyRight=true;break;
    case 'Space':toggleTablet();break;
    case 'KeyQ':toggleDoor('L');break;
    case 'KeyE':toggleDoor('R');break;
    case 'KeyZ':G.keyL=true;break;
    case 'KeyC':G.keyR=true;break;
    case 'KeyX':toggleHatch();break;
    case 'KeyF':flashVent();break;
    case 'KeyL':useLure();break;
    case 'KeyH':{const h=$('help');h.style.display=h.style.display==='none'?'block':'none';break;}
    case 'Digit1':case 'Digit2':case 'Digit3':case 'Digit4':case 'Digit5':
      if(G.state==='play'&&G.tablet)selectCam(parseInt(e.code.slice(5),10));break;
  }
});
on(window,'keyup',e=>{
  if(e.code==='KeyA'||e.code==='ArrowLeft')keyLeft=false;
  if(e.code==='KeyD'||e.code==='ArrowRight')keyRight=false;
  if(e.code==='KeyZ')G.keyL=false;if(e.code==='KeyC')G.keyR=false;
});

/* ---- сенсорное управление ---- */
function setTouchMode(v){touchMode=v;root.classList.toggle('touch',v);if(v){mouseX=0;mouseY=0;}}
try{if(window.matchMedia('(pointer:coarse)').matches)setTouchMode(true);}catch(e){}
on(window,'touchstart',()=>{if(!touchMode)setTouchMode(true);},{passive:true});
let dragId=null,dragX=0;
on(canvas,'pointerdown',e=>{if(e.pointerType==='mouse')return;dragId=e.pointerId;dragX=e.clientX;});
on(window,'pointermove',e=>{if(e.pointerId!==dragId||G.state!=='play'||G.tablet)return;const dx=e.clientX-dragX;dragX=e.clientX;yaw=clamp(yaw-dx*0.2,-70,70);});
on(window,'pointerup',e=>{if(e.pointerId===dragId)dragId=null;});
on(window,'pointercancel',e=>{if(e.pointerId===dragId)dragId=null;});
root.querySelectorAll('[data-t]').forEach(b=>{
  const k=b.dataset.t;
  const down=e=>{
    e.preventDefault();e.stopPropagation();b.classList.add('on');
    if(k==='turnL')keyLeft=true;else if(k==='turnR')keyRight=true;
    else if(k==='doorL')toggleDoor('L');else if(k==='doorR')toggleDoor('R');
    else if(k==='lightL')G.keyL=true;else if(k==='lightR')G.keyR=true;
    else if(k==='hatch')toggleHatch();else if(k==='flash')flashVent();
  };
  const up=()=>{
    b.classList.remove('on');
    if(k==='turnL')keyLeft=false;else if(k==='turnR')keyRight=false;
    else if(k==='lightL')G.keyL=false;else if(k==='lightR')G.keyR=false;
  };
  b.addEventListener('pointerdown',down);b.addEventListener('pointerup',up);b.addEventListener('pointercancel',up);b.addEventListener('pointerleave',up);
  b.addEventListener('contextmenu',e=>e.preventDefault());
});

/* =============================== ИГРОВОЙ ЦИКЛ =============================== */
function advance(k){
  const next=k.stage+1;
  if(k.id==='skel'&&next===2&&G.hatch.pos>0.9)return;
  k.stage=next;k.timer=0;
  if(k.stage===k.last){
    k.doorT=0;k.warned=false;k.attackAt=Math.max(2.4,rnd(4.5,7.5)-k.level*0.2);k.hT=0;
    if(k.id==='skel'){sfxScrape(Math.min(k.attackAt,4.5),0);showSub('[ВЕНТИЛЯЦИЯ] *металлический скрежет*');}
    else sfxThump(k.pan,0.7);
  }else if(k.stage>=1){sfxStep(k.pan,k.stage/k.last);}
  if(k.stage>=2&&k.id!=='skel')whisperKeys(k.pan,0.45+k.stage*0.1);
  placeKey(k);
}
function doorLogic(k,dt){
  k.doorT+=dt;
  const blocked=k.id==='alpha'?G.doorL.pos>0.9:(k.id==='beta'?G.doorR.pos>0.9:G.hatch.pos>0.9);
  if(k.id==='skel'){
    if(blocked){k.hT=(k.hT||0)+dt;if(k.hT>0.9){sfxBang(0);retreat(k);}return;}
    k.hT=0;
  }
  if(!k.warned&&k.doorT>k.attackAt-1.5){k.warned=true;if(k.id!=='skel')whisperKeys(k.pan,0.9);else sfxScrape(1.4,0);}
  if(k.doorT>=k.attackAt){
    if(blocked){sfxBang(k.pan);retreat(k);}
    else startScare(k.id);
  }
}
function aiTick(k,dt){
  if(k.level<=0||G.powerOut)return;
  if(k.freeze>0){k.freeze-=dt;return;}
  if(k.stage<k.last){
    k.timer+=dt;
    if(k.timer>=k.interval){
      k.timer=0;let lvl=k.level;
      if(k.id==='beta'&&k.stage===2&&G.tablet&&G.cam===3)lvl+=6; // прячется, когда за ним следят
      if(rint(0,20)<lvl)advance(k);
    }
  }else doorLogic(k,dt);
}
function masterTick(dt){
  const k=K.master;if(k.level<=0||G.powerOut)return;
  const watching=G.tablet&&G.cam===4;
  if(watching){G.unwatched=0;G.anger=Math.max(0,G.anger-14*dt);}
  else{G.unwatched+=dt;if(G.unwatched>Math.max(8,22-k.level*1.5))G.anger+=(0.7+k.level*0.28)*dt;}
  G.anger=Math.min(100,Math.max(0,G.anger));
  const st=G.anger<35?0:(G.anger<62?1:2);
  if(st!==k.stage){
    const old=k.stage;k.stage=st;placeKey(k);
    if(st===2){sfxBang(0);showSub('[MASTER KEY] ...KEEEYS...');whisperKeys(0,1,true);}
    else if(st===1&&old===0)sfxStep(0,0.8);
  }
  sg(A.rumble,k.stage===2?0.55:(k.stage===1?0.18:0),0.5);
  if(G.anger>=100)startScare('master');
}
function startOutage(){
  G.powerOut=true;G.outT=0;G.outScare=rnd(10,16);
  G.doorL.target=0;G.doorR.target=0;G.hatch.target=0;G.holdL=G.holdR=G.keyL=G.keyR=false;
  if(G.tablet)toggleTablet(true);
  sfxPowerDown();toast('⚠ ЗАРЯД РЕАКТОРА 0% — ПИТАНИЕ ОТКЛЮЧЕНО',4000);
  K.alpha.stage=3;placeKey(K.alpha);
}
function updateOutage(dt){
  G.outT+=dt;
  if(G.outT>2.2&&!A.jOn)startJingle();
  K.alpha.model.visible=Math.random()>0.06;
  if(G.outT>=G.outScare)startScare('alpha');
}
const hourLen=NIGHT_LEN/6;
function update(dt){
  G.t+=dt;G.tabletCd=Math.max(0,G.tabletCd-dt);G.flashCd=Math.max(0,G.flashCd-dt);G.lureCd=Math.max(0,G.lureCd-dt);G.flashT=Math.max(0,G.flashT-dt);
  // двери
  [G.doorL,G.doorR,G.hatch].forEach(d=>{const sp=3.2*dt;d.pos=d.pos<d.target?Math.min(d.target,d.pos+sp):Math.max(d.target,d.pos-sp);});
  const ease=p=>p*p*(3-2*p);
  AL.slab.position.y=lerp(3.43,1.125,ease(G.doorL.pos));AR.slab.position.y=lerp(3.43,1.125,ease(G.doorR.pos));
  hatchMesh.scale.y=Math.max(0.001,ease(G.hatch.pos));
  // свет
  const pl=G.lightL,pr=G.lightR;
  G.lightL=(G.holdL||G.keyL)&&!G.powerOut;G.lightR=(G.holdR||G.keyR)&&!G.powerOut;
  if(G.lightL&&!pl){sfxClick();if(K.alpha.stage===3)sfxStinger();}
  if(G.lightR&&!pr){sfxClick();if(K.beta.stage>=3)sfxStinger();}
  sg(A.hum,(G.lightL||G.lightR)?0.07:0,0.04);
  // питание
  if(!G.powerOut){
    G.power-=dt*0.09*usage()*NIGHT_CFG[G.night].drain;
    if(G.power<=0){G.power=0;startOutage();}
  }
  // ИИ
  if(G.state==='play'){
    if(G.powerOut)updateOutage(dt);
    else{aiTick(K.alpha,dt);aiTick(K.beta,dt);aiTick(K.skel,dt);masterTick(dt);}
  }
  // голоса / атмосфера
  if(G.state==='play'&&!G.powerOut){
    G.voiceT-=dt;
    if(G.voiceT<=0){
      const maxL=Math.max(K.alpha.level,K.beta.level,K.skel.level);G.voiceT=rnd(9,17)*(1-maxL/38);
      const c=['alpha','beta','skel'].map(i=>K[i]).filter(k=>k.level>0&&k.stage>=1);
      if(c.length){const k=c[rint(0,c.length-1)];whisperKeys(k.pan,0.35+k.stage*0.15);if(Math.random()<0.7)mimic();}
      else if(Math.random()<0.4){whisperKeys(rnd(-1,1),0.25);}
    }
    G.creakT-=dt;if(G.creakT<=0){G.creakT=rnd(6,14);sfxCreak();}
    // помехи на камерах
    G.camGlitchT-=dt;
    if(G.camGlitchT<=0){
      G.camGlitchT=rnd(2,7)/(1+G.anger/40);
      if(G.tablet){canvas.classList.add('camglitch');setTimeout(()=>canvas.classList.remove('camglitch'),rnd(70,170));sfxStatic(0.12,0.3);}
    }
  }
  // предупреждение
  const w=$('warn');
  if(G.powerOut)w.textContent='';
  else if(K.master.level>0&&G.unwatched>9&&G.anger>12)w.textContent='⚠ CAM 04: РЕАКТОР БЕЗ НАБЛЮДЕНИЯ';
  else if(K.skel.stage===2)w.textContent=touchMode?'⚠ СКРЕЖЕТ В ВЕНТИЛЯЦИИ — ЗАСЛОНКА / ВСПЫШКА':'⚠ СКРЕЖЕТ В ВЕНТИЛЯЦИИ — ЗАСЛОНКА [X] / ВСПЫШКА [F]';
  else w.textContent='';
  // вид
  if(!G.tablet){
    let want=(keyRight?1:0)-(keyLeft?1:0);
    const ax=Math.abs(mouseX);if(ax>0.55&&!hovered)want+=Math.sign(mouseX)*clamp((ax-0.55)/0.35,0,1);
    else if(ax>0.8)want+=Math.sign(mouseX)*clamp((ax-0.8)/0.15,0,1);
    yawVel=lerp(yawVel,clamp(want,-1,1)*85,1-Math.exp(-8*dt));
    yaw=clamp(yaw+yawVel*dt,-70,70);
  }
  // время
  if(G.t>=NIGHT_LEN&&G.state==='play')winNight();
  updHUD();
}
function updHUD(){
  $('pwv').textContent=Math.max(0,Math.ceil(G.power));
  $('pw').classList.toggle('low',G.power<20);
  const u=Math.min(6,usage());$('ubars').textContent='▮'.repeat(u)+'▯'.repeat(6-u);
  const h=Math.min(6,Math.floor(G.t/hourLen));$('clock').textContent=(h===0?12:h)+' AM';
  $('lureBar').style.width=(G.lureCd>0?(G.lureCd/14*100):0)+'%';
  $('lureBtn').style.opacity=G.lureCd>0?0.7:1;
  const e=Math.floor((performance.now()-realStart)/10),f=e%100,s=Math.floor(e/100)%60,m=Math.floor(e/6000)%60,hh=Math.floor(e/360000);
  const p=n=>(n<10?'0':'')+n;$('tc').textContent=p(hh)+':'+p(m)+':'+p(s)+':'+p(f);
}

/* анимация мира */
function animateWorld(dt){
  jupMat.uniforms.off.value+=dt*0.004;
  const a=time*0.1;io.position.set(-12+Math.cos(a)*20,-1+Math.sin(a*1.3)*3,-34+Math.sin(a)*10);
  reactorRings.forEach((r,i)=>{r.rotation.z+=dt*(0.6+i*0.3);});
  const fl=0.75+Math.sin(time*9)*0.05+(Math.random()<0.03?-0.3:0);
  screenMats.forEach((m,i)=>{const v=clamp(fl+Math.sin(time*2+i)*0.1,0.3,1);m.color.setRGB(v,v,v);});
  // двери/лампы/кнопки
  const as=[[AL,G.doorL,G.lightL],[AR,G.doorR,G.lightR]];
  as.forEach(a=>{
    const target=a[2]&&!G.powerOut?(Math.random()<0.04?0.4:1.8):0;a[0].lamp.intensity=lerp(a[0].lamp.intensity,target,0.5);
    a[0].btnDoor.material.emissive.setHex(a[1].target?0xaa0000:0x000000);
    a[0].btnLight.material.emissive.setHex(a[2]?0x888888:0x000000);
    a[0].doorLamp.material.color.setHex(a[1].pos>0.5?0xff2020:0x330000);
  });
  bHatch.material.emissive.setHex(G.hatch.target?0x886600:0);
  ventLight.intensity=G.flashT>0?3:0;
  // освещение комнаты
  if(G.powerOut){
    ambMain.intensity=lerp(ambMain.intensity,0.1,0.1);roomL1.intensity=0;roomL2.intensity=Math.random()<0.1?0.3:0.05;
  }else if(G.state==='play'||G.state==='menu'||G.state==='card'){
    ambMain.intensity=0.62;
    const danger=Math.max(K.alpha.stage/3,K.beta.stage/4,K.skel.stage/2,G.anger/100);
    roomL1.intensity=Math.random()<danger*0.07?rnd(0.05,0.4):1.0;
    roomL2.intensity=0.45+Math.sin(time*2.2)*0.1;
  }
  // анимация Кеев
  Object.keys(K).forEach(id=>{
    const k=K[id],m=k.model;if(!m.parent||G.state==='scare'&&G.scareType===id)return;
    const u=m.userData,sd=k.seed;
    u.head.rotation.z=Math.sin(time*2.1+sd)*0.08+(Math.random()<0.01?rnd(-0.3,0.3):0);
    u.head.rotation.y=Math.sin(time*0.7+sd)*0.22;
    u.eyes.scale.y=Math.sin(time*1.3+sd*3)>0.985?0.1:1;
    const base=u.pose==='grille'?-1.4:0;
    u.arms[0].rotation.x=base+Math.sin(time*1.5+sd)*0.08;u.arms[1].rotation.x=base+Math.sin(time*1.5+sd+1)*0.08;
    if(id==='master'&&k.stage===2){m.position.y=SL.winM.y+Math.sin(time*0.8)*0.12;m.position.x=SL.winM.x+Math.sin(time*0.3)*0.2;}
    if(u.pose==='crawl'){u.inner.rotation.x=0.55+Math.sin(time*3+sd)*0.05;}else{u.inner.rotation.x=u.pose==='grille'?0.25:0;u.inner.rotation.z=Math.sin(time*1.6+sd)*0.07;u.inner.position.y=Math.abs(Math.sin(time*2.2+sd))*0.05;}
    if(u.wobble)u.wobble(time,sd);
  });
}

/* =============================== РЕНДЕР =============================== */
const nc=$('noise'),nx=nc.getContext('2d');nc.width=192;nc.height=108;const nimg=nx.createImageData(192,108);let nf=0;
function drawNoise(){const d=nimg.data;for(let i=0;i<d.length;i+=4){const v=(Math.random()*255)|0;d[i]=d[i+1]=d[i+2]=v;d[i+3]=255;}nx.putImageData(nimg,0,0);}

let last=performance.now();
function frame(now){
  if(destroyed)return;rafId=requestAnimationFrame(frame);
  if(!running){last=now;return;}
  const dt=Math.min(0.05,(now-last)/1000);last=now;time+=dt;
  if(G.state==='play')update(dt);
  else if(G.state==='scare')updateScare(dt);
  else if(G.state==='menu'||G.state==='over'||G.state==='win'||G.state==='card'){yaw=Math.sin(time*0.15)*30;if(G.state==='menu')yawVel=0;}
  animateWorld(dt);
  if(G.state!=='scare'){
    camera.rotation.y=-yaw*D2R;
    camera.rotation.x=G.tablet?0:-mouseY*5*D2R*(G.state==='play'?1:0);
    camera.rotation.z=0;
    camera.position.set(0,1.2+Math.sin(time*1.1)*0.012,0);
  }else{camera.position.set(rnd(-0.03,0.03),1.2+rnd(-0.03,0.03),0);}
  nf++;if(nf%2===0)drawNoise();
  if(G.tablet&&G.state==='play'){
    camCam.position.copy(camPos);camCam.lookAt(camLook);camCam.rotateY(Math.sin(time*0.35)*0.1);
    renderer.render(scene,camCam);
  }else renderer.render(scene,camera);
}

/* =============================== UI-СВЯЗКА =============================== */
function click(id,fn){$(id).addEventListener('click',e=>{e.currentTarget.blur();fn(e);});}
click('btnGo',()=>{G.briefed=true;sfxClick();startNight(G.night);});
click('btnNext',()=>{sfxClick();startNight(G.night+1);});
click('btnEnd',()=>{sfxClick();if(cb.onEnding)cb.onEnding();});
click('btnRetry',()=>{startNight(G.night>5?6:G.night);});
function toMenu(){
  G.state='menu';stopAllSound();showScreen(null);
  camera.remove(K.alpha.model);$('hud').classList.remove('show');canvas.className='';
  if(cb.onMenu)cb.onMenu();
}
click('btnWinMenu',toMenu);
click('btnLoseMenu',toMenu);

onResize();
Object.keys(K).forEach(id=>placeKey(K[id]));
selectCam(1,true);
rafId=requestAnimationFrame(frame);

return {
  begin(n,opts){
    G.night=n;
    if(opts&&opts.brief&&!G.briefed){G.state='menu';showScreen('screen-brief');}
    else startNight(n);
  },
  setActive(v){
    running=v;
    if(v){
      last=performance.now();initAudio();
      if(A.master)A.master.gain.value=isMuted()?0:0.85;
      onResize();
    }else{
      stopAllSound();if(A.master)A.master.gain.value=0;
      G.state='menu';showScreen(null);$('hud').classList.remove('show');canvas.className='';
      try{speechSynthesis.cancel();}catch(e){}
    }
  },
  destroy(){
    destroyed=true;running=false;cancelAnimationFrame(rafId);
    stopAllSound();if(A.master)A.master.gain.value=0;
    listeners.forEach(l=>l[0].removeEventListener(l[1],l[2],l[3]));
    try{renderer.dispose();renderer.forceContextLoss();}catch(e){}
  }
};

}
