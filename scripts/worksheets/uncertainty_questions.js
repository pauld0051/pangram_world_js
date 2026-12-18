/* Pangram World | Copyright 2026 Paul S. Davis. All rights reserved. */
import {formatToSigFigs} from '../utils/sig_fig_util.js';
export const TOPICS=Object.freeze({
 mixed:'Mixed topics',basics:'Absolute, fractional and percentage',add:'Addition and subtraction',mul:'Multiplication and division',powers:'Powers and roots',data:'Experimental data and instruments',applied:'Applied physics and combined operations'
});
const groups={
 basics:['percent','fraction','absolute','fromFraction','fromPercent','percentFromBounds'],
 add:['sum','difference','three'],
 mul:['productPercent','quotientPercent','area','speed','constant','quotientAbsolute'],
 powers:['square','cube','squareRoot','cubeRoot','reciprocal','inverseSquare','sphere','sqrtAbsolute'],
 data:['mean','range','digital','analogue','meanUncertainty','report'],
 applied:['density','energy','cylinder','combinedSpeed','pendulum','pressure','power','resistance','resistivity']
};
const pick=(xs,r)=>xs[Math.floor(r()*xs.length)];
const int=(a,b,r)=>a+Math.floor(r()*(b-a+1));
const shuffle=(xs,r)=>{const a=[...xs];for(let i=a.length-1;i>0;i--){const j=int(0,i,r);[a[i],a[j]]=[a[j],a[i]];}return a;};
const clean=x=>Number(x.toPrecision(12));
const f=x=>String(clean(x));
const work=x=>String(Number(x.toPrecision(7)));
const sf=x=>formatToSigFigs(clean(x),3).replace(/e\+?(-?\d+)$/,' × 10^$1');
const value=(x,u='')=>f(x)+(u?' '+u:'');
const answer=(x,u='')=>sf(x)+(u?' '+u:'');
const measurement=(x,u,unit)=>'('+f(x)+' ± '+f(u)+') '+unit;
const names=[['length','cm'],['distance','m'],['mass','g'],['time','s'],['potential difference','V'],['current','mA'],['volume','mL'],['force','N'],['temperature interval','K']];
function template(kind,r){
 const a=int(100,950,r)/10,b=int(20,90,r)/10,c=int(5,30,r)/10;
 const ua=int(1,5,r)/10,ub=int(1,4,r)/100,uc=int(1,3,r)/100;
 const pa=int(2,12,r)/2,pb=int(2,10,r)/2,pc=int(1,10,r)/2;
 const [name,unit]=pick(names,r);
 const q=(prompt,result,u,working,meta={})=>({kind,prompt,answer:answer(result,u),working,result,unit:u,meta});
 const rel=(x,u)=>u/x;
 const ap=100*rel(a,ua);
 const fmtRel=(v,u)=>f(u)+' / '+f(v);
 const percStep=(n,v,m,w)=>f(Math.abs(n))+' × '+f(v)+'% + '+f(Math.abs(m))+' × '+f(w)+'%';
 switch(kind){
 case 'percent':
  return q('A measurement of '+name+' is '+measurement(a,ua,unit)+'. Calculate its percentage uncertainty.',ap,'%','Percentage uncertainty = 100 × ('+fmtRel(a,ua)+') = '+work(ap)+'%.',{a,ua});
 case 'fraction':
  return q('A measurement of '+name+' is '+measurement(a,ua,unit)+'. Calculate its fractional uncertainty.',rel(a,ua),'','Fractional uncertainty = '+fmtRel(a,ua)+' = '+work(rel(a,ua))+'.',{a,ua});
 case 'absolute':
  return q('A '+name+' of '+value(a,unit)+' has a percentage uncertainty of '+pa+'%. Calculate its absolute uncertainty in '+unit+'.',a*pa/100,unit,'Absolute uncertainty = '+f(a)+' × '+pa+' / 100 = '+work(a*pa/100)+' '+unit+'.',{a,pa});
 case 'fromFraction':{
  const fr=int(1,60,r)/1000;
  return q('The '+name+' is '+value(a,unit)+' with a fractional uncertainty of '+f(fr)+'. Calculate its absolute uncertainty in '+unit+'.',a*fr,unit,'Absolute uncertainty = '+f(a)+' × '+f(fr)+' = '+work(a*fr)+' '+unit+'.',{a,fr});
 }
 case 'fromPercent':
  return q('An absolute uncertainty of '+value(ua,unit)+' represents '+pa+'% of a measurement of '+name+'. Calculate the measurement in '+unit+'.',100*ua/pa,unit,'Measured value = '+f(ua)+' / ('+pa+' / 100) = '+work(100*ua/pa)+' '+unit+'.',{ua,pa});
 case 'percentFromBounds':
  return q('A measurement of '+name+' lies between '+value(a-ua,unit)+' and '+value(a+ua,unit)+'. Use the midpoint and half-width to calculate the percentage uncertainty.',ap,'%','Midpoint = ('+f(a-ua)+' + '+f(a+ua)+') / 2 = '+f(a)+' '+unit+'. Half-width = ('+f(a+ua)+' - '+f(a-ua)+') / 2 = '+f(ua)+' '+unit+'. Percentage = 100 × '+f(ua)+' / '+f(a)+'.',{a,ua});
 case 'sum':
 case 'difference':
 case 'three':{
  const isThree=kind==='three',minus=kind==='difference';
  const expr=measurement(a,ua,unit)+(minus?' minus ':' plus ')+measurement(b,ub,unit)+(isThree?' plus '+measurement(c,uc,unit):'');
  const u=ua+ub+(isThree?uc:0);
  return q('Calculate the absolute uncertainty in '+unit+' for '+expr+'.',u,unit,'For addition or subtraction, add absolute uncertainties: '+f(ua)+' + '+f(ub)+(isThree?' + '+f(uc):'')+' = '+work(u)+' '+unit+'.',{ua,ub,uc:isThree?uc:0});
 }
 case 'productPercent':
 case 'quotientPercent':
  return q('Two independent measured quantities with percentage uncertainties of '+pa+'% and '+pb+'% are '+(kind==='productPercent'?'multiplied':'divided')+'. Calculate the first-order percentage uncertainty in the result.',pa+pb,'%','Add the percentage uncertainties: '+pa+'% + '+pb+'% = '+f(pa+pb)+'%.',{pa,pb});
 case 'area':{
  const y=a*b,u=y*(rel(a,ua)+rel(b,ub));
  return q('A rectangular sheet measures '+measurement(a,ua,'cm')+' by '+measurement(b,ub,'cm')+'. Calculate the absolute uncertainty in its area in cm².',u,'cm²','Area = '+f(a)+' × '+f(b)+' = '+work(y)+' cm². Fractional uncertainty = '+fmtRel(a,ua)+' + '+fmtRel(b,ub)+'. Absolute uncertainty = '+work(y)+' × ('+fmtRel(a,ua)+' + '+fmtRel(b,ub)+').',{a,b,ua,ub});
 }
 case 'speed':
 case 'quotientAbsolute':{
  const y=a/b,u=y*(rel(a,ua)+rel(b,ub));
  const isSpeed=kind==='speed';
  const out=isSpeed?'m/s':'Ω', name=isSpeed?'average speed':'resistance';
  return q((isSpeed?'A distance of '+measurement(a,ua,'m')+' is travelled in '+measurement(b,ub,'s')+'.':'A potential difference of '+measurement(a,ua,'V')+' produces a current of '+measurement(b,ub,'A')+'.')+' Calculate the absolute uncertainty in '+name+' in '+out+'.',u,out,'Central value = '+f(a)+' / '+f(b)+' = '+work(y)+' '+out+'. Fractional uncertainty = '+fmtRel(a,ua)+' + '+fmtRel(b,ub)+'. Absolute uncertainty = central value × fractional uncertainty.',{a,b,ua,ub});
 }
 case 'constant':{
  const k=int(2,20,r),u=k*ua;
  return q('The '+name+' is '+measurement(a,ua,unit)+'. Multiply it by the exact number '+k+'. Calculate the resulting absolute uncertainty in '+unit+'.',u,unit,'An exact multiplier adds no relative uncertainty. Absolute uncertainty = '+k+' × '+f(ua)+' = '+work(u)+' '+unit+'.',{k,ua});
 }
 case 'square':case 'cube':case 'squareRoot':case 'cubeRoot':case 'reciprocal':case 'inverseSquare':{
  const [exp,label]={square:[2,'its square'],cube:[3,'its cube'],squareRoot:[0.5,'its square root'],cubeRoot:[1/3,'its cube root'],reciprocal:[-1,'its reciprocal'],inverseSquare:[-2,'its inverse square']}[kind];
  return q('A measured quantity has a percentage uncertainty of '+pa+'%. Calculate the percentage uncertainty in '+label+'.',Math.abs(exp)*pa,'%','Multiply percentage uncertainty by the magnitude of the exponent: '+(kind==='cubeRoot'?'(1/3)':f(Math.abs(exp)))+' × '+pa+'% = '+work(Math.abs(exp)*pa)+'%.',{exp,pa});
 }
 case 'sphere':
  return q('The radius of a sphere has a percentage uncertainty of '+pa+'%. Its volume is proportional to the cube of its radius. Calculate the percentage uncertainty in the volume.',3*pa,'%','Volume is proportional to radius³. Percentage uncertainty = 3 × '+pa+'% = '+f(3*pa)+'%.',{pa});
 case 'sqrtAbsolute':{
  const x=int(4,19,r),y=x*x,u=ua/(2*x);
  return q('A positive measured area is '+measurement(y,ua,'cm²')+'. Calculate the absolute uncertainty in its square root in cm using first-order propagation.',u,'cm','Square root = '+x+' cm. Fractional uncertainty in the square root = 0.5 × '+f(ua)+' / '+f(y)+'. Absolute uncertainty = '+x+' × (0.5 × '+f(ua)+' / '+f(y)+').',{x,y,ua});
 }
 case 'mean':case 'range':case 'meanUncertainty':case 'report':{
  const step=pick([0.01,0.02,0.05,0.1,0.2],r),mid=int(200,850,r)/10;
  const n=int(4,6,r),readings=shuffle(Array.from({length:n},()=>clean(mid+int(-5,5,r)*step)),r);
  // Guarantee a non-zero spread even for repeated identical draws.
  if(new Set(readings).size===1)readings[0]=clean(readings[0]+step);
  const mean=readings.reduce((sum,x)=>sum+x,0)/n,min=Math.min(...readings),max=Math.max(...readings),half=(max-min)/2;
  const intro='Repeated measurements of '+name+' ('+unit+'): '+readings.map(f).join(', ')+'. ';
  const mw='Mean = ('+readings.map(f).join(' + ')+') / '+n+' = '+work(mean)+' '+unit+'.';
  const hw='Half-range = ('+f(max)+' - '+f(min)+') / 2 = '+work(half)+' '+unit+'.';
  if(kind==='mean')return q(intro+'Calculate the arithmetic mean.',mean,unit,mw,{readings});
  if(kind==='range')return q(intro+'Estimate the absolute uncertainty using half the range.',half,unit,hw,{readings});
  if(kind==='meanUncertainty')return q(intro+'Using half-range as the absolute uncertainty, calculate the percentage uncertainty in the mean.',100*half/mean,'%',mw+' '+hw+' Percentage uncertainty = 100 × half-range / mean.',{readings});
  // Report the measured value, not just uncertainty. Explicit exception to
  // the general worksheet instruction to use 3 significant figures.
  const rounded=Number(formatToSigFigs(clean(half),1)),place=Math.floor(Math.log10(rounded)+1e-10);
  const scale=10**place,centre=clean(Math.round(Number((mean/scale).toPrecision(14)))*scale);
  const decimals=Math.max(0,-place),pair=centre.toFixed(decimals)+' ± '+rounded.toFixed(decimals)+' '+unit;
  return {kind,prompt:intro+'Report the mean ± half-range uncertainty. Round the uncertainty to 1 significant figure and the mean to the same decimal place.',answer:pair,working:mw+' '+hw+' Round the uncertainty first, then match the decimal places of the mean.',result:centre,unit,meta:{readings,rounded,place}};
 }
 case 'digital':case 'analogue':{
  const inst=kind==='digital'?pick([['digital balance','g',[0.001,0.01,0.1,1]],['digital thermometer','°C',[0.01,0.1,0.5,1]],['digital stopwatch','s',[0.001,0.01,0.1,1]],['digital voltmeter','V',[0.001,0.01,0.1]],['digital calliper','mm',[0.01,0.02,0.05,0.1]]],r):pick([['analogue ruler','mm',[0.5,1,2]],['analogue thermometer','°C',[0.5,1,2]],['analogue ammeter','A',[0.01,0.02,0.05,0.1,0.2]],['analogue voltmeter','V',[0.1,0.2,0.5,1]],['measuring cylinder','mL',[0.5,1,2,5]]],r);
  const increment=pick(inst[2],r);
  const div=kind==='digital'?1:2;
  return q('A '+inst[0]+' has a smallest '+(kind==='digital'?'display increment':'scale division')+' of '+value(increment,inst[1])+'. Use ± '+(div===1?'one increment':'half a division')+' to determine the absolute uncertainty.',increment/div,inst[1],'Absolute uncertainty = '+f(increment)+(div===2?' / 2':' × 1')+' = '+work(increment/div)+' '+inst[1]+'.',{increment,div});
 }
 case 'density':
  return q('Density = mass / volume. Mass has '+pa+'% uncertainty and volume has '+pb+'%. Calculate the percentage uncertainty in density.',pa+pb,'%','Add percentage uncertainties: '+pa+'% + '+pb+'% = '+f(pa+pb)+'%.',{pa,pb});
 case 'energy':
  return q('Kinetic energy = ½mv². Mass has '+pa+'% uncertainty and speed has '+pb+'%. Calculate the percentage uncertainty in kinetic energy.',pa+2*pb,'%','The factor ½ is exact. Percentage uncertainty = '+percStep(1,pa,2,pb)+' = '+f(pa+2*pb)+'%.',{pa,pb});
 case 'cylinder':
  return q('Cylinder volume = pi × r² × h. Radius has '+pa+'% uncertainty and height has '+pb+'%. Calculate the percentage uncertainty in volume.',2*pa+pb,'%','Pi is exact. Percentage uncertainty = '+percStep(2,pa,1,pb)+' = '+f(2*pa+pb)+'%.',{pa,pb});
 case 'pendulum':
  return q('For a simple pendulum at small angles, g = 4pi²L/T². Length has '+pa+'% uncertainty and period has '+pb+'%. Calculate the percentage uncertainty in g.',pa+2*pb,'%','4pi² is exact. Percentage uncertainty = '+percStep(1,pa,2,pb)+' = '+f(pa+2*pb)+'%.',{pa,pb});
 case 'pressure':
  return q('Pressure = force / area. Force has '+pa+'% uncertainty and area has '+pb+'%. Calculate the percentage uncertainty in pressure.',pa+pb,'%','Add percentage uncertainties: '+pa+'% + '+pb+'% = '+f(pa+pb)+'%.',{pa,pb});
 case 'power':
  return q('Electrical power P = I²R. Current has '+pa+'% uncertainty and resistance has '+pb+'%. Calculate the percentage uncertainty in power.',2*pa+pb,'%','Percentage uncertainty = '+percStep(2,pa,1,pb)+' = '+f(2*pa+pb)+'%.',{pa,pb});
 case 'resistance':
  return q('Electrical resistance R = V/I. Potential difference has '+pa+'% uncertainty and current has '+pb+'%. Calculate the percentage uncertainty in resistance.',pa+pb,'%','Add percentage uncertainties: '+pa+'% + '+pb+'% = '+f(pa+pb)+'%.',{pa,pb});
 case 'resistivity':
  return q('Resistivity = R × pi × r² / L. Resistance has '+pa+'% uncertainty, wire radius '+pb+'%, and length '+pc+'%. Calculate the percentage uncertainty in resistivity.',pa+2*pb+pc,'%','Pi is exact. Percentage uncertainty = '+pa+'% + 2 × '+pb+'% + '+pc+'% = '+f(pa+2*pb+pc)+'%.',{pa,pb,pc});
 case 'combinedSpeed':{
  const time=int(35,90,r)/10,ut=int(1,4,r)/100;
  const p=100*(ua+ub)/(a+b),qt=100*ut/time;
  return q('A runner covers '+measurement(a,ua,'m')+' then '+measurement(b,ub,'m')+' in a total time of '+measurement(time,ut,'s')+'. Calculate the percentage uncertainty in average speed.',p+qt,'%','Total distance = '+f(a+b)+' m; absolute uncertainty = '+f(ua+ub)+' m. Percentage uncertainty in speed = 100 × (('+f(ua+ub)+' / '+f(a+b)+') + ('+f(ut)+' / '+f(time)+')) = '+work(p+qt)+'%.',{a,b,ua,ub,time,ut});
 }
 default:throw Error('Unknown worksheet question type.');
 }
}
export function generateSheet(topic,count,r=Math.random,id='PW-UNC-'+Array.from({length:8},()=>int(0,15,r).toString(16)).join('').toUpperCase()){
 if(!Object.hasOwn(TOPICS,topic)||![10,20,30].includes(count))throw Error('Choose a valid topic and number of questions.');
 const questions=[],seen=new Set(),types=[];
 if(topic==='mixed'){
  // Balanced allocation, ordered by increasing complexity of the topic.
  const keys=Object.keys(groups),extra=new Set(shuffle(keys,r).slice(0,count%keys.length));
  for(const name of keys){
   const n=Math.floor(count/keys.length)+(extra.has(name)?1:0);
   let pool=[];for(let i=0;i<n;i++){if(!pool.length)pool=shuffle(groups[name],r);types.push(pool.pop());}
  }
 }else{
  let pool=[];for(let i=0;i<count;i++){if(!pool.length)pool=shuffle(groups[topic],r);types.push(pool.pop());}
 }
 for(const kind of types){
  let q;for(let i=0;i<100;i++){q=template(kind,r);if(!seen.has(q.prompt))break;}
  if(seen.has(q.prompt))throw Error('Unable to generate distinct questions.');
  seen.add(q.prompt);questions.push(q);
 }
 return {id,topic,questions};
}
