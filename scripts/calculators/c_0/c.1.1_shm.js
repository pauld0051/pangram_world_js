/* Pangram World | Copyright 2026 Paul S. Davis. All rights reserved. */
import {KEYS,NAMES,SYMBOLS,BASE,UNITS,parseNumber,solveSHM,substitution} from './shm_sl_core.js';
import {calculateSigFigs,formatToSigFigs,formatPlainNumber} from '../../utils/sig_fig_util.js';
import {appendWorkedLatex,buildWorkedLatex,latexNumber} from '../../utils/worked_latex.js';

const unitLatex=u=>({'m/s²':'\\mathrm{m\\,s^{-2}}','cm/s²':'\\mathrm{cm\\,s^{-2}}','mm/s²':'\\mathrm{mm\\,s^{-2}}','km/s²':'\\mathrm{km\\,s^{-2}}','km/h/s':'\\mathrm{km\\,h^{-1}\\,s^{-1}}','rad/s':'\\mathrm{rad\\,s^{-1}}','mrad/s':'\\mathrm{mrad\\,s^{-1}}','krad/s':'\\mathrm{krad\\,s^{-1}}','deg/s':'\\mathrm{deg\\,s^{-1}}','rev/s':'\\mathrm{rev\\,s^{-1}}','rev/min':'\\mathrm{rev\\,min^{-1}}','µs':'\\mu\\mathrm{s}','µm':'\\mu\\mathrm{m}'}[u]||'\\mathrm{'+u+'}');
function display(n,figs,sci){return sci?n.toExponential((figs||8)-1):figs?formatToSigFigs(n,figs):formatPlainNumber(n);}
function conversionFactor(k,unit){
 if(k==='omega'){
  if(unit==='deg/s')return '\\frac{\\pi}{180}';
  if(unit==='rev/s')return '2\\pi';
  if(unit==='rev/min')return '\\frac{2\\pi}{60}';
 }
 return latexNumber(String(UNITS[k][unit]),true);
}
export function initialise(){
 const $=id=>document.getElementById(id);
 if(!$('shmStatus'))return;
 const status=$('shmStatus'),worked=$('shmWorked'),sf=$('sigFigCheckbox'),sci=$('scientificNotationCheckbox');
 const controls=Object.fromEntries(KEYS.map(k=>[k,{input:$('shm-'+k),unit:$('shm-unit-'+k),note:$('shm-note-'+k),original:null,last:null}]));
 const factor=k=>UNITS[k][controls[k].unit.value];
 function put(k,value){const t=controls[k];t.original=null;t.input.value=value==null?'':String(value);}
 function setup(){
  for(const k of KEYS){const t=controls[k];t.unit.replaceChildren();
   for(const u of Object.keys(UNITS[k])){const option=document.createElement('option');option.value=option.textContent=u;t.unit.append(option);}
   t.unit.value=BASE[k];t.last=BASE[k];put(k,null);
  }
 }
 function updateMotion(q){
  for(const i of ['left','centre','right'])$('shmMotion-'+i).classList.remove('bg-primary-subtle','border-primary');
  const msg=$('shmMotionText'),arrow=$('shmMotionArrow');
  arrow.textContent='?';
  if(q.x==null){msg.textContent='Enter displacement or enough known quantities to find it.';return;}
  const side=q.x<0?'left':q.x>0?'right':'centre';
  $('shmMotion-'+side).classList.add('bg-primary-subtle','border-primary');
  if(q.x===0){arrow.textContent='•';msg.textContent='At equilibrium: displacement and restoring acceleration are zero. The object can still be moving.';}
  else {
   arrow.textContent=q.x<0?'→':'←';
   msg.textContent=q.x<0?'Negative displacement: restoring acceleration points in the positive direction, towards equilibrium.':'Positive displacement: restoring acceleration points in the negative direction, towards equilibrium.';
  }
 }
 function update(){
  worked.replaceChildren();
  for(const k of KEYS){const t=controls[k];t.note.textContent='';t.input.placeholder='Leave blank to calculate';t.input.classList.remove('border-primary');}
  status.className='mb-0';updateMotion({});
  try{
   const known={},precision={};
   for(const k of KEYS){
    const t=controls[k],raw=t.input.value.trim();if(!raw)continue;
    if(t.original&&t.original.raw===t.input.value){known[k]=t.original.si;precision[k]=t.original.sf;}
    else{known[k]=parseNumber(raw)*factor(k);precision[k]=calculateSigFigs(raw.replace(/−/g,'-'))||0;}
   }
   const result=solveSHM(known),q=result.values;status.textContent=result.message;updateMotion(q);
   const fmt=(n,figs)=>display(n,sf.checked?figs:0,sci.checked);
   // Show the actual conversion, particularly degrees/revolutions to radians.
   for(const k of KEYS){
    const t=controls[k];if(known[k]==null||t.unit.value===BASE[k])continue;
    const raw=t.input.value.trim(),u=t.unit.value;
    const converted=fmt(known[k],precision[k]||0);
    const latex=buildWorkedLatex({symbol:SYMBOLS[k]+'_{\\rm SI}',formula:SYMBOLS[k]+'_{\\rm given}\\times '+conversionFactor(k,u),substitution:latexNumber(raw.replace(/−/g,'-'),true)+'\\times '+conversionFactor(k,u),result:converted,unit:unitLatex(BASE[k])});
    appendWorkedLatex(worked,latex,{title:'Convert '+NAMES[k].toLowerCase()+' to SI'});
   }
   for(const step of result.steps){
    const k=step.k,t=controls[k],figs=Math.min(15,...step.deps.map(d=>precision[d]).filter(n=>n>0));
    precision[k]=figs===15&&!step.deps.some(d=>precision[d]===15)?0:figs;
    const si=fmt(q[k],precision[k]),converted=fmt(q[k]/factor(k),precision[k]);
    t.input.placeholder=converted;t.input.classList.add('border-primary');t.note.textContent='Calculated: '+converted+' '+t.unit.value;
    const latex=buildWorkedLatex({symbol:SYMBOLS[k],formula:step.formula,substitution:substitution(step,q,n=>latexNumber(String(n),true)),result:si,unit:unitLatex(BASE[k]),conversions:t.unit.value===BASE[k]?[]:[{value:converted,unit:unitLatex(t.unit.value)}]});
    appendWorkedLatex(worked,latex,{title:NAMES[k]});
   }
   if(!result.steps.length&&result.complete){
    appendWorkedLatex(worked,buildWorkedLatex({symbol:'a',formula:'-\\omega^2x',substitution:'-\\left('+latexNumber(String(q.omega),true)+'\\right)^2\\times '+latexNumber(String(q.x),true),result:fmt(q.a,precision.a||0),unit:unitLatex(BASE.a)}),{title:'Acceleration consistency check'});
   }
  }catch(e){status.textContent=e.message;status.className='mb-0 text-danger';}
 }
 for(const k of KEYS){const t=controls[k];
  t.input.addEventListener('input',()=>{t.original=null;update();});
  t.unit.addEventListener('change',()=>{
   try{if(t.input.value.trim()){const old=UNITS[k][t.last],si=t.original?.si??parseNumber(t.input.value)*old,figs=t.original?.sf??(calculateSigFigs(t.input.value.replace(/−/g,'-'))||0);t.input.value=String(Number((si/factor(k)).toPrecision(15)));t.original={raw:t.input.value,si,sf:figs};}}catch{}
   t.last=t.unit.value;update();
  });
 }
 sf.addEventListener('change',update);sci.addEventListener('change',update);
 $('shmClear').addEventListener('click',()=>{for(const k of KEYS)put(k,null);update();});
 $('shmExample').addEventListener('click',()=>{setup();put('T','0.800');controls.x.unit.value=controls.x.last='cm';put('x','-4.00');update();});
 setup();update();
}
