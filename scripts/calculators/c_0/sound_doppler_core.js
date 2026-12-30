/* Pangram World | Copyright 2026 Paul S. Davis. All rights reserved. */
// Longitudinal, classical Doppler effect in a stationary medium.
// us > 0: source moves towards observer; uo > 0: observer moves towards source.
export const KEYS=['f','fp','v','us','uo'];
export const MODES=['source','observer','both'];
export const SYMBOLS={f:'f',fp:"f'",v:'v',us:'u_s',uo:'u_o'};
export const NAMES={f:'Emitted frequency',fp:'Observed frequency',v:'Wave speed',us:'Source velocity',uo:'Observer velocity'};
export const FREQUENCY_UNITS={Hz:1,kHz:1e3,MHz:1e6};
export const SPEED_UNITS={'m/s':1,'km/h':1/3.6,'km/s':1e3};
export const getUnits=k=>k==='f'||k==='fp'?FREQUENCY_UNITS:SPEED_UNITS;
export const speedOfAir=t=>331.3*Math.sqrt((273.15+t)/273.15);
export const PRESETS=[
 ...[-20,-10,0,10,15,20,25,30,40].map(t=>({id:'air'+t,label:'Air at '+t+' °C',value:Number(speedOfAir(t).toFixed(1)),medium:'air',temperature:t})),
 {id:'water',label:'Fresh water at 20 °C',value:1482,medium:'fresh water'},
 {id:'seawater',label:'Seawater (typical)',value:1500,medium:'seawater'},
 {id:'helium',label:'Helium at 20 °C',value:1007,medium:'helium'},
 {id:'co2',label:'Carbon dioxide at 20 °C',value:268,medium:'carbon dioxide'}
];
export const stationaryKey=mode=>mode==='source'?'uo':mode==='observer'?'us':null;
export function parseNumber(raw){
 const s=String(raw).trim().replace(/−/g,'-').replace(/,/g,'.');
 if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(s)||!Number.isFinite(Number(s)))throw Error('Enter a finite number using a decimal point, comma or e notation.');
 return Number(s);
}
export function solveSoundDoppler(mode,known){
 if(!MODES.includes(mode))throw Error('Choose a motion arrangement.');
 const q={};
 for(const k of KEYS)if(known[k]!=null)q[k]=known[k];
 const stationary=stationaryKey(mode);
 if(stationary){if(q[stationary]!=null&&q[stationary]!==0)throw Error('A stationary object must have zero velocity.');q[stationary]=0;}
 for(const k of KEYS)if(q[k]!=null){
  if(!Number.isFinite(q[k]))throw Error('All quantities must be finite.');
  if(['f','fp','v'].includes(k)&&q[k]<=0)throw Error(NAMES[k]+' must be greater than zero.');
 }
 function validateSpeeds(){
  if(q.v!=null)for(const k of ['us','uo'])if(q[k]!=null&&Math.abs(q[k])>=q.v)throw Error(NAMES[k]+' must have a magnitude below the wave speed for this subsonic model.');
 }
 validateSpeeds();
 const missing=KEYS.filter(k=>q[k]==null);
 if(missing.length>1)return {values:q,missing,complete:false,target:null,message:'Enter '+(missing.length-1)+' more independent known '+(missing.length===2?'quantity':'quantities')+' to determine a unique solution.'};
 let target=missing[0]??null;
 if(target){
  const {f,fp,v,us,uo}=q;
  let value;
  switch(target){
   case 'fp': value=f*((v+uo)/(v-us));break;
   case 'f': value=fp*((v-us)/(v+uo));break;
   case 'us': value=((fp-f)/fp)*v-(f/fp)*uo;break;
   case 'uo': value=((fp-f)/f)*v-(fp/f)*us;break;
   case 'v': {
    // When f' = f, v cancels: equal and opposite signed velocities
    // are necessary. Never return an arbitrary wave speed.
    if(fp===f){
     if(us===-uo)return {values:q,missing,complete:false,target:null,message:"There is no frequency shift, so wave speed cannot be determined. Enter a wave speed greater than both velocity magnitudes."};
     throw Error("Equal frequencies require the signed source and observer velocities to sum to zero.");
    }
    value=(us+(f/fp)*uo)/((fp-f)/fp);
    break;
   }
  }
  if(!Number.isFinite(value))throw Error('These inputs exceed the numerical range or do not determine a finite result.');
  if(['f','fp','v'].includes(target)&&value<=0)throw Error('These inputs imply a non-positive '+NAMES[target].toLowerCase()+'. Check the values and directions.');
  // Eliminate floating-point noise around exact stationary solutions.
  if((target==='us'||target==='uo')&&Math.abs(value)<8*Number.EPSILON*q.v)value=0;
  q[target]=value;
  validateSpeeds();
 }
 const expected=q.f*((q.v+q.uo)/(q.v-q.us));
 if(!Number.isFinite(expected)||expected<=0)throw Error('The predicted frequency is outside the numerical range.');
 if(Math.abs(expected-q.fp)>1e-9*Math.max(expected,q.fp))throw Error("The inputs are inconsistent with the Doppler equation. Leave the quantity to calculate blank; use unrounded values where possible.");
 return {values:q,missing:[],complete:true,target,message:target?'Calculated '+NAMES[target].toLowerCase()+'.':'All supplied values are consistent.'};
}
export function formulaFor(mode,target){
 const src=mode==='source',obs=mode==='observer';
 switch(target){
 case 'fp':return src?"f\\frac{v}{v-u_s}":obs?"f\\frac{v+u_o}{v}":"f\\frac{v+u_o}{v-u_s}";
 case 'f':return src?"f'\\frac{v-u_s}{v}":obs?"f'\\frac{v}{v+u_o}":"f'\\frac{v-u_s}{v+u_o}";
 case 'us':return src?"v-\\frac{fv}{f'}":"v-\\frac{f(v+u_o)}{f'}";
 case 'uo':return obs?"\\frac{f'v}{f}-v":"\\frac{f'(v-u_s)}{f}-v";
 case 'v':return src?"\\frac{f'u_s}{f'-f}":obs?"\\frac{fu_o}{f'-f}":"\\frac{f'u_s+fu_o}{f'-f}";
 }
}
export function substitutionFor(mode,target,q,n){
 const {f,fp,v,us,uo}=Object.fromEntries(KEYS.map(k=>[k,n(q[k])]));
 const frac=(a,b)=>'\\frac{'+a+'}{'+b+'}',mul='\\times ';
 const plus=mode==='source'?v:v+'+'+uo,minus=mode==='observer'?v:v+'-'+us;
 switch(target){
 case 'fp':return f+mul+frac(plus,minus);
 case 'f':return fp+mul+frac(minus,plus);
 case 'us':return v+'-'+frac(f+mul+'('+plus+')',fp);
 case 'uo':return frac(fp+mul+'('+minus+')',f)+'-'+v;
 case 'v':return frac(mode==='source'?fp+mul+us:mode==='observer'?f+mul+uo:fp+mul+us+'+'+f+mul+uo,fp+'-'+f);
 }
}
