/* Pangram World | Copyright 2026 Paul S. Davis. All rights reserved. */
export const KEYS=['T','f','omega','x','a'];
export const NAMES={T:'Period',f:'Frequency',omega:'Angular frequency',x:'Signed displacement',a:'Signed acceleration'};
export const SYMBOLS={T:'T',f:'f',omega:'\\omega',x:'x',a:'a'};
export const BASE={T:'s',f:'Hz',omega:'rad/s',x:'m',a:'m/s²'};
export const UNITS={
 T:{s:1,ms:1e-3,'µs':1e-6,min:60,h:3600},
 f:{Hz:1,mHz:1e-3,kHz:1e3,MHz:1e6},
 omega:{'rad/s':1,'mrad/s':1e-3,'krad/s':1e3,'deg/s':Math.PI/180,'rev/s':2*Math.PI,'rev/min':2*Math.PI/60},
 x:{m:1,cm:1e-2,mm:1e-3,'µm':1e-6,nm:1e-9,km:1e3},
 a:{'m/s²':1,'cm/s²':1e-2,'mm/s²':1e-3,'km/s²':1e3,'km/h/s':1/3.6}
};
export const TAU=2*Math.PI;
export function parseNumber(raw){
 const s=String(raw).trim().replace(/−/g,'-').replace(/,/g,'.');
 if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(s)||!Number.isFinite(Number(s)))throw Error('Enter a finite number using a decimal point, comma or e notation.');
 return Number(s);
}
export function solveSHM(known){
 const q={},steps=[];
 for(const k of KEYS)if(known[k]!=null){
  if(!Number.isFinite(known[k]))throw Error('All quantities must be finite.');
  if(['T','f','omega'].includes(k)&&known[k]<=0)throw Error(NAMES[k]+' must be greater than zero for periodic SHM.');
  q[k]=known[k];
 }
 const has=k=>q[k]!=null;
 const close=(a,b)=>a===b||Math.abs(a-b)<=1e-9*Math.max(Math.abs(a),Math.abs(b));
 function put(k,value,deps,formula){
  if(!Number.isFinite(value)||(['T','f','omega'].includes(k)&&value<=0))throw Error('The calculated value is outside the numerical range.');
  if(has(k))return;
  q[k]=value===0?0:value;steps.push({k,deps,formula});
 }
 if(has('x')&&has('a')){
  if((q.x===0)!==(q.a===0))throw Error('In SHM, zero displacement requires zero acceleration, and vice versa.');
  if(q.x!==0&&Math.sign(q.x)===Math.sign(q.a))throw Error('Acceleration and displacement must have opposite signs in SHM.');
 }
 if(has('omega')){
  put('T',TAU/q.omega,['omega'],'\\frac{2\\pi}{\\omega}');
  put('f',q.omega/TAU,['omega'],'\\frac{\\omega}{2\\pi}');
 }else if(has('T')){
  put('f',1/q.T,['T'],'\\frac{1}{T}');
  put('omega',TAU/q.T,['T'],'\\frac{2\\pi}{T}');
 }else if(has('f')){
  put('T',1/q.f,['f'],'\\frac{1}{f}');
  put('omega',TAU*q.f,['f'],'2\\pi f');
 }else if(has('a')&&has('x')&&q.x!==0){
  put('omega',Math.sqrt(Math.abs(q.a))/Math.sqrt(Math.abs(q.x)),['a','x'],'\\sqrt{-\\frac{a}{x}}');
  put('T',TAU/q.omega,['omega'],'\\frac{2\\pi}{\\omega}');
  put('f',q.omega/TAU,['omega'],'\\frac{\\omega}{2\\pi}');
 }
 if(has('T')&&has('f')&&!close(q.f,1/q.T)||has('omega')&&has('f')&&!close(q.omega,TAU*q.f)||has('T')&&has('omega')&&!close(q.omega,TAU/q.T)){
  throw Error('The period, frequency and angular frequency are inconsistent. Leave quantities to calculate blank or use unrounded inputs.');
 }
 if(has('omega')){
  if(has('x')&&!has('a')){
   const a=-(q.x*q.omega)*q.omega;
   if(q.x!==0&&a===0)throw Error('The acceleration is too small to represent.');
   put('a',a,['omega','x'],'-\\omega^2 x');
  }else if(has('a')&&!has('x')){
   const x=-(q.a/q.omega)/q.omega;
   if(q.a!==0&&x===0)throw Error('The displacement is too small to represent.');
   put('x',x,['a','omega'],'-\\frac{a}{\\omega^2}');
  }else if(has('a')&&has('x')){
   const predicted=-(q.x*q.omega)*q.omega;
   if(!Number.isFinite(predicted)||!close(q.a,predicted))throw Error('The acceleration, displacement and angular frequency are inconsistent with a = -ω²x.');
  }
 }else{
  if(has('x')&&q.x===0)put('a',0,['x'],'0\\quad(x=0)');
  else if(has('a')&&q.a===0)put('x',0,['a'],'0\\quad(a=0)');
 }
 const complete=KEYS.every(has);
 const message=complete?(steps.length?'All five quantities are determined.':'All supplied values are consistent.') :
 has('omega')?'Period, frequency and angular frequency are determined. Enter displacement or acceleration to determine the other.' :
 has('x')&&has('a')&&q.x===0?'At equilibrium, displacement and restoring acceleration are zero. Enter period, frequency or angular frequency to describe the oscillation.' :
 'Enter any one of period, frequency or angular frequency, or enter non-zero signed displacement and acceleration.';
 return {values:q,steps,complete,message};
}
export function substitution(step,q,n){
 const s=step.formula;
 switch(s){
  case '\\frac{2\\pi}{\\omega}':return '\\frac{2\\pi}{'+n(q.omega)+'}';
  case '\\frac{\\omega}{2\\pi}':return '\\frac{'+n(q.omega)+'}{2\\pi}';
  case '\\frac{1}{T}':return '\\frac{1}{'+n(q.T)+'}';
  case '\\frac{2\\pi}{T}':return '\\frac{2\\pi}{'+n(q.T)+'}';
  case '\\frac{1}{f}':return '\\frac{1}{'+n(q.f)+'}';
  case '2\\pi f':return '2\\pi\\times '+n(q.f);
  case '\\sqrt{-\\frac{a}{x}}':return '\\sqrt{-\\frac{'+n(q.a)+'}{'+n(q.x)+'}}';
  case '-\\omega^2 x':return '-\\left('+n(q.omega)+'\\right)^2\\times '+n(q.x);
  case '-\\frac{a}{\\omega^2}':return '-\\frac{'+n(q.a)+'}{\\left('+n(q.omega)+'\\right)^2}';
  default:return '0';
 }
}
