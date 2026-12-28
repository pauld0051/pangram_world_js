/* Pangram World | Copyright 2026 Paul S. Davis. All rights reserved. */
export const TOPICS=['wavelength','frequency'];
const C=299792458;
const fmt=n=>{if(n===0)return '0';const t=n.toPrecision(3);return t.replace(/e[+]?(-?\d+)/,' x 10^$1');};
const contexts={
 wavelength:[['an emission line from hydrogen in a nebula',656.28],['a sodium absorption line in a star',589.00],['an oxygen emission line from a galaxy',500.70],['a calcium line in a stellar spectrum',393.37],['an infrared line from a moving gas cloud',1083.0],['a hydrogen line from a distant galaxy',486.13]],
 frequency:[['a radio beacon on a spacecraft',2.45],['a radio signal from a satellite',8.4],['a microwave transmitter on a probe',32],['a radio telescope observing neutral hydrogen',1.42040575],['a tracking beacon on a lunar orbiter',2.2],['a radio beacon on a research spacecraft',5.8]]
};
function randomId(){return Math.random().toString(36).slice(2,10).toUpperCase();}
export function generateDopplerSheet({topics=TOPICS,count=10,mode='mixed',mixedUnits=true,hints=false,rng=Math.random}={}){
 if(![10,20,30].includes(count)||!['single','two','mixed'].includes(mode)||!topics.length||topics.some(t=>!TOPICS.includes(t)))throw Error('Choose a valid question count, format and topic.');
 const pick=a=>a[Math.floor(rng()*a.length)],rand=(a,b)=>a+(b-a)*rng();
 const questions=[],seen=new Set();let attempts=0;
 for(let i=0;i<count;){
  if(++attempts>count*100)throw Error('Could not generate enough unique questions. Try again.');
  const topic=topics[i%topics.length],wave=topic==='wavelength',s=wave?1:-1,[context,base]=pick(contexts[topic]);
  const unit=wave?(mixedUnits?pick(['nm','um','pm']):'nm'):(mixedUnits?pick(['GHz','MHz','Hz']):'GHz');
  const factor=wave?({nm:1,um:.001,pm:1000}[unit]):({GHz:1,MHz:1000,Hz:1e9}[unit]);
  const speedUnit=mixedUnits?pick(['km/s','m/s']):'km/s',speedFactor=speedUnit==='km/s'?1000:1;
  const r=Number((base*factor).toPrecision(8)),v=Number((pick([-1,1])*rand(5,2500)*1000/speedFactor).toPrecision(4));
  const beta=v*speedFactor/C;
  const o=Number((r*(1+s*beta)).toPrecision(9));
  const d=Number((o-r).toPrecision(7));
  const sym=wave?'wavelength':'frequency',delta='signed shift',eq=wave?'v = c x shift / rest':'v = -c x shift / rest';
  const num=n=>String(n),given=(n,u)=>num(n)+' '+u,out=(n,u)=>fmt(n)+' '+u,absolute=(n,u)=>n.toPrecision(7).replace(/e[+]?(-?\d+)/,' x 10^$1')+' '+u;
  const direction=vel=>vel>0?'Receding (redshift)':vel<0?'Approaching (blueshift)':'No shift';
  const type=Math.floor(rng()*6),two=mode==='two'||(mode==='mixed'&&rng()<.5);
  let prompt='For '+context+', ',answer='',working='',vel=v,shift=d,rest=r,obs=o;
  if(type===0){
   shift=o-r;vel=s*C*shift/r/speedFactor;
   prompt+='the rest '+sym+' is '+given(r,unit)+' and the observed '+sym+' is '+given(o,unit)+'. Find the signed radial velocity in '+speedUnit+'.';
   answer=out(vel,speedUnit);working='shift = '+num(o)+' - '+num(r)+' = '+out(shift,unit)+'; '+eq+' = '+out(vel,speedUnit)+'.';
  }else if(type===1){
   shift=s*r*beta;obs=r+shift;
   prompt+='the rest '+sym+' is '+given(r,unit)+' and radial velocity is '+given(v,speedUnit)+'. Find the observed '+sym+'.';
   answer=absolute(obs,unit);working='shift = '+(s===1?'':'-')+'rest x v/c = '+out(shift,unit)+'; observed = rest + shift = '+out(obs,unit)+'.';
  }else if(type===2){
   shift=s*r*beta;obs=r+shift;
   prompt+='the rest '+sym+' is '+given(r,unit)+' and radial velocity is '+given(v,speedUnit)+'. Find the signed '+sym+' shift.';
   answer=out(shift,unit);working='shift = '+(s===1?'':'-')+'rest x v/c = '+num(r)+' x '+(s*v*speedFactor)+' / 299792458 = '+answer+'.';
  }else if(type===3){
   rest=o/(1+s*beta);shift=o-rest;
   prompt+='the observed '+sym+' is '+given(o,unit)+' and radial velocity is '+given(v,speedUnit)+'. Find the rest '+sym+'.';
   answer=absolute(rest,unit);working='rest = observed / (1 '+(s===1?'+':'-')+' v/c) = '+num(o)+' / (1 '+(s===1?'+':'-')+' '+num(v*speedFactor)+'/299792458) = '+answer+'.';
  }else if(type===4){
   rest=d/(s*beta);obs=rest+d;
   prompt+='the signed '+sym+' shift is '+given(d,unit)+' and radial velocity is '+given(v,speedUnit)+'. Find the rest '+sym+'.';
   answer=absolute(rest,unit);working='rest = '+(s===1?'':'-')+'shift x c/v = '+num(s*d)+' x 299792458 / '+num(v*speedFactor)+' = '+answer+'.';
  }else{
   rest=o-d;vel=s*C*d/rest/speedFactor;
   prompt+='the observed '+sym+' is '+given(o,unit)+' and signed shift is '+given(d,unit)+'. Find radial velocity in '+speedUnit+'.';
   answer=out(vel,speedUnit);working='rest = observed - shift = '+out(rest,unit)+'; '+eq+' = '+answer+'.';
  }
  if(two){prompt+=' State whether the source approaches or recedes, and whether it is redshifted or blueshifted.';answer+='; '+direction(vel);working+=' The velocity is '+(vel>0?'positive, so the source recedes.':'negative, so the source approaches.');}
  if([1,3,4].includes(type))prompt+=' Give the rest or observed value to 7 significant figures.';
  if(hints)prompt+=' Hint: signed shift = observed - rest.';
  if(seen.has(prompt))continue;seen.add(prompt);questions.push({prompt,answer,working,writingLines:two?4:3});i++;
 }
 // Shuffle, preserving balanced topic coverage.
 for(let i=questions.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[questions[i],questions[j]]=[questions[j],questions[i]];}
 return {id:'PW-DOP-'+randomId(),mode,questions};
}
