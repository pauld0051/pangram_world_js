/* Pangram World | Copyright 2026 Paul S. Davis | All rights reserved. */
import {calculateSigFigs,formatToSigFigs,formatPlainNumber} from '../../utils/sig_fig_util.js';
import {scientificInput,scientificText} from '../../utils/scientific_notation.js';
import {latexNumber} from '../../utils/worked_latex.js';
const time={s:['s',1,'s'],ms:['ms',.001,'ms'],us:['µs',1e-6,'\\mu s'],ns:['ns',1e-9,'ns'],min:['min',60,'min'],h:['h',3600,'h'],d:['days',86400,'d'],wk:['weeks',604800,'wk'],yr:['years (365.25 days)',31557600,'yr'],kyr:['ka',31557600e3,'ka'],Myr:['Ma',31557600e6,'Ma'],Gyr:['Ga',31557600e9,'Ga']};
const rate=Object.fromEntries(Object.entries(time).map(([k,[label,f,u]])=>[k,[(k==='us'?'µs':u)+'⁻¹',1/f,u+'^{-1}']]));
const activity={Bq:['Bq',1,'Bq'],kBq:['kBq',1e3,'kBq'],MBq:['MBq',1e6,'MBq'],GBq:['GBq',1e9,'GBq'],TBq:['TBq',1e12,'TBq']};
const count={n:['nuclei',1,'']};
export const FIELDS={T:{label:'Half-life (T½)',symbol:'T_{1/2}',units:time,base:'s',def:'s'},L:{label:'Decay constant (λ)',symbol:'\\lambda',units:rate,base:'s',def:'s'},t:{label:'Elapsed time (t)',symbol:'t',units:time,base:'s',def:'s',zero:true},N0:{label:'Initial number of undecayed nuclei (N₀)',symbol:'N_0',units:count,base:'n',def:'n'},N:{label:'Remaining undecayed nuclei (N)',symbol:'N',units:count,base:'n',def:'n'},A0:{label:'Initial activity (A₀)',symbol:'A_0',units:activity,base:'Bq',def:'Bq'},A:{label:'Remaining activity (A)',symbol:'A',units:activity,base:'Bq',def:'Bq'}};
const KEYS=Object.keys(FIELDS),LN2=Math.LN2;
const norm=x=>String(x).trim().replace(/\u2212/g,'-').replace(/,/g,'.');
const guard=x=>Number(x.toPrecision(15)).toString();
const frac=(a,b)=>`\\frac{${a}}{${b}}`;
const mul=(a,b)=>`${a}\\times ${b}`;
const log=(a,b)=>`\\ln\\left(${frac(a,b)}\\right)`;
const exp=(l,t,sign='-')=>`e^{${sign}${mul(l,t)}}`;
const num=x=>latexNumber(x,true);
const unitLatex=u=>u[2]?'\\,\\mathrm{'+u[2]+'}':'';
const aligned=lines=>'\\begin{aligned}\n'+lines.join('\\\\\n')+'\n\\end{aligned}';
function finite(v,key){if(!Number.isFinite(v)||v<0||(v===0&&!FIELDS[key].zero))throw Error(FIELDS[key].label+' is outside the representable positive range.');return v;}
export function parseInput(key,text,unit){
 const f=FIELDS[key],raw=norm(text);
 if(!/^[+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw))throw Error('Enter a non-negative number for '+f.label+'. Decimal commas and scientific notation are accepted.');
 if(!Object.hasOwn(f.units,unit))throw Error('Unknown unit.');
 const n=Number(raw),si=n*f.units[unit][1];
 if(n===0&&/[1-9]/.test(raw.split(/e/i)[0]))throw Error('The input is too small to represent.');
 if(si===0&&n!==0)throw Error('The input is too small to represent in SI units.');
 finite(si,key);
 const digits=Math.min(15,calculateSigFigs(raw)||15),mantissa=Number(n.toExponential().split('e')[0]);
 return {si,raw,unit,digits,unc:n===0?0:Math.min(.9,.5*10**(1-digits)/mantissa),known:true};
}
function lnRatio(a,b){const diff=(a-b)/b;return Math.abs(diff)<.5?Math.log1p(diff):Math.log(a)-Math.log(b);}
// Prefer ordinary arithmetic for classroom values; use log-space only when intermediate factors overflow/underflow.
function product(a,b,divide=false){const x=divide?a/b:a*b;return x>0&&Number.isFinite(x)?x:Math.exp(Math.log(a)+(divide?-1:1)*Math.log(b));}
function scaled(a,z){const factor=Math.exp(z),x=a*factor;return x>0&&Number.isFinite(x)?x:Math.exp(Math.log(a)+z);}
export function solve(known){
 const e={},steps=[],notes=new Set();let rounded=false;
 for(const k of KEYS)if(Object.hasOwn(known,k))e[k]=parseInput(k,known[k].raw,known[k].unit);
 const has=(...ks)=>ks.every(k=>Object.hasOwn(e,k));
 const v=k=>e[k].si,u=k=>e[k].unc;
 function derive(key,deps,value,formula,unc){
   if(has(key))return false;
   const si=finite(value,key),digits=Math.min(...deps.map(k=>e[k].digits));
   e[key]={si,digits,unc:Math.min(1e12,Math.max(0,unc)),raw:guard(si),unit:FIELDS[key].base,known:false};
   steps.push({key,deps,formula,entry:e[key]});return true;
 }
 function check(residual,allowance,label){
   const r=Math.abs(residual);if(!Number.isFinite(r))throw Error('The entered quantities are outside the numerical range for '+label+'.');
   if(r<=1e-10)return;
   if(r>allowance+1e-10)throw Error('The entered quantities disagree with '+label+'. Check the units or clear a value.');
   rounded=true;
 }
 function reciprocal(){
   if(has('T','L')){check(Math.log(v('T'))+Math.log(v('L'))-Math.log(LN2),u('T')+u('L'),'T½ = ln(2)/λ');return false;}
   for(const [key,other] of [['T','L'],['L','T']])if(has(other))return derive(key,[other],LN2/v(other),s=>frac('\\ln 2',s(other)),u(other));
   return false;
 }
 function activityRule(a,n){
   if(has(a,n,'L')){check(Math.log(v(a))-Math.log(v(n))-Math.log(v('L')),u(a)+u(n)+u('L'),`${a} = λ${n}`);return false;}
   if(has(n,'L'))return derive(a,[n,'L'],product(v('L'),v(n)),s=>mul(s('L'),s(n)),u('L')+u(n));
   if(has(a,'L'))return derive(n,[a,'L'],product(v(a),v('L'),true),s=>frac(s(a),s('L')),u(a)+u('L'));
   if(has(a,n))return derive('L',[a,n],product(v(a),v(n),true),s=>frac(s(a),s(n)),u(a)+u(n));
   return false;
 }
 function decayRule(initial,remaining){
   const name=`${remaining} = ${initial} exp(−λt)`;
   if(has(initial,remaining,'L','t')){
     const z=v('L')*v('t'),r=lnRatio(v(initial),v(remaining));
     if(!Number.isFinite(z))throw Error('The decay exponent is outside the numerical range.');
     if(Math.abs(r-z)>1e-10){
       const low=r+Math.log(Math.max(0,1-u(initial)))-Math.log1p(u(remaining));
       const high=r+Math.log1p(u(initial))-Math.log(Math.max(0,1-u(remaining)));
       const zLow=z*Math.max(0,1-u('L'))*Math.max(0,1-u('t')),zHigh=z*(1+u('L'))*(1+u('t'));
       if(high<zLow-1e-10||low>zHigh+1e-10)throw Error('The entered quantities disagree with '+name+'. Check the units or clear a value.');
       rounded=true;
     }
     return false;
   }
   // At t = 0 the remaining quantity is exactly the initial quantity, even without λ.
   if(has('t')&&v('t')===0){
     if(has(initial,remaining)){check(lnRatio(v(initial),v(remaining)),u(initial)+u(remaining),name);return false;}
     if(has(initial))return derive(remaining,[initial],v(initial),s=>s(initial),u(initial));
     if(has(remaining))return derive(initial,[remaining],v(remaining),s=>s(remaining),u(remaining));
     return false;
   }
   if(has(initial,'L','t')){const z=v('L')*v('t');return derive(remaining,[initial,'L','t'],scaled(v(initial),-z),s=>`${s(initial)}${exp(s('L'),s('t'))}`,u(initial)+z*(u('L')+u('t')));}
   if(has(remaining,'L','t')){const z=v('L')*v('t');return derive(initial,[remaining,'L','t'],scaled(v(remaining),z),s=>`${s(remaining)}${exp(s('L'),s('t'),'+')}`,u(remaining)+z*(u('L')+u('t')));}
   if(has(initial,remaining)){
     const z=lnRatio(v(initial),v(remaining)),err=u(initial)+u(remaining);
     if(z<0){if(-z>err+1e-10)throw Error('A remaining quantity cannot exceed its initial quantity in this decay model.');notes.add('Rounded remaining and initial values are too close to infer elapsed time or a positive decay constant.');return false;}
     if(has('L'))return derive('t',[initial,remaining,'L'],z/v('L'),s=>frac(log(s(initial),s(remaining)),s('L')),z===0?0:err/z+u('L'));
     if(has('t')&&v('t')>0){if(z===0){notes.add('Equal initial and remaining quantities at positive time do not determine a positive decay constant.');return false;}return derive('L',[initial,remaining,'t'],z/v('t'),s=>frac(log(s(initial),s(remaining)),s('t')),err/z+u('t'));}
   }
   return false;
 }
 // Repeated direct rearrangements; no arbitrary choices of nonlinear roots.
 for(let pass=0;pass<=KEYS.length;pass++){
   let changed=false;
   for(const fn of [reciprocal,()=>activityRule('A0','N0'),()=>activityRule('A','N'),()=>decayRule('N0','N'),()=>decayRule('A0','A')])if(fn())changed=true;
   if(!changed)break;
 }
 const remaining=KEYS.filter(k=>!has(k));
 if(rounded)notes.add('Redundant values agree within the approximate rounding allowance.');
 return {entries:e,steps,remaining,notes:[...notes]};
}
export function initialise(){
 const $=id=>document.getElementById(id),el=(tag,cls='',str='')=>{const x=document.createElement(tag);x.className=cls;x.textContent=str;return x;};
 const fields={},sig=$('sigFigCheckbox');
 const format=(n,d)=>scientificInput(sig.checked?formatToSigFigs(n,d):formatPlainNumber(n));
 function render(node,latex){try{if(window.katex){window.katex.render(latex,node,{displayMode:true,throwOnError:true,trust:false});return;}}catch{}node.textContent=latex;}
 function setup(keys,host){for(const key of keys){
   const f=FIELDS[key],card=el('div','border rounded-3 bg-light p-3 mb-3'),label=el('label','form-label fw-bold',f.label),input=el('input','form-control'),unit=el('select','form-select'),status=el('div','small text-primary fw-semibold mt-1');
   input.id='decayInput-'+key;label.htmlFor=input.id;input.type='text';input.inputMode='decimal';input.maxLength=100;input.autocomplete='off';input.spellcheck=false;input.placeholder='Leave blank to calculate';
   unit.id='decayUnit-'+key;unit.setAttribute('aria-label','Unit of '+f.label);status.id='decayReadout-'+key;input.setAttribute('aria-describedby',status.id);
   for(const [code,[name]] of Object.entries(f.units)){const o=el('option','',name);o.value=code;unit.append(o);}unit.value=f.def;
   const row=el('div','row g-2'),a=el('div','col-7'),b=el('div','col-5');a.append(input);b.append(unit);row.append(a,b);card.append(label,row,status);host.append(card);fields[key]={input,unit,status};
   input.addEventListener('input',calculate);unit.addEventListener('change',calculate);
 }}
 function reset(){for(const key of KEYS){const {input,status}=fields[key];input.placeholder='Leave blank to calculate';input.classList.remove('border-primary');delete input.dataset.result;status.textContent='';}$('decayResults').replaceChildren();$('decayWorked').replaceChildren();$('decaySummary').textContent='';$('decayLatex').value='';$('decayLatexPanel').classList.add('d-none');$('decayCopyFeedback').textContent='';}
 function status(message,error=false){$('decayStatusHeading').textContent=error?'Check your inputs':'Solution status';$('decayStatus').textContent=message;$('decayStatusBox').classList.toggle('alert-warning',error);$('decayStatusBox').classList.toggle('bg-light',!error);}
 async function copy(value){try{await navigator.clipboard.writeText(value);$('decayCopyFeedback').textContent='Copied.';}catch{$('decayCopyFeedback').textContent='Copy this value manually: '+value;}}
 function add(step,e){
   const {key,entry,deps,formula}=step,f=FIELDS[key],{input,unit,status}=fields[key],u=f.units[unit.value],base=f.units[f.base];
   const output=finite(entry.si/u[1],key),formatted=format(output,entry.digits),shown=scientificText(formatted);
   input.placeholder=formatted;input.dataset.result=formatted;input.classList.add('border-primary');status.textContent='Calculated value: '+shown+' '+u[0];
   const card=el('div','border rounded-3 bg-light p-3 mb-2');card.dataset.quantity=key;card.append(el('div','small fw-bold mb-1',f.label),el('div','fs-4 fw-bold text-break mb-2',shown+' '+u[0]));const btn=el('button','btn btn-sm btn-outline-secondary','Copy value');btn.type='button';btn.addEventListener('click',()=>copy(formatted));card.append(btn);$('decayResults').append(card);
   const lines=[f.symbol+'&='+formula(k=>FIELDS[k].symbol),'&='+formula(k=>num(guard(e[k].si))),'&\\approx '+latexNumber(format(entry.si,entry.digits))+unitLatex(base)];
   if(unit.value!==f.base)lines.push('&\\approx '+latexNumber(formatted)+unitLatex(u));
   const work=el('section','border rounded-3 p-3 mb-3'),math=el('div','calculator-equation overflow-auto');work.append(el('h3','h6 mb-2','Calculate '+f.label),math);render(math,aligned(lines));$('decayWorked').append(work);return lines;
 }
 function calculate(){reset();try{
   const known={};for(const k of KEYS){const {input,unit}=fields[k];if(input.value.trim())known[k]={raw:input.value,unit:unit.value};}
   const {entries:e,steps,remaining,notes}=solve(known),lines=[];
   for(const step of steps)lines.push(...add(step,e));
   if(lines.length){$('decayLatex').value=aligned(lines);$('decayLatexPanel').classList.remove('d-none');}
   let z,digits;
   if(e.L&&e.t){z=e.L.si*e.t.si;digits=Math.min(e.L.digits,e.t.digits);}
   else if(e.N0&&e.N){z=lnRatio(e.N0.si,e.N.si);digits=Math.min(e.N0.digits,e.N.digits);}
   else if(e.A0&&e.A){z=lnRatio(e.A0.si,e.A.si);digits=Math.min(e.A0.digits,e.A.digits);}
   if(Number.isFinite(z)&&z>=0)$('decaySummary').textContent='Half-lives elapsed: '+scientificText(format(z/LN2,digits))+' · Remaining fraction: '+(Math.exp(-z)===0?'below numerical range':scientificText(format(Math.exp(-z)*100,digits))+'%');
   let message=!remaining.length?(steps.length?'All seven quantities are determined.':'All entered quantities are consistent.'):(steps.length?'Calculated '+steps.length+' unknown'+(steps.length===1?'':'s')+'.':'Enter enough related known quantities to calculate a value.');
   if(remaining.length&&steps.length)message+=' More information is needed for: '+remaining.map(k=>FIELDS[k].label).join(', ')+'.';
   if(!steps.length&&Object.keys(known).length>=2&&remaining.length)message+=' Try a half-life, decay constant, paired activity/count, or an initial and remaining quantity with elapsed time.';
   status([message,...notes].join(' '));
 }catch(err){reset();status(err.message,true);}}
 function clear(){for(const key of KEYS){fields[key].input.value='';fields[key].unit.value=FIELDS[key].def;}}
 function put(k,value,unit){fields[k].input.value=value;fields[k].unit.value=unit;}
 setup(['T','L','t'],$('decayTime'));setup(['N0','N'],$('decayCounts'));setup(['A0','A'],$('decayActivities'));
 $('decayForm').addEventListener('submit',e=>e.preventDefault());sig.addEventListener('change',calculate);
 $('decayClear').addEventListener('click',()=>{clear();calculate();fields.T.input.focus();});
 $('decayExample').addEventListener('click',()=>{clear();put('T','6.00','h');put('t','18.0','h');put('A0','8.00','MBq');fields.A.unit.value='MBq';calculate();});
 $('decayCopyLatex').addEventListener('click',()=>copy($('decayLatex').value));
 for(const [id,latex] of [['decayEq1','N=N_0e^{-\\lambda t}'],['decayEq2','A=\\lambda N=A_0e^{-\\lambda t}'],['decayEq3','A_0=\\lambda N_0,\\qquad T_{1/2}=\\frac{\\ln 2}{\\lambda}']])render($(id),latex);
 calculate();
}
