/* Pangram World | Copyright 2026 Paul S. Davis. All rights reserved. */
import {gravityByCode} from '../utils/gravity_presets.js';

export const TOPICS=Object.freeze({
  horizontal:'Everyday horizontal motion and transport',
  earth:'Vertical motion and free fall on Earth',
  worlds:'Gravity on other planets and moons',
  wow:'High-speed, engineering and space motion'
});
export const EQUATIONS=Object.freeze([
  {id:'velocity',text:'v = u + at',keys:['v','u','a','t']},
  {id:'displacement-u',text:'s = ut + 0.5at^2',keys:['s','u','a','t']},
  {id:'no-time',text:'v^2 = u^2 + 2as',keys:['v','u','a','s']},
  {id:'no-acceleration',text:'s = (u + v)t/2',keys:['s','u','v','t']},
  {id:'displacement-v',text:'s = vt - 0.5at^2',keys:['s','v','a','t']}
]);
const names={s:'displacement',u:'initial velocity',v:'final velocity',a:'acceleration',t:'elapsed time'};
const siUnit={s:'m',u:'m s^-1',v:'m s^-1',a:'m s^-2',t:'s'};
const pick=(xs,r)=>xs[Math.floor(r()*xs.length)];
const integer=(lo,hi,r)=>lo+Math.floor(r()*(hi-lo+1));
const between=(lo,hi,r,dp=1)=>Number((lo+(hi-lo)*r()).toFixed(dp));
function shuffle(list,r){const a=[...list];for(let i=a.length-1;i>0;i--){const j=integer(0,i,r);[a[i],a[j]]=[a[j],a[i]];}return a;}
const pretty=s=>String(s).replace(/e\+?(-?\d+)$/i,' x 10^$1');
const precise=x=>x===0?'0':pretty(String(Number(x.toPrecision(8))));
const final=x=>x===0?'0':pretty(x.toPrecision(3));
const measured=x=>x===0?'0':x.toPrecision(4);
function unitChoices(k,x,mixed,gravity=false){
  const base=[[siUnit[k],1]],abs=Math.abs(x);
  if(!mixed||abs===0)return base;
  if(k==='s'){
    if(abs>=100)base.push(['km',1000]);
    if(abs<=10)base.push(['cm',0.01]);
    if(abs<=1)base.push(['mm',0.001]);
  }else if(k==='u'||k==='v'){
    if(abs>=2)base.push(['km h^-1',1/3.6]);
    if(abs<=3)base.push(['cm s^-1',0.01]);
    if(abs>=300)base.push(['km s^-1',1000]);
  }else if(k==='a'){
    if(!gravity&&abs<=5)base.push(['cm s^-2',0.01]);
  }else if(k==='t'){
    if(abs>=12)base.push(['min',60]);
    if(abs<=2)base.push(['ms',0.001]);
  }
  return base;
}
function makeGiven(k,x,r,mixed,gravity=false){
  const [unit,factor]=pick(unitChoices(k,x,mixed,gravity),r);
  const raw=gravity&&k==='a'&&factor===1?x.toPrecision(Math.max(3,String(Math.abs(x)).replace(/[^0-9]/g,'').replace(/^0+/,'').length)):measured(x/factor),display=Number(raw);
  return {key:k,unit,factor,shown:pretty(raw),si:display*factor};
}
function output(k,x,r,mixed){
  const [unit,factor]=pick(unitChoices(k,x,mixed),r);
  return {key:k,unit,factor,si:x,display:x/factor,text:final(x/factor)+' '+unit};
}
const valueText=g=>g.shown+' '+g.unit;
function givenText(g){return 'the '+names[g.key]+' is '+valueText(g);}
function givensText(given){return given.map((g,i)=>(i===0?givenText(g).replace(/^the /,'The '):givenText(g))).join('; ')+'.';}
const toValues=given=>Object.fromEntries(given.map(g=>[g.key,g.si]));
const eps=1e-9;
function positiveRoot(A,B,C,endpoint){
  // Stable quadratic roots; only the root on the stated monotonic branch is valid.
  if(Math.abs(A)<eps){
    if(Math.abs(B)<eps)throw Error('Degenerate equation');
    const t=-C/B;if(t>0&&endpoint(t))return t;throw Error('No physical time');
  }
  const d=B*B-4*A*C;
  if(!(d>=0))throw Error('Negative discriminant');
  const q=-0.5*(B+(B>=0?1:-1)*Math.sqrt(d));
  const options=q===0?[-B/(2*A)]:[q/A,C/q];
  const roots=options.filter((x,i)=>Number.isFinite(x)&&x>0&&endpoint(x)&&options.findIndex(y=>Math.abs(y-x)<=1e-10*Math.max(1,Math.abs(x)))===i);
  if(roots.length!==1)throw Error('Ambiguous or invalid time');
  return roots[0];
}
function solve(eq,key,vals,dir){
  const {s,u,v,a,t}=vals;
  let x,expr,note='';
  switch(eq.id){
    case 'velocity':
      if(key==='v'){x=u+a*t;expr='u + a x t';}
      if(key==='u'){x=v-a*t;expr='v - a x t';}
      if(key==='a'){x=(v-u)/t;expr='(v - u) / t';}
      if(key==='t'){x=(v-u)/a;expr='(v - u) / a';}
      break;
    case 'displacement-u':
      if(key==='s'){x=u*t+0.5*a*t*t;expr='u x t + 0.5 x a x t^2';}
      if(key==='u'){x=(s-0.5*a*t*t)/t;expr='(s - 0.5 x a x t^2) / t';}
      if(key==='a'){x=2*(s-u*t)/(t*t);expr='2 x (s - u x t) / t^2';}
      if(key==='t'){
        x=positiveRoot(a/2,u,-s,z=>dir*u>=-eps&&dir*(u+a*z)>=-eps);
        expr='quadratic';note=quadraticWork(a/2,u,-s,x,'The velocity must retain the stated direction.');
      }
      break;
    case 'no-time':
      if(key==='s'){x=(v*v-u*u)/(2*a);expr='(v^2 - u^2) / (2 x a)';}
      if(key==='a'){x=(v*v-u*u)/(2*s);expr='(v^2 - u^2) / (2 x s)';}
      if(key==='v'){const rad=u*u+2*a*s;if(rad<0)throw Error('Invalid square root');x=dir*Math.sqrt(rad);expr=(dir<0?'-':'')+'sqrt(u^2 + 2 x a x s)';}
      if(key==='u'){const rad=v*v-2*a*s;if(rad<0)throw Error('Invalid square root');x=dir*Math.sqrt(rad);expr=(dir<0?'-':'')+'sqrt(v^2 - 2 x a x s)';}
      break;
    case 'no-acceleration':
      if(key==='s'){x=(u+v)*t/2;expr='(u + v) x t / 2';}
      if(key==='u'){x=2*s/t-v;expr='2 x s / t - v';}
      if(key==='v'){x=2*s/t-u;expr='2 x s / t - u';}
      if(key==='t'){x=2*s/(u+v);expr='2 x s / (u + v)';}
      break;
    case 'displacement-v':
      if(key==='s'){x=v*t-0.5*a*t*t;expr='v x t - 0.5 x a x t^2';}
      if(key==='v'){x=(s+0.5*a*t*t)/t;expr='(s + 0.5 x a x t^2) / t';}
      if(key==='a'){x=2*(v*t-s)/(t*t);expr='2 x (v x t - s) / t^2';}
      if(key==='t'){
        x=positiveRoot(-a/2,v,-s,z=>dir*v>=-eps&&dir*(v-a*z)>=-eps);
        expr='quadratic';note=quadraticWork(-a/2,v,-s,x,'The velocity must retain the stated direction.');
      }
      break;
  }
  if(!Number.isFinite(x))throw Error('Non-finite answer');
  if(key==='t'&&x<=0)throw Error('Non-positive elapsed time');
  if(['s','u','v'].includes(key)&&dir*x < -1e-7)throw Error('Wrong motion branch');
  const substitution=expr==='quadratic'?'':expr.replace(/\b[suvat]\b/g,m=>'('+precise(vals[m])+')');
  return {eq: eq.id, key, vals:{...vals}, x, work:eq.text+'. '+(note||key+' = '+expr+' = '+substitution+' = '+precise(x)+' '+siUnit[key]+'.')};
}
function quadraticWork(A,B,C,x,note){
  return 'Rearrange to A t^2 + B t + C = 0, with A = '+precise(A)+', B = '+precise(B)+', C = '+precise(C)+
   '. Use t = (-B +/- sqrt(B^2 - 4AC))/(2A). '+note+' Select t = '+precise(x)+' s (positive time, no reversal).';
}
function completeState(known,dir,required=null){
  const missing=Object.keys(names).filter(k=>!(k in known));
  if(missing.length!==1)throw Error('Expected exactly one missing quantity');
  const key=missing[0];
  const eq=EQUATIONS.find(e=>e.keys.includes(key)&&(!required||e.keys.includes(required))&&e.keys.every(k=>k===key||k in known));
  if(!eq)throw Error('No second equation');
  const q=solve(eq,key,Object.fromEntries(eq.keys.filter(k=>k!==key).map(k=>[k,known[k]])),dir);
  return {step:q,state:{...known,[key]:q.x}};
}
function close(a,b,tol=1e-7){return Math.abs(a-b)<=tol*Math.max(1,Math.abs(a),Math.abs(b));}
function validateState(s,dir){
  return Object.values(s).every(Number.isFinite)&&s.t>0&&Math.abs(s.a)>1e-5&&
   dir*s.u>=-1e-7&&dir*s.v>=-1e-7&&dir*s.s>0&&
   close(s.v,s.u+s.a*s.t)&&close(s.s,s.u*s.t+0.5*s.a*s.t*s.t);
}
function state(u,a,t){return {u,a,t,v:u+a*t,s:u*t+0.5*a*t*t};}

// Each range is a model of a short, uniformly accelerated interval, not a whole journey.
const HORIZONTAL=[
  {name:'car-accel',text:'A car speeds up along a straight road.',u:[5,20],a:[0.8,2.8],t:[2,6],max:38},
  {name:'car-brake',text:'A car brakes uniformly on a straight road.',u:[15,30],a:[-5,-2],t:[1,3],max:35},
  {name:'cyclist',text:'A cyclist accelerates along a straight cycle track.',u:[2,6],a:[0.3,1.3],t:[2,5],max:13},
  {name:'runner',text:'A sprinter accelerates along a straight track.',u:[1,4],a:[0.5,1.8],t:[1,3],max:10},
  {name:'tram',text:'An electric tram accelerates along a straight section of track.',u:[2,12],a:[0.3,0.9],t:[5,12],max:23},
  {name:'train-brake',text:'A passenger train slows on a straight section of track.',u:[15,35],a:[-1,-0.4],t:[5,15],max:40},
  {name:'trolley',text:'A dynamics trolley rolls along a straight laboratory track.',u:[0.2,0.8],a:[0.2,1.2],t:[0.4,1.4],max:2.5},
  {name:'skater',text:'A skater increases speed on a straight ice track.',u:[1,4],a:[0.3,1.2],t:[1,5],max:10},
  {name:'bus',text:'A bus slows uniformly along a straight road.',u:[9,17],a:[-2.5,-1],t:[1,3],max:20},
  {name:'scooter',text:'An electric scooter accelerates on a straight test track.',u:[1,3],a:[0.3,1.1],t:[1,4],max:7}
];
const WOW=[
  {name:'bullet-train',text:'A high-speed test train accelerates on a straight track.',u:[35,70],a:[0.25,0.8],t:[10,40],max:112},
  {name:'runway',text:'A passenger aircraft accelerates along a straight runway before take-off.',u:[15,35],a:[1.5,3],t:[8,17],max:85},
  {name:'test-sled',text:'An unmanned research sled accelerates along a straight test rail.',u:[10,40],a:[3,8],t:[2,8],max:105},
  {name:'racing',text:'A racing car accelerates along a closed straight circuit.',u:[12,35],a:[2,5],t:[3,7],max:70},
  {name:'probe',text:'A spacecraft performs an idealised straight-line engine burn in an inertial frame.',u:[120,900],a:[0.1,0.8],t:[20,120],max:1040},
  {name:'maglev',text:'An experimental maglev vehicle brakes uniformly on a straight test track.',u:[60,105],a:[-2,-0.8],t:[6,20],max:110},
  {name:'rocket',text:'An idealised research rocket accelerates vertically upwards during a short powered ascent.',u:[15,60],a:[6,18],t:[2,10],max:240,vertical:true}
];
const WORLD_CODES=['me','ve','ma','pl','mo','io','eu','ga','ca','ti','tr'];
export const WORLDS=Object.freeze(WORLD_CODES.map(c=>({name:gravityByCode[c][0],g:Number(gravityByCode[c][1])})));
const EARTH={name:'Earth',g:9.81};
function bodyFor(topic,r){return topic==='earth'?EARTH:pick(WORLDS,r);}
function bodyName(body){return body.name==='Moon'?'the Moon':body.name;}
function gravityIntro(body,unknownG=false){
  return unknownG?'In a near-surface free-fall experiment at an undisclosed location,':'In a near-surface free-fall experiment on '+bodyName(body)+',';
}
function drawProfile(profile,r){
  const u=between(...profile.u,r,2),a=between(...profile.a,r,2),t=between(...profile.t,r,2);
  const motion=state(u,a,t);
  if(!(motion.v>0.15&&motion.v<=profile.max))throw Error('Outside realistic velocity range');
  return {title:profile.name,text:profile.text,dir:1,vertical:!!profile.vertical,motion,gravity:false,profile};
}
function contextFor(topic,eq,key,linked,r){
  if(topic==='horizontal'||topic==='wow')return drawProfile(pick(topic==='horizontal'?HORIZONTAL:WOW,r),r);
  const body=bodyFor(topic,r),g=body.g,omitted=Object.keys(names).find(k=>!eq.keys.includes(k));
  const requestsG=key==='a'||(linked&&omitted==='a');
  const requestsU=key==='u'||(linked&&omitted==='u');
  const upward=r()<0.45;
  let u,t,dir,description;
  if(upward){
    u=between(topic==='earth'?6:2,topic==='earth'?24:12,r,2);
    t=Number((u/g*between(0.18,0.82,r,3)).toFixed(4));dir=1;
    description=pick(topic==='earth'?['a tennis ball','a small test sphere','a juggling ball','a rubber ball']:['a rock sample','a small test mass','a sensor package','a test sphere'],r)+' moves vertically upwards after being thrown.';
  }else{
    dir=-1;u=!requestsU&&eq.keys.includes('u')&&r()<0.4?0:-between(0.5,topic==='earth'?7:4,r,2);
    t=between(topic==='earth'?0.45:0.8,topic==='earth'?2.8:4.5,r,2);
    const subject=pick(topic==='earth'?['a steel sphere','a test mass','a rubber ball','a small stone']:['a rock sample','a sealed test mass','a small sensor capsule','a test sphere'],r); description=subject+(u===0?' is released from rest.':' is travelling vertically downwards.');
  }
  // For a known zero velocity the physical root at the initial point is not ambiguous.
  const text=gravityIntro(body,requestsG)+' '+description+' Ignore air resistance.';
  return {title:body.name+(upward?'-up':'-down'),text,dir,vertical:true,gravity:true,body,motion:state(u,-g,t)};
}
function directionText(ctx){
  if(ctx.vertical)return 'Take upward as positive. '+(ctx.dir>0?'The object moves upward throughout the interval.':'The object moves downward throughout the interval (it may start from rest).');
  return 'Take forward as positive. Motion stays in the forward direction.';
}
function conversionText(given){
  const converted=given.filter(g=>g.factor!==1).map(g=>(g.label||g.key)+' = '+g.shown+(g.factor<1?' / '+precise(1/g.factor):' x '+precise(g.factor))+' = '+precise(g.si)+' '+siUnit[g.key]);
  return converted.length?'Convert to SI: '+converted.join('; ')+'. ':'';
}
function outputWork(out){
  return out.factor!==1?' Convert to '+out.unit+': '+precise(out.si)+(out.factor<1?' x '+precise(1/out.factor):' / '+precise(out.factor))+' = '+out.text+'.':' Final answer: '+out.text+'.';
}
function questionAsk(key,unit,label=''){return (label?label+' ':'')+'Calculate the '+names[key]+' in '+unit+'.';}
function buildGeneric(topic,eq,key,linked,mixed,hints,r){
  const ctx=contextFor(topic,eq,key,linked,r),raw=ctx.motion;
  const given=shuffle(eq.keys.filter(k=>k!==key).map(k=>makeGiven(k,raw[k],r,mixed,ctx.gravity&&k==='a')),r);
  const first=solve(eq,key,toValues(given),ctx.dir),known={...toValues(given),[key]:first.x};
  const {step:second,state:solved}=completeState(known,ctx.dir,linked?key:null);
  if(!validateState(solved,ctx.dir))throw Error('Inconsistent motion');
  // Rounding inputs must not change the physical scenario or create near-zero results.
  for(const k of Object.keys(names)){
    if(Math.abs(raw[k])>eps&&!close(solved[k],raw[k],0.008))throw Error('Rounded state too different');
  }
  if(ctx.profile&&solved.v>ctx.profile.max*1.001)throw Error('Velocity exceeds scenario bound');
  if(Math.abs(first.x)<1e-6||(linked&&Math.abs(second.x)<1e-6))throw Error('Trivial answer');
  const o1=output(key,first.x,r,mixed),o2=linked?output(second.key,second.x,r,mixed):null;
  let prompt=ctx.text+' '+directionText(ctx)+' Assume constant acceleration. '+givensText(given)+'\n'+questionAsk(key,o1.unit,linked?'(a)':'')+(hints?' Use '+eq.text+'.':'');
  if(linked)prompt+='\n'+questionAsk(second.key,o2.unit,'(b)')+(hints?' Use '+EQUATIONS.find(e=>e.id===second.eq).text+'.':'');
  const work1=(linked?'(a) ':'')+conversionText(given)+first.work+outputWork(o1);
  const work2=linked?'\n(b) Using the unrounded intermediate result, '+second.work+outputWork(o2):'';
  return {topic,kind:linked?'linked':'single',scenario:ctx.title,prompt,answer:linked?'(a) '+o1.text+'; (b) '+o2.text:o1.text,
   working:work1+work2,steps:linked?[first,second]:[first],outputs:linked?[o1,o2]:[o1],given,complete:solved,dir:ctx.dir,writingLines:linked?6:3};
}

const eqById=id=>EQUATIONS.find(e=>e.id===id);
const S=(id,key,vals,dir)=>solve(eqById(id),key,vals,dir);
function makePhaseQuestion(topic,kind,intro,given,first,second,o1,o2,partA,partB,hints,extraWork=''){
  const hint=step=>hints?' Use '+eqById(step.eq).text+'.':'';
  return {topic,kind:'two-stage',scenario:kind,prompt:intro+'\n(a) '+partA+' in '+o1.unit+'.'+hint(first)+'\n(b) '+partB+' in '+o2.unit+'.'+hint(second),
    answer:'(a) '+o1.text+'; (b) '+o2.text,
    working:'(a) '+conversionText(given)+first.work+outputWork(o1)+'\n(b) Use the unrounded result of (a). '+extraWork+second.work+outputWork(o2),
    steps:[first,second],outputs:[o1,o2],given,writingLines:6};
}
function twoPhase(topic,mixed,hints,r){
  if((topic==='earth'||topic==='worlds')&&r()<0.5){
    // Vertical ascent from a platform, then fall from the apex to a lower surface.
    const body=bodyFor(topic,r),h=between(1.2,topic==='earth'?12:7,r,2);
    const giv=[makeGiven('u',between(topic==='earth'?7:3,topic==='earth'?25:11,r,2),r,mixed),makeGiven('a',-body.g,r,mixed,true),makeGiven('s',h,r,mixed)];
    const [launch,gravity,height]=giv; height.label='platform height';
    const first=S('no-time','s',{u:launch.si,v:0,a:gravity.si},1);
    const second=S('no-time','v',{u:0,a:gravity.si,s:-(height.si+first.x)},-1);
    const o1=output('s',first.x,r,mixed),o2=output('v',second.x,r,mixed);
    const intro='On '+bodyName(body)+', a ball is thrown vertically upwards from a platform '+valueText(height)+' above the surface with initial velocity '+valueText(launch)+'. Its acceleration is '+valueText(gravity)+'. Take upward as positive; neglect air resistance.';
    return makePhaseQuestion(topic,'throw-platform',intro,giv,first,second,o1,o2,'Calculate the maximum height gained above the platform','Calculate the velocity just before reaching the surface',hints,
      'At the highest point u = 0. Displacement to the surface = -(platform height + rise) = -('+precise(height.si)+' + '+precise(first.x)+') = '+precise(-(height.si+first.x))+' m. ');
  }
  if(topic==='earth'||topic==='worlds'){
    const body=bodyFor(topic,r),g=makeGiven('a',-body.g,r,mixed,true);
    const t1=makeGiven('t',between(0.6,topic==='earth'?2:3.5,r,2),r,mixed),t2=makeGiven('t',between(0.4,topic==='earth'?1.5:2.5,r,2),r,mixed);
    // Keep Earth falls short, and off-world experiments reasonably near the surface.
    t1.label='t1'; t2.label='t2'; const first=S('velocity','v',{u:0,a:g.si,t:t1.si},-1);
    const second=S('displacement-u','s',{u:first.x,a:g.si,t:t2.si},-1);
    const o1=output('v',first.x,r,mixed),o2=output('s',second.x,r,mixed);
    const intro='In a near-surface experiment on '+bodyName(body)+', a sample is released from rest and falls freely with acceleration '+valueText(g)+'. It falls for '+valueText(t1)+', then continues falling for a further '+valueText(t2)+' before reaching a catch surface. Take upward as positive; ignore air resistance.';
    return makePhaseQuestion(topic,'drop-intervals',intro,[g,t1,t2],first,second,o1,o2,'Calculate the velocity at the end of the first interval','Calculate the displacement during the second interval only',hints,'Initial velocity for the second interval = '+precise(first.x)+' m s^-1. ');
  }
  if(topic==='wow'&&r()<0.35){
    const u=makeGiven('u',between(15,50,r,2),r,mixed),a=makeGiven('a',between(6,16,r,2),r,mixed),t=makeGiven('t',between(2,7,r,2),r,mixed);
    const g=makeGiven('a',-EARTH.g,r,mixed,true); a.label='a1'; g.label='a2';
    const first=S('velocity','v',{u:u.si,a:a.si,t:t.si},1);
    const rise=r()<0.5,second=rise?S('no-time','s',{u:first.x,v:0,a:g.si},1):S('velocity','t',{u:first.x,v:0,a:g.si},1);
    const o1=output('v',first.x,r,mixed),o2=output(second.key,second.x,r,mixed);
    const intro='An idealised research rocket moves vertically upwards at '+valueText(u)+'. Its net acceleration remains '+valueText(a)+' for '+valueText(t)+', then the engine cuts off. After cutoff its acceleration is '+valueText(g)+'. Neglect air resistance and take upward as positive.';
    return makePhaseQuestion(topic,'rocket-cutoff',intro,[u,a,t,g],first,second,o1,o2,'Calculate the velocity at engine cutoff',rise?'Calculate the additional vertical displacement before the highest point':'Calculate the time from cutoff until the highest point',hints,'At the highest point v = 0. ');
  }
  const profiles=(topic==='wow'?WOW:HORIZONTAL).filter(p=>p.a[0]>0&&!p.vertical&&p.name!=='probe'&&p.name!=='runway'&&p.name!=='trolley');
  const ctx=drawProfile(pick(profiles,r),r),raw=ctx.motion;
  const u=makeGiven('u',raw.u,r,mixed),a=makeGiven('a',raw.a,r,mixed),t=makeGiven('t',raw.t,r,mixed);
  const first=S('velocity','v',{u:u.si,a:a.si,t:t.si},1);
  if(first.x>ctx.profile.max*1.001)throw Error('Velocity outside range');
  const bounds=ctx.title==='trolley'?[0.3,1.2]:ctx.title==='runner'||ctx.title==='skater'||ctx.title==='cyclist'||ctx.title==='scooter'?[0.6,2.1]:ctx.title==='tram'||ctx.title==='bullet-train'?[0.6,1.4]:[1.8,4.5];
  const b=makeGiven('a',-between(...bounds,r,2),r,mixed); a.label='a1'; b.label='a2';
  const findDistance=r()<0.6,second=findDistance?S('no-time','s',{u:first.x,v:0,a:b.si},1):S('velocity','t',{u:first.x,v:0,a:b.si},1);
  const o1=output('v',first.x,r,mixed),o2=output(second.key,second.x,r,mixed);
  const intro=ctx.text+' It begins at '+valueText(u)+' and accelerates at '+valueText(a)+' for '+valueText(t)+'. It then slows to rest with constant acceleration '+valueText(b)+'. Take forward as positive.';
  return makePhaseQuestion(topic,'accelerate-brake-'+ctx.title,intro,[u,a,t,b],first,second,o1,o2,'Calculate the velocity just before braking',findDistance?'Calculate the displacement during braking only':'Calculate the time taken to brake to rest',hints,'At rest v = 0. ');
}
export function generateKinematicsSheet(options,r=Math.random,id=null){
  const selected=Object.keys(TOPICS).filter(k=>options.topics.includes(k));
  const count=Number(options.count),mode=options.mode;
  if(!selected.length||![10,20,30].includes(count)||!['single','two','mixed'].includes(mode))throw Error('Choose at least one topic, a valid question count and question level.');
  const mixed=!!options.mixedUnits,hints=!!options.hints;
  // Balanced topic and level bags; equation and unknown choices cycle before repeating.
  const topics=[];while(topics.length<count)topics.push(...shuffle(selected,r));topics.length=count;
  const levels=mode==='mixed'?shuffle(Array.from({length:count},(_,i)=>i<count/2?'single':'two'),r):Array(count).fill(mode);
  let equationBag=[],unknownBags=new Map(),types=[];
  function nextGeneric(){
    if(!equationBag.length)equationBag=shuffle(EQUATIONS,r);
    const eq=equationBag.pop();
    if(!(unknownBags.get(eq.id)?.length))unknownBags.set(eq.id,shuffle(eq.keys,r));
    return {eq,key:unknownBags.get(eq.id).pop()};
  }
  // Reserve at least five generic questions in each worksheet to cover all five
  // SUVAT relationships; alternate linked intervals and genuine two-stage motion.
  const twoIndices=levels.flatMap((l,i)=>l==='two'?[i]:[]); const stageIndices=new Set(shuffle(twoIndices,r).slice(0,Math.min(Math.floor(twoIndices.length/2),count-5)));
  for(let i=0;i<count;i++){
    const isTwo=levels[i]==='two';
    const stage=stageIndices.has(i);
    if(stage){types.push({topic:topics[i],stage:true});}
    else types.push({topic:topics[i],linked:isTwo,...nextGeneric()});
  }
  const qs=[],seen=new Set();
  for(const type of shuffle(types,r)){
    let q=null;
    for(let attempt=0;attempt<250;attempt++){
      try{
        const candidate=type.stage?twoPhase(type.topic,mixed,hints,r):buildGeneric(type.topic,type.eq,type.key,type.linked,mixed,hints,r);
        if(!seen.has(candidate.prompt)){q=candidate;break;}
      }catch(e){if(attempt===249)throw Error('Unable to build a valid '+TOPICS[type.topic]+' question: '+e.message);}
    }
    if(!q)throw Error('Unable to generate distinct valid questions.');
    seen.add(q.prompt);qs.push(q);
  }
  if(!id)id='PW-KIN-'+Array.from({length:8},()=>integer(0,15,r).toString(16)).join('').toUpperCase();
  return {id,selected,mode,mixedUnits:mixed,hints,questions:qs};
}
