/* Pangram World | Copyright 2026 Paul S. Davis. All rights reserved. */
export const sinDeg = a => a===0||a===180?0:Math.sin(a*Math.PI/180);
export const near = (a,b,scale=Math.max(Math.abs(a),Math.abs(b))) => Math.abs(a-b)<=1e-10*Math.max(scale,Number.MIN_VALUE);
const finite=(x,label)=>{if(!Number.isFinite(x))throw Error(label+' must be finite.');return x;};
export function solveTorque(known){
 const v={...known},keys=['tau','F','r','theta'];
 for(const k of keys)if(v[k]!=null){finite(v[k],k);if(v[k]<0||(k==='theta'&&v[k]>180))throw Error('Use non-negative magnitudes and an angle from 0 to 180 degrees.');}
 const missing=keys.filter(k=>v[k]==null);
 // A known zero multiplier determines zero torque without the other variables.
 if(v.F===0||v.r===0||v.theta===0||v.theta===180){
  if(v.tau!=null&&v.tau!==0)throw Error('These values must produce zero torque.');
  if(v.tau==null)return {key:'tau',values:[0],note:'Zero force, distance or perpendicular component gives zero torque.'};
 }
 if(missing.length>1)return {note:'Enter three independent known quantities; leave the unknown blank.'};
 if(!missing.length){
  const expected=v.F*v.r*sinDeg(v.theta);
  return {note:near(v.tau,expected)?'The supplied values are consistent.':'The supplied values do not satisfy the torque equation.',inconsistent:!near(v.tau,expected)};
 }
 const k=missing[0]; let values,denom;
 if(k==='tau')values=[v.F*v.r*sinDeg(v.theta)];
 if(k==='F'||k==='r'){
  denom=(k==='F'?v.r:v.F)*sinDeg(v.theta);
  if(denom===0)return {note:v.tau===0?'Zero torque does not determine this quantity.':'Nonzero torque is impossible with zero lever arm.',inconsistent:v.tau!==0};
  values=[v.tau/denom];
 }
 if(k==='theta'){
  denom=v.F*v.r;
  if(denom===0)return {note:v.tau===0?'Any angle is possible with a zero force or distance.':'Nonzero torque is impossible.',inconsistent:v.tau!==0};
  let s=v.tau/denom;
  if(s>1+1e-12)throw Error('The required torque exceeds F × r. No real angle exists.');
  const a=Math.asin(s>=1-1e-14?1:Math.min(1,s))*180/Math.PI;
  values=near(a,90)?[90]:[a,180-a];
 }
 values.forEach(n=>finite(n,'Result'));
 return {key:k,values,note:values.length===2?'Two possible angles have the same sine. Geometry determines which applies.':'Calculated from the three known quantities.'};
}
// Horizontal rigid beam, upward force positive, anticlockwise torque positive.
// All distances measured from left end; forces in N, positions in m.
export function solveBeam({L,a,b=null,loads}){
 finite(L,'Beam length');finite(a,'Support A position');
 if(!(L>0)||a<0||a>L)throw Error('A positive beam length and support within the beam are required.');
 if(b!==null){finite(b,'Support B position');if(!(b>a&&b<=L))throw Error('Support B must be to the right of A and within the beam.');}
 const rows=loads.map(q=>({...q})), missing=[];
 for(const q of rows){
  if(q.x==null)missing.push({q,k:'x'});else{finite(q.x,'Load position');if(q.x<0||q.x>L)throw Error('Load positions must lie along the beam.');}
  if(q.f==null)missing.push({q,k:'f'});else finite(q.f,'Load force');
 }
 if(b!==null&&missing.length)throw Error('For two supports, enter every load and its position.');
 if(missing.length>1)throw Error('For one pivot, leave at most one load force or position blank.');
 let inferred=null;
 if(missing.length){
  const {q,k}=missing[0],other=rows.filter(x=>x!==q).reduce((s,x)=>s+(x.x-a)*x.f,0);
  const divisor=k==='f'?q.x-a:q.f;
  if(divisor===0)throw Error('A zero force or a load at the pivot cannot determine the missing quantity.');
  q[k]=finite(k==='f'?-other/divisor:a-other/divisor,'Inferred quantity');
  if(q.k==='mass'&&q.f>0)throw Error('A hanging mass cannot supply an upward force. Use a signed force instead.');
  if(k==='x'&&(q.x<0||q.x>L))throw Error('The balancing position lies outside the beam.');
  inferred={id:q.id,key:k,value:q[k],other,divisor};
 }
 const moments=rows.map(q=>({...q,m:(q.x-a)*q.f}));
 const sumF=finite(rows.reduce((s,q)=>s+q.f,0),'Net applied force');
 const sumM=finite(moments.reduce((s,q)=>s+q.m,0),'Net applied torque');
 const RB=b===null?null:finite(-sumM/(b-a),'Reaction B');
 const RA=finite(-sumF-(RB??0),'Reaction A');
 const balanced=b!==null||near(sumM,0,moments.reduce((s,q)=>s+Math.abs(q.m),0));
 return {rows,moments,sumF,sumM,RA,RB,balanced,inferred};
}
