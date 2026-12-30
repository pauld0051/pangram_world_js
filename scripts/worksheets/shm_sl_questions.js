/* Pangram World | Copyright 2026 Paul S. Davis. All rights reserved. */
import {KEYS,NAMES,BASE,UNITS,TAU,solveSHM} from '../calculators/c_0/shm_sl_core.js';
export const TOPICS=['period','restoring','linked','radians','concepts'];
const ascii=u=>u.replace(/²/g,'^2').replace(/µ/g,'u');
const num=n=>String(n).replace(/e\+?(-?\d+)/,' x 10^$1');
const out=n=>n===0?'0':n.toPrecision(3).replace(/e\+?(-?\d+)/,' x 10^$1');
const rounded=n=>Number(n.toPrecision(6));
const name=k=>({T:'period',f:'frequency',omega:'angular frequency',x:'signed displacement',a:'signed restoring acceleration'}[k]);
const symbol=k=>k==='omega'?'omega':k;
const contexts=[
 ['A mass on a horizontal spring undergoes simple harmonic motion.',.25,2.4,.01,.15],
 ['A vertical mass-spring system oscillates about its equilibrium position.',.4,2.8,.01,.12],
 ['A small-angle pendulum oscillates; displacement is measured along the arc and acceleration means the tangential component.',1.2,3.8,.008,.075],
 ['A floating laboratory buoy oscillates vertically in calm water, approximately in SHM.',1.4,5.5,.015,.15],
 ['The end of a flexible ruler vibrates in its fundamental mode, approximated as SHM.',.025,.18,.0005,.008],
 ['A point on a vibrating tuning fork undergoes approximately SHM.',.0019,.004,.00001,.00009],
 ['A laboratory oscillator moves along a horizontal track.',.35,3.5,.005,.12],
 ['A test rig models the small oscillations of a vehicle suspension.',.5,2,.005,.06],
 ['A small vibrating sensor moves approximately in SHM along one axis.',.008,.08,.00002,.001],
 ['A small cart oscillates between two springs on a low-friction track.',.4,3.8,.008,.1],
 ['A suspended instrument oscillates vertically about its equilibrium position.',.4,4,.003,.08],
 ['A point on an oscillating machine component undergoes idealised SHM.',.012,.12,.00005,.002]
];
function formulaText(step,q){
 const n=x=>x<0?'('+num(rounded(x))+')':num(rounded(x));
 switch(step.formula){
 case '\\frac{2\\pi}{\\omega}':return 'T = 2 pi / omega = 2 pi / '+n(q.omega);
 case '\\frac{\\omega}{2\\pi}':return 'f = omega / (2 pi) = '+n(q.omega)+' / (2 pi)';
 case '\\frac{1}{T}':return 'f = 1/T = 1 / '+n(q.T);
 case '\\frac{2\\pi}{T}':return 'omega = 2 pi / T = 2 pi / '+n(q.T);
 case '\\frac{1}{f}':return 'T = 1/f = 1 / '+n(q.f);
 case '2\\pi f':return 'omega = 2 pi f = 2 pi x '+n(q.f);
 case '\\sqrt{-\\frac{a}{x}}':return 'omega = sqrt(-a/x) = sqrt(-'+n(q.a)+' / '+n(q.x)+')';
 case '-\\omega^2 x':return 'a = -omega^2 x = -('+n(q.omega)+')^2 x '+n(q.x);
 case '-\\frac{a}{\\omega^2}':return 'x = -a/omega^2 = -'+n(q.a)+' / ('+n(q.omega)+')^2';
 default:return symbol(step.k)+' = 0 at equilibrium';
 }
}
const factorText=(k,u)=>k==='omega'&&u==='deg/s'?'pi/180':k==='omega'&&u==='rev/s'?'2 pi':k==='omega'&&u==='rev/min'?'2 pi/60':num(UNITS[k][u]);
export function generateSHMSheet({topics=['period','restoring','linked','radians'],count=10,mode='mixed',mixedUnits=true,hints=false,rng=Math.random}={}){
 topics=[...new Set(topics)];
 if(!topics.length||topics.some(t=>!TOPICS.includes(t))||![10,20,30].includes(count)||!['single','two','mixed'].includes(mode))throw Error('Choose a valid worksheet configuration.');
 const pick=a=>a[Math.floor(rng()*a.length)],rand=(a,b)=>a+(b-a)*rng(),int=(a,b)=>Math.floor(rand(a,b+1));
 const shuffled=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=int(0,i);[a[i],a[j]]=[a[j],a[i]];}return a;};
 const sequence=[];while(sequence.length<count)sequence.push(...shuffled(topics));
 const questions=[],seen=new Set();let attempts=0;
 function chooseUnit(k,value,forAnswer=false){
  if(!mixedUnits)return BASE[k];
  if(k==='T')return pick(value<.1?['s','ms']:['s','ms','s']);
  if(k==='f')return pick(value<1?['Hz','mHz','Hz']:value>500?['Hz','kHz']:['Hz','Hz']);
  if(k==='omega')return pick(['rad/s','rad/s','deg/s','rev/min']);
  if(k==='x')return pick(Math.abs(value)<.001?['m','mm','µm']:['m','cm','mm']);
  return pick(['m/s²','m/s²','cm/s²','mm/s²']);
 }
 function givenField(k,value,unit=chooseUnit(k,value)){
  const printed=rounded(value/UNITS[k][unit]);
  return {k,unit,printed,si:printed*UNITS[k][unit]};
 }
 function convertWork(g){return g.unit===BASE[g.k]?'':symbol(g.k)+' = '+num(g.printed)+' x '+factorText(g.k,g.unit)+' = '+num(rounded(g.si))+' '+ascii(BASE[g.k])+'. ';}
 function givenText(g){return 'The '+name(g.k)+' is '+num(g.printed)+' '+ascii(g.unit)+'. ';}
 function response(k,q,unit){return out(q[k]/UNITS[k][unit])+' '+ascii(unit);}
 function ask(k,unit){return 'Calculate the '+name(k)+' in '+ascii(unit)+'.';}
 function traced(result,targets,givens){
  const wanted=new Set(),byKey=Object.fromEntries(result.steps.map(st=>[st.k,st]));
  function visit(k){if(wanted.has(k))return;const st=byKey[k];if(st){for(const dep of st.deps)visit(dep);wanted.add(k);}}
  for(const k of targets)visit(k);
  return givens.map(convertWork).join('')+result.steps.filter(st=>wanted.has(st.k)).map(st=>formulaText(st,result.values)+' = '+out(result.values[st.k])+' '+ascii(BASE[st.k])+'. ').join('');
 }
 while(questions.length<count){
  if(++attempts>count*100)throw Error('Unable to generate enough distinct questions. Generate again.');
  const topic=sequence[questions.length],two=mode==='two'||(mode==='mixed'&&rng()<.5);
  const [context,tMin,tMax,xMin,xMax]=pick(contexts);
  const T=rounded(rand(tMin,tMax)),omega=TAU/T,f=1/T,x=rounded(rand(xMin,xMax))*pick([-1,1]),a=-omega*omega*x;
  const full={T,f,omega,x,a};
  let prompt=context+' ',answer='',working='',givens=[],targets=[],metadata={topic,two},prelude='',cyclesKnown=null;
  if(topic==='radians'){
   const unit=pick(['deg/s','rev/s','rev/min']),g=givenField('omega',omega,unit);
   prompt+='The angular frequency is '+num(g.printed)+' '+ascii(unit)+'. '+(two?'(a) ':'')+'Convert it to rad/s.';
   answer=(two?'(a) ':'')+out(g.si)+' rad/s';working=convertWork(g)+'Use rad/s in a = -omega^2 x and T = 2 pi/omega.';
   if(two){
    if(rng()<.5){prompt+=' (b) Must the calculator be in radian mode to evaluate a = -omega^2 x once omega is in rad/s?';answer+='; (b) No.';working+=' No trigonometric function is used; DEG/RAD mode does not change arithmetic.';}
    else{prompt+=' (b) In later SHM work, which calculator angle mode should be used for cos(omega t) if omega t is in radians?';answer+='; (b) RAD mode.';working+=' A trigonometric function is being evaluated with a radian argument.';}
   }
   if(hints)prompt+=' Hint: one revolution is 2 pi radians or 360 degrees.';
   metadata={...metadata,known:{omega:g.si},targets:['omega']};
  }else if(topic==='concepts'){
   const side=pick([-1,0,1]),value=side*rounded(Math.abs(x)),g=givenField('x',value);
   prompt+='At one instant its displacement from equilibrium is '+num(g.printed)+' '+ascii(g.unit)+'. '+(two?'(a) ':'')+'Is its restoring acceleration positive, negative or zero?';
   const direction=side===0?'Zero':side>0?'Negative':'Positive';
   answer=(two?'(a) ':'')+direction+'.';
   working='a = -omega^2 x. Since omega^2 is positive, acceleration is opposite in sign to displacement, or zero at equilibrium.';
   if(two){prompt+=' (b) If the angular frequency doubles at the same displacement, what happens to the magnitude of the acceleration?';answer+=' (b) '+(side===0?'It remains zero.':'It becomes four times as large.');working+=' Doubling omega multiplies omega^2 by four; at x = 0 the acceleration stays zero.';}
   if(hints)prompt+=' Hint: x is measured from equilibrium.';
   metadata={...metadata,known:{x:g.si},targets:[]};
  }else{
   if(topic==='period'){
    if(rng()<.24){
     const cycles=int(5,80),elapsed=rounded(T*cycles),elapsedUnit=mixedUnits&&elapsed<2?'ms':'s',printed=rounded(elapsed/UNITS.T[elapsedUnit]),seconds=printed*UNITS.T[elapsedUnit];
     prompt+='It completes '+cycles+' complete oscillations in '+num(printed)+' '+elapsedUnit+'. ';
     cyclesKnown={T:seconds/cycles};prelude='T = elapsed time / number of oscillations = '+num(seconds)+' / '+cycles+' = '+out(cyclesKnown.T)+' s. ';
     targets=two?['T',pick(['f','omega'])]:[pick(['T','f','omega'])];
    }else{
     const given=pick(['T','f','omega']);givens=[givenField(given,full[given])];
     const other=shuffled(['T','f','omega'].filter(k=>k!==given));targets=two?other:[other[0]];
    }
   }else if(topic==='restoring'){
    const target=pick(['a','x','omega']);
    if(target==='omega'){givens=[givenField('x',x),givenField('a',a)];targets=two?['omega',pick(['T','f'])]:['omega'];}
    else{
     const other=target==='a'?'x':'a';givens=[givenField('omega',omega),givenField(other,rng()<.08?0:full[other])];targets=[target];
    }
   }else{
    if(rng()<.7){
     const periodic=pick(['T','f']),given=pick(['a','x']),target=given==='a'?'x':'a';
     givens=[givenField(periodic,full[periodic]),givenField(given,full[given])];targets=two?['omega',target]:[target];
    }else{
     givens=[givenField('a',a),givenField('x',x)];
     const target=pick(['T','f']);targets=two?['omega',target]:[target];
    }
   }
   const known=cyclesKnown||Object.fromEntries(givens.map(g=>[g.k,g.si]));
   const result=solveSHM(known),q=result.values;
   if(targets.some(k=>q[k]==null))continue;
   prompt+=givens.map(givenText).join('');
   const outputs=targets.map(k=>({k,unit:chooseUnit(k,q[k],true)}));
   const twoDirection=two&&outputs.length===1;
   prompt+=outputs.map((o,i)=>(two?'('+String.fromCharCode(97+i)+') ':'')+ask(o.k,o.unit)).join(' ');
   answer=outputs.map((o,i)=>(two?'('+String.fromCharCode(97+i)+') ':'')+response(o.k,q,o.unit)).join('; ');
   // Only the necessary derived equations are shown in the answer key.
   working=prelude+traced(result,targets,givens);
   for(const o of outputs)if(o.unit!==BASE[o.k])working+='Convert '+name(o.k)+': '+num(rounded(q[o.k]))+' / ('+factorText(o.k,o.unit)+') = '+response(o.k,q,o.unit)+'. ';
   if(twoDirection){
    prompt+=' (b) State the direction of the restoring acceleration relative to equilibrium.';
    const dir=q.x===0?'Zero at equilibrium.':q.x<0?'Positive, towards equilibrium.':'Negative, towards equilibrium.';
    answer+='; (b) '+dir;working+='Acceleration is directed towards equilibrium whenever displacement is non-zero. At equilibrium it is zero.';
   }
   if(hints)prompt+=' Hint: '+(topic==='period'?'T = 1/f = 2 pi/omega.':'a = -omega^2 x; convert to SI units first.');
   metadata={...metadata,known,values:q,targets};
  }
  if(seen.has(prompt))continue;seen.add(prompt);
  questions.push({prompt,answer,working:working.trim(),writingLines:two?4:3,...metadata});
 }
 return {id:'PW-SHM-'+Math.random().toString(36).slice(2,10).toUpperCase(),mode,questions};
}
