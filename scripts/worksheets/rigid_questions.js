/* Pangram World | Copyright 2026 Paul S. Davis. All rights reserved. */
import {solveTorque,solveBeam,sinDeg} from '../calculators/a_0/rigid_core.js';
const pick=(arr,r)=>arr[Math.floor(r()*arr.length)];
const int=(lo,hi,r)=>lo+Math.floor(r()*(hi-lo+1));
const val=(lo,hi,step,r)=>Math.round(int(lo,hi,r)*step*10000)/10000;
const n=x=>Number(x.toPrecision(8)).toString().replace(/e\+?(-?\d+)$/,' x 10^$1');
const ans=x=>x===0?'0':x.toPrecision(3).replace(/e\+?(-?\d+)$/,' x 10^$1');
const g=9.81;
export const TOPICS={torque:'Single-force torque and angles',balance:'Seesaws, levers and balancing moments',reactions:'Bridges, beams and bicycle wheel reactions'};
function torqueQuestion(r,mixed,linked,hints){
 const context=pick(['A mechanic turns a spanner','A cyclist pushes on a pedal crank','A student pushes a door','A technician pulls on a lever','An engineer applies a force to a winch handle','A sailor pulls a tiller','A model robot applies a force to a rigid arm'],r);
 const F=val(15,240,1,r),distance=val(12,65,.01,r),theta=pick([20,25,30,35,40,45,50,55,60,65,70,75,80,90,110,120,135,150],r);
 const dir=pick(['clockwise','anticlockwise'],r),tau=F*distance*sinDeg(theta),k=pick(['tau','F','r','theta'],r);
 const dUnit=mixed?pick(['cm','mm','m'],r):'m',df=dUnit==='cm'?100:dUnit==='mm'?1000:1,fu=mixed&&r()<.4?'kN':'N',ff=fu==='kN'?1000:1;
 // Given torque rounded to 5 significant figures; solve using exactly that value.
 const tg=theta===90?F*distance:Number(tau.toPrecision(5));const given={F,r:distance,theta,tau:tg};delete given[k];
 const s=solveTorque(given);const label={tau:'torque magnitude',F:'force magnitude',r:'distance from pivot',theta:'possible angle(s) between the force and the arm'}[k];
 const input={tau:n(tg)+' N m',F:n(F/ff)+' '+fu,r:n(distance*df)+' '+dUnit,theta:theta+' degrees'};
 // When the angle is unknown, the direction does not determine the supplementary solution.
 const outUnit={tau:'N m',F:fu,r:dUnit,theta:'degrees'}[k],of={tau:1,F:1/ff,r:df,theta:1}[k];
 const givens=Object.keys(given).map(v=>({tau:'torque magnitude',F:'force magnitude',r:'pivot-to-force distance',theta:'angle between force and arm'}[v])+' = '+input[v]).join('; ');
 const prompt=context+'. The force produces a '+dir+' turning effect. '+givens+'.\n'+(linked?'(a) ':'')+'Calculate the '+label+' in '+outUnit+'.'+(hints?' Use tau = F r sin(theta).':'');
 const formula={tau:'tau = F r sin(theta) = '+n(F)+' x '+n(distance)+' x sin('+theta+' degrees)',F:'F = tau/[r sin(theta)] = '+n(tg)+'/['+n(distance)+' x sin('+theta+' degrees)]',r:'r = tau/[F sin(theta)] = '+n(tg)+'/['+n(F)+' x sin('+theta+' degrees)]',theta:'theta = arcsin(tau/(F r)) = arcsin('+n(tg)+'/('+n(F)+' x '+n(distance)+'))'}[k];
 let answer=s.values.map(x=>ans(x*of)+' '+outUnit).join(' or '),working='Use SI units. '+formula+'. '+(s.values.length===2?'The supplementary angle is 180 degrees minus the first angle. ':'')+'Answer: '+answer+'.';
 let p=prompt;
 if(linked){const f=k==='F'?s.values[0]:F,angle=k==='theta'?s.values[0]:theta;const perp=f*sinDeg(angle);p+='\n(b) Calculate the magnitude of the component of the force perpendicular to the arm in N.';answer='(a) '+answer+'; (b) '+ans(perp)+' N';working+='\n(b) F_perp = F sin(theta) = '+n(f)+' x sin('+n(angle)+' degrees) = '+ans(perp)+' N. The supplementary angle, if present, gives the same component.';}
 return {prompt:p,answer,working,writingLines:linked?5:3,topic:'torque'};
}
function balanceQuestion(r,mixed,linked,hints){
 const L=pick([2,3,4,5,6],r),a=L/2,d1=val(2,8,.1,r),d2=val(2,9,.1,r),x1=a-d1,x2=a+d2;
 const m1=val(15,70,1,r),m2=Number((m1*d1/d2).toPrecision(5)),askPos=r()<.5;
 const xUnit=mixed&&r()<.7?'cm':'m',factor=xUnit==='cm'?100:1,mUnit=mixed&&r()<.5?'g':'kg',mf=mUnit==='g'?1000:1;
 const scenario=pick(['A balanced seesaw','A light laboratory beam','A rigid balancing lever','A light plank on a fulcrum'],r);
 const s=solveBeam({L,a,loads:[{id:1,x:x1,f:-m1*g},{id:2,x:askPos?null:x2,f:askPos?-m2*g:null}]});
 const unknown=askPos?s.inferred.value:s.inferred.value/-g,unit=askPos?xUnit:mUnit,of=askPos?factor:mf;
 let prompt=scenario+' has length '+n(L*factor)+' '+xUnit+' and is supported at its centre. Ignore the beam mass. A '+n(m1*mf)+' '+mUnit+' mass hangs '+n(d1*factor)+' '+xUnit+' to the left of the pivot. '+(askPos?'A second mass of '+n(m2*mf)+' '+mUnit+' hangs to the right.':'A second mass hangs '+n(d2*factor)+' '+xUnit+' to the right of the pivot.')+' Take g = 9.81 N/kg.\n'+(linked?'(a) ':'')+'Calculate '+(askPos?'the position of the second mass measured from the LEFT END of the beam':'the second mass')+' in '+unit+'.'+(hints?' Balance clockwise and anticlockwise moments.':'');
 let answer=ans(unknown*of)+' '+unit;
 let working='Convert to m and kg. About the pivot: m1 g d1 = m2 g d2; g cancels. '+(askPos?'d2 = '+n(m1)+' x '+n(d1)+' / '+n(m2)+' = '+n(s.inferred.value-a)+' m. Position = '+n(a)+' + '+n(s.inferred.value-a)+' = '+n(unknown)+' m.':'m2 = '+n(m1)+' x '+n(d1)+' / '+n(d2)+' = '+n(unknown)+' kg.')+' Answer: '+answer+'.';
 if(linked){prompt+='\n(b) Calculate the upward reaction at the pivot in N.';answer='(a) '+answer+'; (b) '+ans(s.RA)+' N upward';working+='\n(b) R = (m1 + m2)g = '+n(m1)+' x 9.81 + '+n(-s.rows[1].f/g)+' x 9.81 = '+ans(s.RA)+' N upward.';}
 return {prompt,answer,working,writingLines:linked?5:3,topic:'balance'};
}
function reactionQuestion(r,mixed,linked,hints){
 const bicycle=r()<.4,L=bicycle?val(100,125,.01,r):int(6,22,r),x1=Number((L*pick([.35,.4,.45,.5,.55,.6,.65],r)).toFixed(3)),x2=Number((L*pick([.2,.3,.7,.8],r)).toFixed(3));
 const m1=bicycle?int(45,105,r):int(800,5500,r),m2=bicycle?int(8,19,r):int(250,2200,r);
 const factor=mixed&&r()<.6?100:1,unit=factor===100?'cm':'m',forceUnit=mixed&&!bicycle&&r()<.7?'kN':'N',ff=forceUnit==='kN'?1000:1;
 const s=solveBeam({L,a:0,b:L,loads:[{id:1,x:x1,f:-m1*g},{id:2,x:x2,f:-m2*g}]});
 const second=linked?'A':'B', askA=!linked&&r()<.5;
 let prompt=(bicycle?'A stationary bicycle and rider are modelled by two vertical weights. The back wheel is support A and the front wheel is support B.':'A stationary beam is supported at its two ends, A and B.')+' The separation is '+n(L*factor)+' '+unit+'. The masses '+n(m1)+' kg and '+n(m2)+' kg act at '+n(x1*factor)+' '+unit+' and '+n(x2*factor)+' '+unit+' from A, respectively. '+(bicycle?'These masses include the entire system.':'Neglect any other weight.')+' Take g = 9.81 N/kg.\n'+(linked?'(a) ':'')+'Find the upward reaction at '+(askA?'A':'B')+' in '+forceUnit+'.'+(hints?' Take moments about A.':'');
 const a=ans(s.RA/ff)+' '+forceUnit+' upward',b=ans(s.RB/ff)+' '+forceUnit+' upward';
 let answer=askA?a:b,working='Take moments about A: R_B x '+n(L)+' = ('+m1+' x 9.81 x '+n(x1)+') + ('+m2+' x 9.81 x '+n(x2)+'). R_B = '+n(s.RB)+' N.';
 if(linked||askA)working+='\nVertical balance: R_A = ('+m1+' + '+m2+') x 9.81 - '+n(s.RB)+' = '+n(s.RA)+' N.';
 if(linked){prompt+='\n(b) Find the upward reaction at A in '+forceUnit+'.';answer='(a) '+b+'; (b) '+a;}
 return {prompt,answer,working,writingLines:linked?6:4,topic:'reactions'};
}
export function generateRigidSheet({topics=Object.keys(TOPICS),count=10,mode='mixed',mixedUnits=true,hints=false,rng=Math.random}={}){
 if(![10,20,30].includes(count)||!['single','two','mixed'].includes(mode))throw Error('Choose a valid count and difficulty.');
 const selected=[...new Set(topics)].filter(k=>TOPICS[k]);if(!selected.length)throw Error('Select at least one topic.');
 const f={torque:torqueQuestion,balance:balanceQuestion,reactions:reactionQuestion},questions=[],seen=new Set();
 for(let i=0;i<count;i++){
  const topic=selected[i%selected.length],linked=mode==='two'||(mode==='mixed'&&rng()<.5);let q;
  for(let tries=0;tries<400;tries++){try{const next=f[topic](rng,mixedUnits,linked,hints);if(!seen.has(next.prompt)){q=next;break;}}catch{}}
  if(!q)throw Error('Could not generate enough distinct, physically valid questions.');
  seen.add(q.prompt);questions.push(q);
 }
 for(let i=questions.length-1;i>0;i--){const j=int(0,i,rng);[questions[i],questions[j]]=[questions[j],questions[i]];}
 return {id:'A4-'+Date.now().toString(36)+'-'+Math.floor(rng()*1e8).toString(36),selected,mode,questions};
}
