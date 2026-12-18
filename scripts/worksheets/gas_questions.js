/* Pangram World | Copyright 2026 Paul S. Davis. All rights reserved. */
import {formatToSigFigs} from '../utils/sig_fig_util.js';
export const R=8.31, NA=6.02e23;
export const LAWS=Object.freeze({
 ideal:{label:'Ideal gas law',eq:'PV = nRT',keys:['P','V','n','T'],left:['P','V'],right:['n','R','T']},
 boyle:{label:"Boyle's law",eq:'P1V1 = P2V2',keys:['P1','V1','P2','V2'],left:['P1','V1'],right:['P2','V2'],condition:'A fixed amount of ideal gas changes state at constant temperature.'},
 charles:{label:"Charles's law",eq:'V1/T1 = V2/T2',keys:['V1','T1','V2','T2'],left:['V1','T2'],right:['V2','T1'],condition:'A fixed amount of ideal gas changes state at constant pressure.'},
 gay:{label:"Gay-Lussac's law",eq:'P1/T1 = P2/T2',keys:['P1','T1','P2','T2'],left:['P1','T2'],right:['P2','T1'],condition:'A fixed amount of ideal gas changes temperature in a rigid sealed container.'},
 avogadro:{label:"Avogadro's law",eq:'V1/n1 = V2/n2',keys:['V1','n1','V2','n2'],left:['V1','n2'],right:['V2','n1'],condition:'An ideal gas changes amount and volume while its pressure and temperature remain constant.'},
 combined:{label:'Combined gas law',eq:'P1V1/T1 = P2V2/T2',keys:['P1','V1','T1','P2','V2','T2'],left:['P1','V1','T2'],right:['P2','V2','T1'],condition:'A fixed amount of ideal gas has two equilibrium states.'},
 pressure:{label:'Pressure, force and area',eq:'P = F/A',keys:['P','F','A'],left:['P','A'],right:['F']},
 particles:{label:'Particle number and amount',eq:'N = n NA',keys:['N','n'],left:['N'],right:['n','NA']}
});
// All conversion factors refer to SI. Celsius uses an additive offset.
const units={P:[['Pa',1],['kPa',1e3],['MPa',1e6],['bar',1e5]],V:[['m^3',1],['L',1e-3],['mL',1e-6],['cm^3',1e-6]],T:[['K',1],['°C',1,273.15]],n:[['mol',1],['mmol',1e-3]],N:[['particles',1]],F:[['N',1],['kN',1e3]],A:[['m^2',1],['cm^2',1e-4],['mm^2',1e-6]]};
const names={P:'absolute pressure',V:'volume',T:'temperature',n:'amount of substance',N:'number of particles',F:'normal force',A:'area'};
const pick=(xs,r)=>xs[Math.floor(r()*xs.length)],int=(a,b,r)=>a+Math.floor(r()*(b-a+1));
const shuffle=(xs,r)=>{const a=[...xs];for(let i=a.length-1;i>0;i--){const j=int(0,i,r);[a[i],a[j]]=[a[j],a[i]];}return a;};
const pretty=s=>String(s).replace(/e\+?(-?\d+)$/i,' x 10^$1');
const fmt=(x,n=3)=>pretty(formatToSigFigs(x,n));
const num=x=>pretty(String(Number(x.toPrecision(7))));
const base=k=>k[0],si=k=>units[base(k)][0][0];
const name=k=>(k.endsWith('1')?'initial ':k.endsWith('2')?'final ':'')+names[base(k)];
const out=(x,u)=>(x-(u[2]||0))/u[1];
const toSI=(x,u)=>x*u[1]+(u[2]||0);
function known(k,x,r){const u=pick(units[base(k)],r),d=out(x,u),raw=u[0]==='°C'?d.toFixed(1):formatToSigFigs(d,4);return {key:k,unit:u[0],factor:u[1],offset:u[2]||0,shown:pretty(raw),display:Number(raw),si:toSI(Number(raw),u)};}
function state(law,r){
 // Gas states are moderate and physically consistent before rounding displayed measurements.
 const P=int(85,300,r)*1000,V=int(20,800,r)*1e-5,T=int(260,450,r),n=P*V/(R*T);
 const factor=()=>pick([int(65,90,r),int(110,160,r)],r)/100; const t2=T+(r()<0.5?-1:1)*int(10,55,r),v2=V*factor(),n2=n*factor();
 switch(law){
  case 'ideal':return {P,V,n,T};
  case 'boyle':return {P1:P,V1:V,P2:P*V/v2,V2:v2};
  case 'charles':return {V1:V,T1:T,V2:V*t2/T,T2:t2};
  case 'gay':return {P1:P,T1:T,P2:P*t2/T,T2:t2};
  case 'avogadro':return {V1:V,n1:n,V2:V*n2/n,n2};
  case 'combined':return {P1:P,V1:V,T1:T,P2:P*V*t2/(T*v2),V2:v2,T2:t2};
  case 'particles':return {n,N:n*NA};
  case 'pressure':{const A=int(10,850,r)*1e-4,F=P*A;return {P,F,A};}
 }
 throw Error('Unknown gas law.');
}
function makeQuestion(law,unknown,r,labelLaw){
 const l=LAWS[law],s=state(law,r),given=l.keys.filter(k=>k!==unknown).map(k=>known(k,s[k],r));
 const values=Object.fromEntries(given.map(g=>[g.key,g.si]));Object.assign(values,{R,NA});
 const numerator=l.left.includes(unknown)?l.right:l.left,denominator=(l.left.includes(unknown)?l.left:l.right).filter(k=>k!==unknown);
 const product=ks=>ks.reduce((p,k)=>p*values[k],1),x=product(numerator)/product(denominator);
 const u=pick(units[base(unknown)],r),converted=out(x,u);
 const context=l.condition||(law==='ideal'?'An ideal gas is in equilibrium in a container.':law==='pressure'?'A uniform pressure produces a normal force on a flat surface; ignore forces from other sources.':'A sample consists of identical gas particles.');
 const givenText=given.map(g=>name(g.key)+' = '+g.shown+' '+g.unit).join('; ');
 const prompt=(labelLaw?l.label+'. ':'')+context+' Given '+givenText+'. Calculate the '+name(unknown)+(unknown==='N'?'':' in '+u[0])+'.';
 // Show the original relationship, rearrangement, SI substitution and conversion.
 const expr=ks=>ks.map(k=>k==='NA'?'NA':k).join(' x ')||'1';
 const substitution=ks=>ks.map(k=>num(values[k])).join(' x ')||'1';
 const unitsText=given.filter(g=>g.factor!==1||g.offset!==0).map(g=>g.key+' = '+num(g.si)+' '+si(g.key)).join('; ');
 let working=l.label+': '+l.eq+'. '+(unitsText?'Convert to SI: '+unitsText+'. ':'')+unknown+' = ('+expr(numerator)+') / ('+expr(denominator)+') = ('+substitution(numerator)+') / ('+substitution(denominator)+') = '+num(x)+' '+si(unknown)+'.';
 if(u[1]!==1||u[2])working+=' Convert to '+u[0]+': '+num(x)+(u[2]?' - 273.15':' / '+num(u[1]))+' = '+num(converted)+' '+u[0]+'.';
 return {law,unknown,prompt,answer:fmt(converted)+' '+u[0],working,given,resultSI:x,output:{unit:u[0],factor:u[1],offset:u[2]||0,value:converted}};
}
export function generateGasSheet(selection,count,labelLaw=false,r=Math.random,id='PW-GAS-'+Array.from({length:8},()=>int(0,15,r).toString(16)).join('').toUpperCase()){
 const selected=Object.keys(LAWS).filter(k=>selection.includes(k));
 if(!selected.length||![10,20,30].includes(count))throw Error('Choose at least one law and a valid number of questions.');
 const extra=new Set(shuffle(selected,r).slice(0,count%selected.length)),types=[];
 for(const law of selected){let pool=[];const n=Math.floor(count/selected.length)+(extra.has(law)?1:0);for(let i=0;i<n;i++){if(!pool.length)pool=shuffle(LAWS[law].keys,r);types.push([law,pool.pop()]);}}
 const questions=[],seen=new Set();
 for(const [law,key] of shuffle(types,r)){let q;for(let attempt=0;attempt<100;attempt++){q=makeQuestion(law,key,r,labelLaw);if(!seen.has(q.prompt))break;}if(seen.has(q.prompt))throw Error('Unable to generate distinct questions.');seen.add(q.prompt);questions.push(q);}
 return {id,selected,labelLaw,questions};
}

