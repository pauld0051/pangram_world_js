/* Pangram World | Copyright 2026 Paul S. Davis. All rights reserved. */
import {calculateSigFigs} from '../../utils/sig_fig_util.js';
import {appendWorkedLatex, latexNumber} from '../../utils/worked_latex.js';

export const C=299792458;
export const fields=['rest','observed','shift','velocity'];
export const units={
 wavelength:{m:1,cm:1e-2,mm:1e-3,'µm':1e-6,nm:1e-9,pm:1e-12,'Å':1e-10},
 frequency:{Hz:1,kHz:1e3,MHz:1e6,GHz:1e9,THz:1e12},
 velocity:{'m/s':1,'km/s':1e3,'km/h':1/3.6,'% c':C/100}
};
export function parseNumber(raw){
 const s=String(raw).trim().replace(/−/g,'-').replace(/,/g,'.');
 if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(s)||!Number.isFinite(Number(s))) throw Error('Enter a finite number, using a decimal point, comma or e notation.');
 return Number(s);
}
export function solveDoppler(mode,known,c=C){
 if(!['wavelength','frequency'].includes(mode)||!Number.isFinite(c)||c<=0)throw Error('Invalid calculation mode.');
 const q={...known},s=mode==='wavelength'?1:-1;
 for(const k of fields)if(q[k]!=null){
  if(!Number.isFinite(q[k]))throw Error('All quantities must be finite.');
  if((k==='rest'||k==='observed')&&q[k]<=0)throw Error('Rest and observed values must be positive.');
  if(k==='velocity'&&Math.abs(q[k])>=c)throw Error('The magnitude of radial velocity must be less than the speed of light.');
 }
 const source=(k)=>q[k]!=null;
 const steps=[];
 function put(k,value,deps,formula,substitution){
  if(source(k))return;
  if(!Number.isFinite(value))throw Error('The calculation exceeds the available numerical range.');
  if((k==='rest'||k==='observed')&&value<=0)throw Error('These inputs imply a non-positive rest or observed value.');
  if(k==='velocity'&&Math.abs(value)>=c)throw Error('These inputs imply a speed at or above the speed of light. The SL approximation is not valid.');
  q[k]=value===0?0:value; steps.push({k,deps,formula,substitution});
 }
 const a=mode==='wavelength'?'\\lambda':'f',R=a+'_0',O=a+'_{\\rm obs}',D='\\Delta '+a;
 const n=k=>latexNumber(String(q[k]),true),cn=latexNumber(String(c)),sn=s===-1?'-':'';
 for(let i=0;i<5;i++){
  if(source('rest')&&source('observed'))put('shift',q.observed-q.rest,['observed','rest'],O+'-'+R,n('observed')+'-'+n('rest'));
  if(source('rest')&&source('shift'))put('observed',q.rest+q.shift,['rest','shift'],R+'+'+D,n('rest')+'+'+n('shift'));
  if(source('observed')&&source('shift'))put('rest',q.observed-q.shift,['observed','shift'],O+'-'+D,n('observed')+'-'+n('shift'));
  if(source('rest')&&source('shift'))put('velocity',s*c*(q.shift/q.rest),['shift','rest'],sn+'c\\frac{'+D+'}{'+R+'}',sn+cn+'\\frac{'+n('shift')+'}{'+n('rest')+'}');
  if(source('rest')&&source('velocity'))put('shift',s*(q.velocity/c)*q.rest,['velocity','rest'],sn+R+'\\frac{v}{c}',sn+n('rest')+'\\frac{'+n('velocity')+'}{'+cn+'}');
  if(source('observed')&&source('velocity'))put('rest',q.observed/(1+s*q.velocity/c),['observed','velocity'],'\\frac{'+O+'}{1'+(s===1?'+':'-')+'v/c}','\\frac{'+n('observed')+'}{1'+(s===1?'+':'-')+n('velocity')+'/'+cn+'}');
  if(source('shift')&&source('velocity')&&q.velocity!==0)put('rest',q.shift/(s*q.velocity/c),['shift','velocity'],sn+'\\frac{c'+D+'}{v}',sn+'\\frac{'+cn+'\\cdot '+n('shift')+'}{'+n('velocity')+'}');
  if(source('velocity')&&q.velocity===0)put('shift',0,['velocity'],'0','0');
  if(source('shift')&&q.shift===0)put('velocity',0,['shift'],'0','0');
 }
 const consistent=(a,b,scale=0)=>Math.abs(a-b)<=1e-9*Math.max(Math.abs(a),Math.abs(b),Number.MIN_VALUE)+16*Number.EPSILON*scale;
 if(source('rest')&&source('observed')&&source('shift')&&!consistent(q.observed-q.rest,q.shift,Math.max(q.rest,q.observed)))throw Error('The observed value does not equal the rest value plus the signed shift. Check the known inputs.');
 if(source('rest')&&source('shift')&&source('velocity')&&!consistent(q.shift,s*q.rest*(q.velocity/c),q.rest))throw Error('The given velocity and signed shift are inconsistent.');
 if(source('velocity')&&source('shift')&&(q.velocity===0)!==(q.shift===0))throw Error('Zero velocity requires zero shift, and vice versa.');
 return {values:q,steps,complete:fields.every(source),direction:q.velocity==null?null:q.velocity>0?'Receding (redshift)':q.velocity<0?'Approaching (blueshift)':'No radial shift',warning:q.velocity!=null&&Math.abs(q.velocity/c)>0.01?'The speed exceeds 1% of c. The first-order SL approximation becomes less accurate; use the relativistic formula for precision.':''};
}
const unitLatex=u=>({'m/s':'\\mathrm{m\\,s^{-1}}','% c':'\\%\\,c','km/s':'\\mathrm{km\\,s^{-1}}','km/h':'\\mathrm{km\\,h^{-1}}','µm':'\\mu\\mathrm{m}','Å':'\\mathring{\\mathrm A}'}[u]||'\\mathrm{'+u+'}');
const display=(n,sf,sci)=>n===0?'0':sci?n.toExponential((sf||7)-1):sf?n.toPrecision(sf):Number(n.toPrecision(10)).toString();
function precision(raw,factor){
 const m=String(raw).trim().replace(',','.').match(/^[+-]?(\d*\.?\d*)(?:e([+-]?\d+))?$/i);
 const sf=Math.max(1,calculateSigFigs(raw)||1);
 const dec=m?((m[1].split('.')[1]||'').length):0,exp=Number(m?.[2]||0);
 const last=factor*10**(exp-dec);
 // Whole-number trailing zeros are treated using the site's significant-figure convention.
 const abs=Math.abs(parseNumber(raw)*factor);
 return {sf,place:abs?Math.max(last,10**(Math.floor(Math.log10(abs))-sf+1)):last};
}
export function initialise(){
 const $=id=>document.getElementById(id);
 if(!$('dopplerMode'))return;
 const mode=$('dopplerMode'),status=$('dopplerStatus'),worked=$('dopplerWorked'),sf=$('sigFigCheckbox'),sci=$('scientificNotationCheckbox');
 const controls=Object.fromEntries(fields.map(k=>[k,{input:$('doppler-'+k),unit:$('doppler-unit-'+k),note:$('doppler-note-'+k),last:null,original:null}]));
 const speed=()=>C, map=k=>units[k==='velocity'?'velocity':mode.value], factor=k=>map(k)[controls[k].unit.value];
 function setup(){
  const wave=mode.value==='wavelength';
  for(const k of fields){
   const t=controls[k];t.input.value='';t.original=null;t.unit.replaceChildren();
   for(const u of Object.keys(map(k))){const opt=document.createElement('option');opt.value=opt.textContent=u;t.unit.append(opt);}
   t.unit.value=k==='velocity'?'km/s':wave?'nm':'GHz';t.last=t.unit.value;
  }
  $('doppler-rest-label').textContent=wave?'Rest / emitted wavelength (λ₀)':'Rest / emitted frequency (f₀)';
  $('doppler-observed-label').textContent=wave?'Observed wavelength (λobs)':'Observed frequency (fobs)';
  $('doppler-shift-label').textContent=wave?'Signed wavelength shift (Δλ)':'Signed frequency shift (Δf)';
 }
 function update(){
  worked.replaceChildren();
  for(const k of fields){const t=controls[k];t.input.placeholder='Leave blank to calculate';t.note.textContent='';t.input.classList.remove('border-primary','is-invalid');}
  $('dopplerDirection').textContent='Enter known quantities to identify the direction.';
  $('dopplerWarning').hidden=true;
  try{
   const known={},p={};
   for(const k of fields){const t=controls[k];if(t.input.value.trim()){
    if(t.original&&t.original.raw===t.input.value){known[k]=t.original.si;p[k]=t.original.p;}
    else{known[k]=parseNumber(t.input.value)*factor(k);p[k]=precision(t.input.value,factor(k));}
   }}
   const result=solveDoppler(mode.value,known,speed()),q=result.values;
   const symbols=mode.value==='wavelength'?{rest:'\\lambda_0',observed:'\\lambda_{\\rm obs}',shift:'\\Delta\\lambda',velocity:'v'}:{rest:'f_0',observed:'f_{\\rm obs}',shift:'\\Delta f',velocity:'v'};
   for(const step of result.steps){
    const {k,deps}=step,t=controls[k],val=q[k],a=deps.map(d=>p[d]).filter(Boolean);
    let figs=Math.min(15,...a.map(x=>x.sf));if(!a.length)figs=7;
    // Subtraction/addition: propagate the least precise absolute place, then count figures in the difference.
    let place=val===0?Math.max(0,...a.map(x=>x.place)):10**(Math.floor(Math.log10(Math.abs(val)))-figs+1);
    if((k==='shift'&&deps.includes('observed')&&deps.includes('rest'))||(k==='observed'&&deps.includes('shift'))||(k==='rest'&&deps.includes('observed')&&deps.includes('shift'))){
     place=Math.max(...a.map(x=>x.place));if(val!==0&&place>0)figs=Math.max(1,Math.min(15,Math.floor(Math.log10(Math.abs(val)/place)+1e-10)+1));
    }
    p[k]={sf:figs,place};
    const out=display(val/factor(k),sf.checked?figs:0,sci.checked);
    t.input.placeholder=out;t.input.classList.add('border-primary');t.note.textContent='Calculated: '+out+' '+t.unit.value;
    const base=k==='velocity'?'m/s':mode.value==='wavelength'?'m':'Hz';
    let line=symbols[k]+'&='+step.formula+'\\\\&='+step.substitution+'\\\\&\\approx '+latexNumber(display(val,sf.checked?figs:0,false))+'\\,'+unitLatex(base);
    if(t.unit.value!==base)line+='\\\\&\\approx '+latexNumber(out)+'\\,'+unitLatex(t.unit.value);
    appendWorkedLatex(worked,'\\begin{aligned}'+line+'\\end{aligned}',{title:t.input.labels[0].textContent});
   }
   status.textContent=result.complete?'All four quantities are determined.':result.steps.length?'Some quantities are determined. Enter another independent known value to complete the solution.':'Enter two independent known quantities. For zero shift and zero velocity, also enter a rest or observed value.';
   status.className='mb-0';
   if(result.direction){$('dopplerDirection').textContent=result.direction+(q.velocity===0?'':' | '+display(Math.abs(q.velocity/speed()*100),3,false)+'% of c');}
   if(result.warning){$('dopplerWarning').hidden=false;$('dopplerWarning').textContent=result.warning;}
   if(!result.steps.length&&result.complete)status.textContent='All four supplied quantities are consistent.';
  }catch(e){status.textContent=e.message;status.className='mb-0 text-danger';}
 }
 for(const k of fields){const t=controls[k];t.input.addEventListener('input',()=>{t.original=null;update();});t.unit.addEventListener('change',()=>{
  try{if(t.input.value.trim()){const old=map(k)[t.last],si=t.original?.si??parseNumber(t.input.value)*old,p=t.original?.p??precision(t.input.value,old);t.input.value=String(Number((si/factor(k)).toPrecision(15)));t.original={si,p,raw:t.input.value};}}catch{}t.last=t.unit.value;update();
 });}
 mode.addEventListener('change',()=>{setup();update();});sf.addEventListener('change',update);sci.addEventListener('change',update);
 $('dopplerClear').addEventListener('click',()=>{for(const t of Object.values(controls)){t.input.value='';t.original=null;}update();});
 $('dopplerExample').addEventListener('click',()=>{setup();controls.rest.input.value=mode.value==='wavelength'?'656.28':'2.45000';controls.observed.input.value=mode.value==='wavelength'?'656.94':'2.45050';update();});
 setup();update();
}
