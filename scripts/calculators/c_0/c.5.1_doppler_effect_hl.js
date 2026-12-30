/* Pangram World | Copyright 2026 Paul S. Davis. All rights reserved. */
import {KEYS,PRESETS,NAMES,SYMBOLS,getUnits,speedOfAir,stationaryKey,parseNumber,solveSoundDoppler,formulaFor,substitutionFor} from './sound_doppler_core.js';
import {calculateSigFigs,formatToSigFigs,formatPlainNumber} from '../../utils/sig_fig_util.js';
import {appendWorkedLatex,buildWorkedLatex,latexNumber} from '../../utils/worked_latex.js';

const base=k=>k==='f'||k==='fp'?'Hz':'m/s';
const unitLatex=u=>({'m/s':'\\mathrm{m\\,s^{-1}}','km/h':'\\mathrm{km\\,h^{-1}}','km/s':'\\mathrm{km\\,s^{-1}}'}[u]||'\\mathrm{'+u+'}');
function display(value,figs,sci){
 if(sci)return value.toExponential((figs||8)-1);
 return figs?formatToSigFigs(value,figs):formatPlainNumber(value);
}
function inputPrecision(raw,factor){
 const normal=String(raw).trim().replace(/−/g,'-').replace(',','.');
 const sf=calculateSigFigs(normal),value=parseNumber(normal)*factor;
 let place;
 if(value!==0&&sf)place=10**(Math.floor(Math.log10(Math.abs(value)))-sf+1);
 else {const m=normal.match(/^[-+]?(\d*\.?\d*)(?:e([+-]?\d+))?$/i);place=factor*10**(Number(m?.[2]||0)-(m?.[1].split('.')[1]||'').length);}
 return {sf,place};
}
export function initialise(){
 const $=id=>document.getElementById(id);
 if(!$('hdMode'))return;
 const mode=$('hdMode'),preset=$('hdPreset'),temp=$('hdTemperature'),status=$('hdStatus'),worked=$('hdWorked'),sf=$('sigFigCheckbox'),sci=$('scientificNotationCheckbox');
 const controls=Object.fromEntries(KEYS.map(k=>[k,{input:$('hd-'+k),unit:$('hd-unit-'+k),note:$('hd-note-'+k),original:null,last:null}]));
 const factor=k=>getUnits(k)[controls[k].unit.value];
 function put(k,value){
  const t=controls[k];t.original=null;t.input.value=value==null?'':String(value);
 }
 function resetUnits(){
  for(const k of KEYS){
   const t=controls[k];t.unit.replaceChildren();
   for(const u of Object.keys(getUnits(k))){const opt=document.createElement('option');opt.value=opt.textContent=u;t.unit.append(opt);}
   t.unit.value=base(k);t.last=t.unit.value;
  }
 }
 for(const p of PRESETS){const opt=document.createElement('option');opt.value=p.id;opt.textContent=p.label+' ('+p.value+' m/s)';preset.append(opt);}
 function applyPreset(){
  const custom=preset.value==='custom',air=preset.value==='air-custom';
  $('hdTemperatureWrap').hidden=!air;
  controls.v.input.readOnly=!custom;
  if(custom){put('v',null);$('hdMediumNote').textContent='Enter your own wave speed, or leave it blank to solve for it.';return;}
  if(air){
   try{
    const t=parseNumber(temp.value);
    if(t< -50||t>100)throw Error('Choose a temperature from -50 to 100 °C.');
    const speed=Number(speedOfAir(t).toFixed(1));put('v',display(speed/factor('v'),0,false));
    controls.v.original={raw:controls.v.input.value,si:speed,p:inputPrecision(speed.toFixed(1),1)};
    $('hdMediumNote').textContent='Approximate dry-air speed: '+speed+' m/s. Temperature is in degrees Celsius.';
   }catch(e){put('v',null);$('hdMediumNote').textContent=e.message;}
   return;
  }
  const p=PRESETS.find(x=>x.id===preset.value);
  if(p){
   put('v',display(p.value/factor('v'),0,false));
   const t=controls.v;t.original={raw:t.input.value,si:p.value,p:inputPrecision(String(p.value),1)};
   $('hdMediumNote').textContent=p.label+': approximate wave speed '+p.value+' m/s. Actual values depend on medium conditions.';
  }
 }
 function updateMode(clear=true){
  const stationary=stationaryKey(mode.value);
  if(clear){put('fp',null);put('us',null);put('uo',null);}
  for(const k of ['us','uo']){
   const t=controls[k],fixed=k===stationary;
   t.input.disabled=t.unit.disabled=fixed;
   if(fixed)put(k,0);
  }
  $('hdModeHint').textContent=mode.value==='source'?'Observer is stationary. Enter any three of the four active quantities.':mode.value==='observer'?'Source is stationary. Enter any three of the four active quantities.':'Both velocities are independent. Enter any four of the five quantities.';
  $('hdEquation').textContent="f' = f × "+(mode.value==='source'?'v / (v − uₛ)':mode.value==='observer'?'(v + uₒ) / v':'(v + uₒ) / (v − uₛ)');
  const latex="f'="+formulaFor(mode.value,'fp');
  $('hdEquationLatex').textContent=latex;
  try{if(window.katex)window.katex.render(latex,$('hdEquation'),{displayMode:true,throwOnError:true});}catch{}
 }
 function motion(q){
  for(const k of ['us','uo']){
   const value=q[k],isSource=k==='us',toward=value>0;
   const arrow=value==null?'?':value===0?'•':isSource?(toward?'→':'←'):(toward?'←':'→');
   $('hd-'+k+'-arrow').textContent=arrow;
   $('hd-'+k+'-motion').textContent=value==null?'Unknown':value===0?'Stationary':display(Math.abs(value),0,false)+' m/s '+(toward?'towards':'away');
  }
  if(q.f==null||q.fp==null){$('hdShift').textContent='Enter known values to determine the frequency shift.';return;}
  const ratio=q.fp/q.f,delta=q.fp-q.f;
  $('hdShift').textContent=(Math.abs(delta)<=8*Number.EPSILON*q.f?'No frequency shift.':delta>0?'Higher observed frequency.':'Lower observed frequency.')+' Frequency ratio: '+display(ratio,0,false)+'. Shift: '+display(delta,0,false)+' Hz.';
 }
 function update(){
  worked.replaceChildren();
  for(const k of KEYS){const t=controls[k];t.input.placeholder='Leave blank to calculate';t.note.textContent='';t.input.classList.remove('border-primary');}
  motion({[stationaryKey(mode.value)]:0});
  status.className='mb-0';
  try{
   if(preset.value!=='custom'&&!controls.v.input.value)throw Error('Enter a valid air temperature or choose a wave-speed preset.');
   const known={},precision={};
   for(const k of KEYS){
    const t=controls[k];
    if(!t.input.value.trim())continue;
    if(t.original&&t.original.raw===t.input.value){known[k]=t.original.si;precision[k]=t.original.p;}
    else{known[k]=parseNumber(t.input.value)*factor(k);precision[k]=inputPrecision(t.input.value,factor(k));}
   }
   const result=solveSoundDoppler(mode.value,known),q=result.values;
   motion(q);
   const stationary=stationaryKey(mode.value);
   if(stationary)controls[stationary].note.textContent='Fixed at zero in this arrangement.';
   status.textContent=result.message;
   if(!result.complete)return;
   if(result.target){
    const k=result.target,t=controls[k],value=q[k];
    let figs=Math.min(15,...Object.entries(precision).filter(([id,p])=>id!==stationary&&p.sf>0).map(([id,p])=>p.sf));
    if(!Object.values(precision).some(p=>p.sf>0))figs=8;
    if(['v','us','uo'].includes(k)&&precision.f&&precision.fp&&q.f!==q.fp){
     const place=Math.max(precision.f.place,precision.fp.place);
     // A small difference between two measured frequencies loses significant figures.
     if(place>0)figs=Math.min(figs,Math.max(1,Math.floor(Math.log10(Math.abs(q.fp-q.f)/place)+1e-10)+1));
    }
    const selectedFigs=sf.checked?figs:0,converted=display(value/factor(k),selectedFigs,sci.checked),si=display(value,selectedFigs,sci.checked);
    t.input.placeholder=converted;t.input.classList.add('border-primary');t.note.textContent='Calculated: '+converted+' '+t.unit.value;
    const latex=buildWorkedLatex({symbol:SYMBOLS[k],formula:formulaFor(mode.value,k),substitution:substitutionFor(mode.value,k,q,n=>latexNumber(String(n),true)),result:si,unit:unitLatex(base(k)),conversions:t.unit.value===base(k)?[]:[{value:converted,unit:unitLatex(t.unit.value)}]});
    appendWorkedLatex(worked,latex,{title:NAMES[k]});
   }else appendWorkedLatex(worked,buildWorkedLatex({symbol:"f'",formula:formulaFor(mode.value,'fp'),substitution:substitutionFor(mode.value,'fp',q,n=>latexNumber(String(n),true)),result:display(q.f*((q.v+q.uo)/(q.v-q.us)),0,sci.checked),unit:unitLatex('Hz')}),{title:'Consistency check'});
  }catch(error){status.textContent=error.message;status.className='mb-0 text-danger';}
 }
 for(const k of KEYS){
  const t=controls[k];t.input.addEventListener('input',()=>{t.original=null;update();});
  t.unit.addEventListener('change',()=>{
   try{if(t.input.value.trim()){const old=getUnits(k)[t.last],si=t.original?.si??parseNumber(t.input.value)*old,p=t.original?.p??inputPrecision(t.input.value,old);t.input.value=String(Number((si/factor(k)).toPrecision(15)));t.original={raw:t.input.value,si,p};}}catch{}
   t.last=t.unit.value;update();
  });
 }
 preset.addEventListener('change',()=>{applyPreset();update();});temp.addEventListener('input',()=>{applyPreset();update();});
 mode.addEventListener('change',()=>{updateMode();update();});
 sf.addEventListener('change',update);sci.addEventListener('change',update);
 $('hdClear').addEventListener('click',()=>{for(const k of KEYS)if(k!=='v')put(k,null);if(preset.value==='custom')put('v',null);updateMode(false);update();});
 $('hdExample').addEventListener('click',()=>{resetUnits();preset.value='air20';applyPreset();put('f','800');put('fp',null);put('us',mode.value==='observer'?0:25);put('uo',mode.value==='source'?0:12);updateMode(false);update();});
 resetUnits();preset.value='air20';applyPreset();updateMode(false);update();
 // The initial module may run before KaTeX has loaded.
 window.addEventListener('load',()=>{updateMode(false);update();},{once:true});
}
