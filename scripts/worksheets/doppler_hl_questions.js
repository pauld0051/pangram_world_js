/* Pangram World | Copyright 2026 Paul S. Davis. All rights reserved. */
import {KEYS,MODES,PRESETS,NAMES,stationaryKey,solveSoundDoppler} from '../calculators/c_0/sound_doppler_core.js';
const round=(x,n=10)=>Number(x.toPrecision(n));
const answerNumber=x=>x===0?'0':x.toPrecision(3).replace(/e\+?(-?\d+)/,' x 10^$1');
const sceneAir=[
 ['A police siren','a pedestrian',12,40,1,6,400,1200],
 ['An ambulance siren','a cyclist',10,35,3,12,400,1500],
 ['A train horn','a maintenance worker',15,55,1,5,220,900],
 ['A horn on a car','a motorcyclist',8,30,8,35,300,700],
 ['A buzzer on a drone','a cyclist',5,20,3,10,500,3000],
 ['A whistle on a fast boat','a person on a second boat',4,18,3,16,450,2000],
 ['A buzzer carried by a runner','another runner',2,9,2,9,600,1800],
 ['A loudspeaker on a research trolley','a student on a second trolley',1,7,1,6,400,1600],
 ['A sound emitter on an aircraft','a listener in a second aircraft',40,100,35,110,350,2400],
 ['A horn on a tram','a moving car passenger',8,25,5,22,300,1000],
 ['A tone generator on a moving platform','a listener on a second platform',2,12,1,10,500,2500]
];
const sceneWater=[
 ['An underwater acoustic beacon on a research vessel','a hydrophone on a second vessel',2,14,2,14,8000,40000],
 ['A pinger carried by an underwater robot','a hydrophone on a moving submersible',1,5,1,6,10000,45000],
 ['An acoustic transmitter on a submarine','a receiver on a second submarine',3,12,2,12,4000,30000]
];
const sceneGas=[['A moving sound emitter in a laboratory tube','a moving microphone',1,6,1,6,300,1800]];
const textNum=x=>String(x).replace(/e\+?(-?\d+)/,' x 10^$1');
const directions=(value,k)=>value===0?(k==='us'?'stationary':'stationary'):value>0?'towards the other object':'away from the other object';
function equationText(mode,target,q){
 const {f,fp,v,us,uo}=q;
 const num=x=>x<0?'('+textNum(x)+')':textNum(x);
 const n=k=>num(q[k]),plus=mode==='source'?n('v'):n('v')+' + '+n('uo'),minus=mode==='observer'?n('v'):n('v')+' - '+n('us');
 const formula=target==='fp'?(mode==='source'?"f' = f v/(v-u_s)":mode==='observer'?"f' = f (v+u_o)/v":"f' = f (v+u_o)/(v-u_s)"):
 target==='f'?(mode==='source'?"f = f' (v-u_s)/v":mode==='observer'?"f = f' v/(v+u_o)":"f = f' (v-u_s)/(v+u_o)"):
 target==='us'?(mode==='source'?"u_s = v - f v/f'":"u_s = v - f(v+u_o)/f'"):
 target==='uo'?(mode==='observer'?"u_o = f'v/f - v":"u_o = f'(v-u_s)/f - v"):
 (mode==='source'?"v = f'u_s/(f'-f)":mode==='observer'?"v = f u_o/(f'-f)":"v = (f'u_s+f u_o)/(f'-f)");
 const sub=target==='fp'?n('f')+' x ('+plus+')/('+minus+')':
 target==='f'?n('fp')+' x ('+minus+')/('+plus+')':
 target==='us'?n('v')+' - '+n('f')+' x ('+plus+')/'+n('fp'):
 target==='uo'?n('fp')+' x ('+minus+')/'+n('f')+' - '+n('v'):
 '('+(mode==='source'?n('fp')+' x '+n('us'):mode==='observer'?n('f')+' x '+n('uo'):n('fp')+' x '+n('us')+' + '+n('f')+' x '+n('uo'))+')/('+n('fp')+' - '+n('f')+')';
 return formula+' = '+sub;
}
export function generateSoundDopplerSheet({topics=['source','observer'],count=10,mode='mixed',targetMode='mixed',mixedUnits=true,moreMedia=false,hints=false,rng=Math.random}={}){
 topics=[...new Set(topics)];
 if(!topics.length||topics.some(t=>!MODES.includes(t))||![10,20,30].includes(count)||!['single','two','mixed'].includes(mode)||!['mixed','forward','reverse'].includes(targetMode))throw Error('Choose a valid worksheet configuration.');
 const pick=a=>a[Math.floor(rng()*a.length)],rand=(a,b)=>a+Math.floor(rng()*(b-a+1));
 const shuffled=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=rand(0,i);[a[i],a[j]]=[a[j],a[i]];}return a;};
 const questions=[],seen=new Set(),targetQueues={};
 const sequence=[];while(sequence.length<count)sequence.push(...shuffled(topics));
 let attempts=0;
 while(questions.length<count){
  if(++attempts>count*100)throw Error('Unable to generate enough distinct questions. Generate again.');
  const arrangement=sequence[questions.length],stationary=stationaryKey(arrangement);
  const candidates=KEYS.filter(k=>k!==stationary&&(targetMode==='forward'?k==='fp':targetMode==='reverse'?k!=='fp':true));
  if(!targetQueues[arrangement]?.length)targetQueues[arrangement]=shuffled(candidates);
  const target=targetQueues[arrangement][0];
  const medium=moreMedia&&rng()<.28?pick(PRESETS.filter(p=>p.medium!=='air')):pick(PRESETS.filter(p=>p.medium==='air'));
  const [source,observer,sMin,sMax,oMin,oMax,fMin,fMax]=pick(medium.medium==='air'?sceneAir:medium.medium.includes('water')?sceneWater:sceneGas);
  const signed=(min,max)=>pick([-1,1])*rand(min*2,max*2)/2;
  const full={f:rand(Math.ceil(fMin/10),Math.floor(fMax/10))*10,v:medium.value,us:stationary==='us'?0:signed(sMin,sMax),uo:stationary==='uo'?0:signed(oMin,oMax)};
  if(Math.abs(full.us+full.uo)<.25&&target==='v')continue;
  full.fp=round(full.f*(full.v+full.uo)/(full.v-full.us),10);
  const known={...full};delete known[target];
  let result;try{result=solveSoundDoppler(arrangement,known);}catch{continue;}
  if(!result.complete)continue;
  const q=result.values;
  const two=mode==='two'||(mode==='mixed'&&rng()<.5);
  const frequencyUnit=mixedUnits&&rng()<.4?'kHz':'Hz',velocityUnit=mixedUnits&&rng()<.5?'km/h':'m/s';
  const unitFor=k=>k==='f'||k==='fp'?frequencyUnit:k==='v'?'m/s':velocityUnit;
  const scaleFor=u=>u==='kHz'?1e-3:u==='km/h'?3.6:1;
  const givenValue=k=>textNum(round(q[k]*scaleFor(unitFor(k)),12))+' '+unitFor(k);
  const givenSpeed=k=>textNum(round(Math.abs(q[k])*scaleFor(velocityUnit),12))+' '+velocityUnit+' '+directions(q[k],k);
  // Don't leak the wave speed through a named temperature if students must infer v.
  const mediumText=target==='v'?medium.medium:medium.medium==='air'?'air at '+medium.temperature+' degrees C':medium.label.replace(' °C',' degrees C');
  let prompt=source+' is heard by '+observer+' in '+mediumText+'. ';
  if(target!=='f')prompt+='The emitted frequency is '+givenValue('f')+'. ';
  if(target!=='fp')prompt+='The observed frequency is '+givenValue('fp')+'. ';
  if(target!=='v')prompt+='The sound speed is '+givenValue('v')+'. ';
  if(stationary==='us')prompt+='The source is stationary. ';
  else if(target!=='us')prompt+='The source moves at '+givenSpeed('us')+'. ';
  if(stationary==='uo')prompt+='The observer is stationary. ';
  else if(target!=='uo')prompt+='The observer moves at '+givenSpeed('uo')+'. ';
  prompt+=(two?'(a) ':'')+'Calculate the '+NAMES[target].toLowerCase()+' in '+unitFor(target)+(target==='us'||target==='uo'?', with direction':'')+'.';
  if(two)prompt+=' (b) Calculate the wavelength in the medium along the direction from source to observer (in m).';
  if(hints)prompt+=' Hint: use signed velocities; positive means towards the other object.';
  if(seen.has(prompt))continue;
  const value=q[target],output=value*scaleFor(unitFor(target));
  let answer=answerNumber(output)+' '+unitFor(target);
  if(target==='us'||target==='uo')answer+=' ('+directions(value,target)+')';
  const conversions=KEYS.filter(k=>k!==target&&k!==stationary&&unitFor(k)!==((k==='f'||k==='fp')?'Hz':'m/s')).map(k=>(k==='fp'?"f'":k==='us'?'u_s':k==='uo'?'u_o':k)+' = '+textNum(round(q[k],12))+' '+(k==='f'||k==='fp'?'Hz':'m/s'));
  let working=(conversions.length?'Convert to SI: '+conversions.join('; ')+'. ':'')+equationText(arrangement,target,q)+' = '+answerNumber(value)+' '+(target==='f'||target==='fp'?'Hz':'m/s')+'.';
  if(unitFor(target)!==((target==='f'||target==='fp')?'Hz':'m/s'))working+=' Convert: '+answerNumber(output)+' '+unitFor(target)+'.';
  if(two){const wavelength=(q.v-q.us)/q.f;answer='(a) '+answer+'; (b) '+answerNumber(wavelength)+' m';working+=" (b) Wavelength = (v - u_s)/f = ("+textNum(round(q.v,12))+' - ('+textNum(round(q.us,12))+'))/'+textNum(round(q.f,12))+' = '+answerNumber(wavelength)+' m.';}
  seen.add(prompt);targetQueues[arrangement].shift();
  questions.push({prompt,answer,working,writingLines:two?5:3,arrangement,target,known,values:q,two});
 }
 return {id:'PW-DHL-'+Math.random().toString(36).slice(2,10).toUpperCase(),mode,questions};
}
