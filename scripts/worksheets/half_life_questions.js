/* Pangram World | Copyright 2026 Paul S. Davis. All rights reserved. */
// Rounded physical half-lives for classroom calculations. Each value printed
// in a question is the value used by its answer key. Sources in page help.
export const ISOTOPES=Object.freeze([
 ['Oxygen-15',2.03,'min'],['Nitrogen-13',9.98,'min'],['Carbon-11',20.4,'min'],['Fluorine-18',109.8,'min'],
 ['Copper-62',9.74,'min'],['Gallium-68',68.0,'min'],['Rubidium-82',1.25,'min'],['Iodine-123',13.1,'h'],
 ['Technetium-99m',6.01,'h'],['Thallium-201',73.1,'h'],['Copper-64',12.7,'h'],['Iodine-124',4.14,'d'],['Iodine-131',8.02,'d'],
 ['Sodium-24',15.0,'h'],['Potassium-42',12.4,'h'],['Calcium-47',4.53,'d'],['Phosphorus-32',14.3,'d'],
 ['Sulfur-35',87.4,'d'],['Calcium-45',163,'d'],['Chromium-51',27.7,'d'],['Iron-59',44.5,'d'],
 ['Cobalt-57',271,'d'],['Cobalt-58',70.8,'d'],['Polonium-210',138.4,'d'],['Radon-222',3.823,'d'],
 ['Radon-220',55.0,'s'],['Radon-219',3.90,'s'],['Polonium-218',3.05,'min'],['Lead-212',10.64,'h'],
 ['Bismuth-212',60.6,'min'],['Radium-224',3.64,'d'],['Hydrogen-3',12.3,'y'],['Sodium-22',2.60,'y'],
 ['Carbon-14',5730,'y'],['Chlorine-36',301000,'y'],['Cobalt-60',5.27,'y'],['Strontium-90',29.1,'y'],
 ['Caesium-137',30.05,'y'],['Lead-210',22.23,'y'],['Radium-226',1600,'y'],['Radium-228',5.75,'y'],
 ['Thorium-228',1.913,'y'],['Potassium-40',1.2504e9,'y'],['Thorium-232',1.402e10,'y'],
 ['Uranium-238',4.468e9,'y'],['Americium-241',432.6,'y']
].map(Object.freeze));
const TIMES={s:1,min:60,h:3600,d:86400,y:31557600};
const UNITS={mass:{pg:1e-12,ng:1e-9,ug:1e-6,mg:1e-3,g:1,kg:1e3},
 moles:{fmol:1e-15,pmol:1e-12,nmol:1e-9,umol:1e-6,mmol:1e-3,mol:1},
 activity:{Bq:1,kBq:1e3,MBq:1e6},nuclei:{nuclei:1}};
const LABEL={mass:'mass of undecayed isotope',moles:'amount of undecayed isotope',activity:'activity',nuclei:'number of undecayed nuclei'};
export const MODES={basic:'Whole half-lives (foundation)',advanced:'Exponential decay and activity (higher level)',mixed:'Mixed foundation and higher level'};
const BASIC=['remaining','initial','time','half','percent'];
const ADVANCED=['remaining','initial','time','half','percent','lambda','fromLambda','activity','nuclei'];
const SF=x=>Number(x.toPrecision(3)), precise=x=>Number(x.toPrecision(13));
export function format(x,exact=false){
 const v=exact?precise(x):SF(x);
 if(!Number.isFinite(v))throw Error('Non-finite answer.');
 if(v===0)return exact?'0':'0.00';
 if(Math.abs(v)>=(exact?1e5:1e3)||Math.abs(v)<0.001){
  const [m,e]=v.toExponential(exact?12:2).split('e');
  return (exact?String(Number(m)):m)+' x 10^'+Number(e);
 }
 return exact?String(v):v.toPrecision(3);
}
const ulabel=u=>({ug:'ug',umol:'umol',y:'years'}[u]||u);
const val=(x,u,exact=false)=>format(x,exact)+(u?' '+ulabel(u):'');
const pick=(xs,r)=>xs[Math.floor(r()*xs.length)];
const integer=(lo,hi,r)=>lo+Math.floor(r()*(hi-lo+1));
const shuf=(arr,r)=>{const a=[...arr];for(let i=a.length-1;i>0;i--){const j=integer(0,i,r);[a[i],a[j]]=[a[j],a[i]];}return a;};
const timeOut=(u,r)=>pick([u,u,u,...Object.keys(TIMES).filter(v=>TIMES[v]<TIMES[u]&&TIMES[u]/TIMES[v]<=1440)],r);
function quantity(halfSeconds,r){
 const type=pick(Object.keys(UNITS),r);
 const units=UNITS[type], options=Object.keys(units);
 let choices=options;
 if(type==='mass')choices=halfSeconds<86400?['pg','ng']:halfSeconds<31557600*100?['pg','ng','ug']:halfSeconds<31557600*1e5?['ng','ug','mg']:['mg','g'];
 if(type==='moles')choices=halfSeconds<86400?['fmol','pmol']:halfSeconds<31557600*100?['fmol','pmol','nmol']:halfSeconds<31557600*1e5?['pmol','nmol','umol']:['umol','mmol','mol'];
 const u=pick(choices,r), i=options.indexOf(u), candidates=[u,u,...options.filter((x,j)=>Math.abs(i-j)===1)];
 const out=pick(candidates,r);
 let q=type==='nuclei'?integer(12,98,r)*10**integer(4,10,r):integer(12,96,r)/4;
 return {type,u,out,f:units[u],fo:units[out],q,label:LABEL[type]};
}
function make(kind,basic,iso,r){
 const [name,h,hu]=iso, nominal=h*TIMES[hu];
 const useLambda=!basic&&['remaining','initial','time','percent'].includes(kind)&&r()<.4;
 const shownLambda=SF(Math.LN2/nominal), H=useLambda?Math.LN2/shownLambda:nominal, tu=nominal>1e6*TIMES.y?'y':timeOut(hu,r), tf=TIMES[tu];
 const halfStatement=useLambda?name+' has a decay constant of '+val(shownLambda,'s^-1')+'. ':name+' has a half-life of '+val(h,hu,true)+'. ';
 const q=quantity(H,r), k=basic?integer(1,6,r):integer(5,59,r)/10;
 const quant=x=>basic?precise(x):SF(x);
 const t=quant(H*k/tf), ratio=2**(-t*tf/H), initial=quant(q.q*(basic?2**k:1));
 const other=q.out, conv=x=>x*q.f/q.fo;
 const remain=quant(conv(initial)*ratio);
 const n0=val(initial,q.u,basic), nt=val(remain,other,basic), tv=val(t,tu,basic);
 const ans=(prompt,value,unit,working,meta={})=>({kind,basic,prompt,answer:val(value,unit),working,value,unit,meta});
 const initialQ='The initial '+q.label+' is '+n0+'. ';
 const remainingQ='The remaining '+q.label+' is '+nt+'. ';
 const tQ='After '+tv+', ';
 const rate=Math.LN2/H;
 const workNumber=x=>format(Number(x.toPrecision(6)),true);
 const v=(x,u)=>val(Number(x.toPrecision(6)),u,true);
 const factor=(useLambda?'T1/2 = ln(2) / ('+val(shownLambda,'s^-1')+'). ':'')+'t/T1/2 = '+v(t,tu)+' / ('+v(H/tf,tu)+') = '+workNumber(t*tf/H)+'.';
 const convText=q.u===other?'':' Convert '+q.u+' to '+other+' (factor '+format(q.f/q.fo,true)+').';
 switch(kind){
 case 'remaining':{
  const a=conv(initial)*ratio;
  return ans(halfStatement+initialQ+'Calculate the remaining '+q.label+' after '+tv+'. Give your answer in '+ulabel(other)+'.',a,other,factor+convText+' Remaining = '+v(conv(initial),other)+' x 2^(-'+workNumber(t*tf/H)+').',{H,t:t*tf,initial:initial*q.f,output:q.fo});
 }
 case 'initial':{
  const a=remain*q.fo/q.f/ratio;
  return ans(halfStatement+tQ+'the '+q.label+' is '+nt+'. Calculate its initial value in '+ulabel(q.u)+'.',a,q.u,factor+(other===q.u?'':' Convert '+other+' to '+q.u+' (factor '+format(q.fo/q.f,true)+').')+' Initial = '+v(remain*q.fo/q.f,q.u)+' x 2^('+workNumber(t*tf/H)+').',{H,t:t*tf,remaining:remain*q.fo,output:q.f});
 }
 case 'time':{
  const r0=initial*q.f/(remain*q.fo), a=H*Math.log2(r0)/tf;
  return ans(halfStatement+initialQ+remainingQ+'How much time has elapsed? Give your answer in '+ulabel(tu)+'.',a,tu,(useLambda?'T1/2 = ln(2) / ('+val(shownLambda,'s^-1')+'). ':'')+'Initial/remaining (same units) = '+workNumber(r0)+'. '+(basic?'That is '+Math.round(Math.log2(r0))+' halvings. t = '+v(H/tf,tu)+' x '+Math.round(Math.log2(r0))+'.':'t = '+v(H/tf,tu)+' x log2('+workNumber(r0)+').'),{H,initial:initial*q.f,remaining:remain*q.fo,output:tf});
 }
 case 'half':{
  const r0=initial*q.f/(remain*q.fo), a=t/Math.log2(r0);
  return ans('An unidentified radioactive isotope has an initial '+q.label+' of '+n0+'. After '+tv+', its '+q.label+' is '+nt+'. Calculate the half-life in '+ulabel(tu)+'.',a,tu,'Initial/remaining (same units) = '+workNumber(r0)+'. '+(basic?'That is '+Math.round(Math.log2(r0))+' halvings. T1/2 = '+v(t,tu)+' / '+Math.round(Math.log2(r0))+'.':'T1/2 = '+v(t,tu)+' / log2('+workNumber(r0)+').'),{t:t*tf,initial:initial*q.f,remaining:remain*q.fo,output:tf});
 }
 case 'percent':{
  const decayed=r()<.5, a=100*(decayed?1-ratio:ratio);
  return ans(halfStatement+'What percentage of the initial nuclei have '+(decayed?'decayed':'not decayed')+' after '+tv+'?',a,'%',factor+' Percentage = 100 x '+(decayed?'(1 - 2^(-t/T1/2))':'2^(-t/T1/2)')+'.',{H,t:t*tf,decayed});
 }
 case 'lambda':
  return ans(halfStatement+'Calculate its decay constant in s^-1.',rate,'s^-1','T1/2 = '+v(H,'s')+'. lambda = ln(2) / ('+v(H,'s')+').',{H});
 case 'fromLambda':{
  const l=SF(rate);
  return ans('An unidentified isotope has a decay constant of '+val(l,'s^-1')+'. Calculate its half-life in '+ulabel(tu)+'.',Math.LN2/l/tf,tu,'T1/2 = ln(2) / ('+val(l,'s^-1')+')'+(tu==='s'?'.':'; convert seconds to '+ulabel(tu)+'.'),{lambda:l,output:tf});
 }
 case 'activity':{
  const N=SF(integer(12,98,r)*10**Math.max(3,Math.min(17,Math.floor(Math.log10(H))+3)));
  const au=pick(['Bq','kBq','MBq'],r), af=UNITS.activity[au];
  return ans(halfStatement+'A hypothetical sample contains '+val(N,'undecayed nuclei')+'. Calculate its activity in '+au+'.',rate*N/af,au,'lambda = ln(2) / ('+v(H,'s')+'). A = lambda x '+val(N,'nuclei')+(au==='Bq'?'.':'; convert Bq to '+au+'.'),{H,N,output:af});
 }
 case 'nuclei':{
  const au=pick(['Bq','kBq'],r), af=UNITS.activity[au], A=SF(integer(2,98,r)/10);
  return ans(halfStatement+'A hypothetical sample has an activity of '+val(A,au)+'. Calculate the expected number of undecayed nuclei.',A*af/rate,'nuclei','lambda = ln(2) / ('+v(H,'s')+'). N = '+v(A*af,'Bq')+' / lambda.',{H,A:A*af});
 }
 default:throw Error('Unknown question type.');
 }
}
export function generateSheet(mode,count,r=Math.random,id='PW-HL-'+Array.from({length:8},()=>integer(0,15,r).toString(16)).join('').toUpperCase()){
 if(!MODES[mode]||![10,20,30].includes(count))throw Error('Choose a valid worksheet size and level.');
 const questions=[],seen=new Set(),isos=shuf(ISOTOPES,r);
 const groups=mode==='mixed'?[['basic',Math.ceil(count/2)],['advanced',Math.floor(count/2)]]:[[mode,count]];
 for(const [level,n] of groups){
  let types=[];const basic=level==='basic';
  for(let i=0;i<n;i++){
   if(!types.length)types=shuf(basic?BASIC:ADVANCED,r);
   const kind=types.pop();
   let question;
   for(let tries=0;tries<50;tries++){
    question=make(kind,basic,isos[questions.length],r);
    if(!seen.has(question.prompt))break;
   }
   if(seen.has(question.prompt))throw Error('Could not generate distinct questions.');
   seen.add(question.prompt);questions.push(question);
  }
 }
 return {id,mode,questions};
}
