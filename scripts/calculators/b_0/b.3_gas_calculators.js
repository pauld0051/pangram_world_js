/* Pangram World | Copyright 2026 Paul S. Davis | All rights reserved. */
import {calculateSigFigs,formatToSigFigs,formatPlainNumber} from '../../utils/sig_fig_util.js';
import {scientificInput,scientificText} from '../../utils/scientific_notation.js';
import {latexNumber} from '../../utils/worked_latex.js';
const U=(label,factor,latex,offset=0)=>({label,factor,latex,offset});
export const UNITS={
 P:{Pa:U('Pa',1,'Pa'),kPa:U('kPa',1e3,'kPa'),MPa:U('MPa',1e6,'MPa'),GPa:U('GPa',1e9,'GPa'),hPa:U('hPa',100,'hPa'),bar:U('bar',1e5,'bar'),mbar:U('mbar',100,'mbar'),atm:U('atm',101325,'atm'),Torr:U('Torr',101325/760,'Torr'),uPa:U('µPa',1e-6,'\\mu Pa'),mPa:U('mPa',1e-3,'mPa')},
 F:{N:U('N',1,'N'),kN:U('kN',1e3,'kN'),MN:U('MN',1e6,'MN'),mN:U('mN',1e-3,'mN'),uN:U('µN',1e-6,'\\mu N'),nN:U('nN',1e-9,'nN')},
 A:{m2:U('m²',1,'m^2'),km2:U('km²',1e6,'km^2'),dm2:U('dm²',1e-2,'dm^2'),cm2:U('cm²',1e-4,'cm^2'),mm2:U('mm²',1e-6,'mm^2'),um2:U('µm²',1e-12,'\\mu m^2'),nm2:U('nm²',1e-18,'nm^2'),ha:U('ha',1e4,'ha')},
 V:{m3:U('m³',1,'m^3'),dm3:U('dm³',1e-3,'dm^3'),L:U('L',1e-3,'L'),mL:U('mL',1e-6,'mL'),cm3:U('cm³',1e-6,'cm^3'),mm3:U('mm³',1e-9,'mm^3'),uL:U('µL',1e-9,'\\mu L'),nL:U('nL',1e-12,'nL'),kL:U('kL',1,'kL')},
 T:{K:U('K',1,'K'),C:U('°C',1,'{}^\\circ C',273.15)},
 n:{mol:U('mol',1,'mol'),kmol:U('kmol',1e3,'kmol'),mmol:U('mmol',1e-3,'mmol'),umol:U('µmol',1e-6,'\\mu mol'),nmol:U('nmol',1e-9,'nmol'),pmol:U('pmol',1e-12,'pmol'),fmol:U('fmol',1e-15,'fmol')},
 N:{particles:U('particles',1,'')}
};
const base={P:'Pa',F:'N',A:'m2',V:'m3',T:'K',n:'mol',N:'particles'};
const defaults={P:'kPa',F:'N',A:'cm2',V:'L',T:'K',n:'mol',N:'particles'};
const titles={P:'Pressure (P)',F:'Force (F)',A:'Area (A)',V:'Volume (V)',T:'Temperature (T)',n:'Amount of substance (n)',N:'Number of particles (N)'};
const kind=k=>k[0],symbol=k=>k.length===1?k:k[0]+'_'+k[1],label=k=>titles[kind(k)].replace('('+kind(k)+')','('+k.replace('1','₁').replace('2','₂')+')');
const ONE=['P','V','T','n','N','F','A'];
export const LAWS={
 boyle:{title:"Boyle's law",explain:'Constant temperature and amount of gas.',a:['P','V'],p:{P1:1,V1:1,P2:-1,V2:-1},eq:'P_1V_1=P_2V_2'},
 charles:{title:"Charles's law",explain:'Constant absolute pressure and amount of gas.',a:['V','T'],p:{V1:1,T1:-1,V2:-1,T2:1},eq:'\\frac{V_1}{T_1}=\\frac{V_2}{T_2}'},
 gay:{title:"Gay-Lussac's law",explain:'Constant volume and amount of gas.',a:['P','T'],p:{P1:1,T1:-1,P2:-1,T2:1},eq:'\\frac{P_1}{T_1}=\\frac{P_2}{T_2}'},
 avogadro:{title:"Avogadro's law",explain:'Constant absolute pressure and temperature.',a:['V','n'],p:{V1:1,n1:-1,V2:-1,n2:1},eq:'\\frac{V_1}{n_1}=\\frac{V_2}{n_2}'},
 combined:{title:'Combined gas law',explain:'Constant amount of gas; pressure, volume and temperature can change.',a:['P','V','T'],p:{P1:1,V1:1,T1:-1,P2:-1,V2:-1,T2:1},eq:'\\frac{P_1V_1}{T_1}=\\frac{P_2V_2}{T_2}'}
};
const TWO=['P1','V1','T1','n1','P2','V2','T2','n2'];
const norm=x=>String(x).trim().replace(/\u2212/g,'-').replace(/,/g,'.');
const guard=x=>Number(x.toPrecision(15)).toString();
const digits=x=>Math.min(15,calculateSigFigs(x)||1);
const log10=x=>Math.floor(Math.log10(x)+1e-12);
function decimalStep(raw){const [m,e='0']=raw.toLowerCase().split('e');const n=Number(m);if(n===0){const decimals=m.includes('.')?m.split('.')[1].length:0;return Number(e)-decimals;}if(m.includes('.'))return Number(e)-m.split('.')[1].length;return log10(Math.abs(Number(raw)))-digits(raw)+1;}
function bounds(si,step){const lo=si-step/2,hi=si+step/2;return [lo>0?Math.log(lo):-Infinity,Math.log(hi)];}
export function readEntry(key,text,unit){
 const k=kind(key),u=UNITS[k]?.[unit],raw=norm(text);
 if(!u||!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw))throw Error('Enter a valid number for '+label(key)+'. Decimal commas and scientific notation are accepted.');
 const x=Number(raw),si=x*u.factor+u.offset;
 if(!Number.isFinite(x)||!Number.isFinite(si)||x===0&&/[1-9]/.test(raw.split(/e/i)[0]))throw Error(label(key)+' is outside the numerical range.');
 const zeroOK=key==='P'||key==='F';
 if(si<0||si===0&&!zeroOK)throw Error(k==='T'?'Temperature must be greater than absolute zero (0 K).':label(key)+' must be '+(zeroOK?'non-negative.':'greater than zero.'));
 if(si===0&&x!==0&&u.offset===0)throw Error(label(key)+' is too small to represent.');
 const place=decimalStep(raw),step=10**place*u.factor;
 const d=k==='T'&&unit==='C'?Math.max(1,Math.min(15,log10(si)-place+1)):digits(raw);
 return {si,raw,unit,digits:d,bounds:si===0?null:bounds(si,step),known:true};
}
const CONST={R:{symbol:'R',value:8.31446261815324,raw:'8.31446261815324'},NA:{symbol:'N_A',value:6.02214076e23,raw:'6.02214076e23'}};
function constants(mode){return Object.fromEntries(Object.entries(CONST).map(([k,c])=>{if(mode!=='rounded')return [k,{...c,digits:15,bounds:[Math.log(c.value),Math.log(c.value)]}];const raw=k==='R'?'8.31':'6.02e23',value=Number(raw);return [k,{...c,value,raw,digits:3,bounds:bounds(value,10**decimalStep(raw))}];}));}
const rule=(name,p,c=null)=>({name,p,keys:Object.keys(p),c});
const singleRules=[rule('P = F/A',{P:1,A:1,F:-1}),rule('n = N/N_A',{N:1,n:-1},'NA'),rule('PV = nRT',{P:1,V:1,n:-1,T:-1},'R')];
const mul=(a,b)=>a+b;
const add=(a,b)=>[a[0]+b[0],a[1]+b[1]];
const scale=(a,p)=>p>0?[a[0]*p,a[1]*p]:[a[1]*p,a[0]*p];
function ratio(top,bottom){let m=1,e=0;for(const [list,sign] of [[top,1],[bottom,-1]])for(const x of list){if(!(x>0&&Number.isFinite(x)))throw Error('A positive finite quantity is required.');const [a,b]=x.toExponential().split('e').map(Number);m=sign===1?m*a:m/a;e+=sign*b;}const value=Number(m+'e'+e);if(!(value>0&&Number.isFinite(value)))throw Error('The result is outside the positive numerical range.');return value;}
export function solve(known,mode='single',constantMode='exact'){
 const law=LAWS[mode],keys=mode==='single'?ONE:law?law.a.flatMap((k)=>[k+'1',k+'2']):null;
 if(!keys)throw Error('Unknown gas law.');
 const rules=mode==='single'?singleRules:[rule(law.title,law.p)],cons=constants(constantMode),e={},steps=[];let rounded=false;
 for(const k of keys)if(Object.hasOwn(known,k))e[k]=readEntry(k,known[k].raw,known[k].unit);
 const has=(...ks)=>ks.every(k=>Object.hasOwn(e,k));
 const value=k=>e[k].si;
 function derive(key,deps,c,si,bd,formula){if(has(key))return false;const d=Math.min(15,...deps.map(k=>e[k].digits),c?.digits??15);e[key]={si,digits:d,bounds:bd,known:false,unit:base[kind(key)],raw:guard(si)};steps.push({key,deps,constant:c,formula,entry:e[key]});return true;}
 for(let pass=0;pass<=keys.length;pass++){
  let changed=false;
  if(mode==='single'){
   if(has('P')&&value('P')===0&&['V','T','n','N'].some(k=>has(k)))throw Error('The ideal gas law requires positive absolute pressure. A zero pressure result can only be used for the pressure-only calculation.');
   if((has('P')&&value('P')===0)||(has('F')&&value('F')===0)){
    if(has('P','F')&&value('P')!==value('F')&&(value('P')===0||value('F')===0))throw Error('Zero force and zero pressure must occur together for a positive area.');
    if(!has('P'))changed=derive('P',['F'],null,0,null,{zero:'F'})||changed;
    if(!has('F'))changed=derive('F',['P'],null,0,null,{zero:'P'})||changed;
   }
  }
  for(const r of rules){
   if(r.keys.some(k=>has(k)&&value(k)===0))continue;
   const missing=r.keys.filter(k=>!has(k)),c=r.c?cons[r.c]:null;
   if(missing.length>1)continue;
   let b=c?scale(c.bounds,-1):[0,0],residual=c?-Math.log(c.value):0;
   for(const k of r.keys)if(has(k)){b=add(b,scale(e[k].bounds,r.p[k]));residual+=Math.log(value(k))*r.p[k];}
   if(!missing.length){if(Math.abs(residual)>1e-10){if(b[0]>1e-10||b[1]<-1e-10)throw Error('The entered quantities disagree with '+r.name+'. Check the units or clear a value.');rounded=true;}continue;}
   const key=missing[0],p=r.p[key],deps=r.keys.filter(k=>k!==key),top=[],bottom=[];
   const push=(v,p)=>{(p>0?top:bottom).push(v);};
   for(const k of deps)push(value(k),-p*r.p[k]);if(c)push(c.value,p);
   changed=derive(key,deps,c,ratio(top,bottom),scale(b,-p),{r,p})||changed;
  }
  if(!changed)break;
 }
 return {entries:e,steps,remaining:keys.filter(k=>!has(k)),rounded,constants:cons,zeroArea:mode==='single'&&has('P','F')&&value('P')===0&&value('F')===0&&!has('A')};
}
const frac=(a,b)=>`\\frac{${a}}{${b}}`,times=a=>a.length?a.join('\\times '):'1',num=x=>latexNumber(x,true),latexUnit=u=>u.latex?'\\,\\mathrm{'+u.latex+'}':'',aligned=lines=>'\\begin{aligned}\n'+lines.join('\\\\\n')+'\n\\end{aligned}';
function expression(step,entries,numeric){if(step.formula.zero)return '0';const {r,p}=step.formula,top=[],bottom=[];function push(text,sign){(sign>0?top:bottom).push(text);}for(const k of step.deps)push(numeric?num(guard(entries[k].si)):symbol(k),-p*r.p[k]);if(step.constant)push(numeric?num(step.constant.raw):step.constant.symbol,p);return bottom.length?frac(times(top),times(bottom)):times(top);}
// With Celsius, retain the absolute temperature's implied decimal-place precision rather than
// incorrectly reapplying a Kelvin significant-figure count to the offset Celsius number.
function formatCelsius(si,d,sig){const c=si-273.15;if(!sig)return formatPlainNumber(c);const places=d-log10(si)-1;
 if(places>100||places< -300)return formatPlainNumber(c);
 const factor=10**places;if(!Number.isFinite(factor)||factor===0)return formatPlainNumber(c);
 const scaled=c*factor;if(!Number.isFinite(scaled))return formatPlainNumber(c);
 const rounded=Math.sign(scaled)*Math.round(Math.abs(scaled)+Number.EPSILON*Math.max(1,Math.abs(scaled))*2)/factor;
 if(places>=0&&places<=100&&Math.abs(rounded)<1e21)return (Object.is(rounded,-0)?0:rounded).toFixed(places);
 if(rounded===0)return '0';const sd=Math.max(1,Math.min(15,log10(Math.abs(rounded))+places+1));return formatToSigFigs(rounded,sd);
}
export function initialise(mode){
 const $=id=>document.getElementById(id),el=(tag,cls='',text='')=>{const x=document.createElement(tag);x.className=cls;x.textContent=text;return x;};
 const isOne=mode==='single',fields={},sig=$('sigFigCheckbox'),lawSelect=$('gasLawSelect'),constantSelect=$('gasConstants');
 const format=(si,d)=>scientificInput(sig.checked?formatToSigFigs(si,d):formatPlainNumber(si));
 const converted=(k,entry,unit)=>scientificInput(kind(k)==='T'&&unit==='C'?formatCelsius(entry.si,entry.digits,sig.checked):sig.checked?formatToSigFigs(entry.si/UNITS[kind(k)][unit].factor,entry.digits):formatPlainNumber(entry.si/UNITS[kind(k)][unit].factor));
 function render(node,latex){try{if(window.katex){window.katex.render(latex,node,{displayMode:true,throwOnError:true,trust:false});return;}}catch{}node.textContent=latex;}
 function setup(keys,host){for(const k of keys){const type=kind(k),card=el('div','border rounded-3 bg-light p-3 mb-3'),l=el('label','form-label fw-bold',label(k)),input=el('input','form-control'),unit=el('select','form-select'),status=el('div','small text-primary fw-semibold mt-1');
 input.id='gasInput-'+k;l.htmlFor=input.id;input.type='text';input.inputMode='decimal';input.maxLength=100;input.autocomplete='off';input.spellcheck=false;input.placeholder='Leave blank to calculate';
 unit.id='gasUnit-'+k;unit.setAttribute('aria-label','Unit of '+label(k));status.id='gasReadout-'+k;input.setAttribute('aria-describedby',status.id);
 for(const [code,u] of Object.entries(UNITS[type])){const o=el('option','',u.label);o.value=code;unit.append(o);}unit.value=defaults[type];
 const row=el('div','row g-2'),a=el('div','col-7'),b=el('div','col-5');a.append(input);b.append(unit);row.append(a,b);card.append(l,row,status);host.append(card);fields[k]={card,input,unit,status};input.addEventListener('input',calculate);unit.addEventListener('change',calculate);
 }}
 function active(){return isOne?ONE:LAWS[lawSelect.value].a.flatMap(k=>[k+'1',k+'2']);}
 function reset(){for(const f of Object.values(fields)){f.input.placeholder='Leave blank to calculate';delete f.input.dataset.result;f.input.classList.remove('border-primary');f.status.textContent='';}$('gasResults').replaceChildren();$('gasWorked').replaceChildren();$('gasLatex').value='';$('gasLatexPanel').classList.add('d-none');$('gasCopyFeedback').textContent='';}
 function status(message,error=false){$('gasStatusHeading').textContent=error?'Check your inputs':'Solution status';$('gasStatus').textContent=message;$('gasStatusBox').classList.toggle('alert-warning',error);$('gasStatusBox').classList.toggle('bg-light',!error);}
 async function copy(value){try{await navigator.clipboard.writeText(value);$('gasCopyFeedback').textContent='Copied.';}catch{$('gasCopyFeedback').textContent='Select and copy the worked solution or value manually.';}}
 function block(title,lines){const work=el('section','border rounded-3 p-3 mb-3'),math=el('div','calculator-equation overflow-auto');work.append(el('h3','h6 mb-2',title),math);render(math,aligned(lines));$('gasWorked').append(work);}
 function show(step,e){const k=step.key,f=fields[k],u=UNITS[kind(k)][f.unit.value],b=UNITS[kind(k)][base[kind(k)]],formatted=converted(k,step.entry,f.unit.value),shown=scientificText(formatted);
 if(!formatted||!Number.isFinite(Number(formatted)))throw Error('The requested output unit is outside the numerical range.');
 f.input.placeholder=formatted;f.input.dataset.result=formatted;f.input.classList.add('border-primary');f.status.textContent='Calculated value: '+shown+' '+u.label;
 const card=el('div','border rounded-3 bg-light p-3 mb-2');card.dataset.quantity=k;card.append(el('div','small fw-bold mb-1',label(k)),el('div','fs-4 fw-bold text-break mb-2',shown+' '+u.label));const btn=el('button','btn btn-sm btn-outline-secondary','Copy value');btn.type='button';btn.addEventListener('click',()=>copy(formatted));card.append(btn);$('gasResults').append(card);
 const lines=step.formula.zero?[symbol(k)+'&=0'+latexUnit(b)]:[symbol(k)+'&='+expression(step,e,false),'&='+expression(step,e,true),'&\\approx '+latexNumber(format(step.entry.si,step.entry.digits))+latexUnit(b)];
 if(f.unit.value!==base[kind(k)]){if(kind(k)==='T'&&f.unit.value==='C')lines.push(symbol(k)+'({}^\\circ C)&='+symbol(k)+'(\\mathrm{K})-273.15','&\\approx '+latexNumber(formatted)+latexUnit(u));else lines.push('&\\approx '+latexNumber(formatted)+latexUnit(u));}
 block('Calculate '+label(k),lines);return lines;
 }
 function calculate(){reset();try{
 const keys=active(),known={};for(const k of keys){const {input,unit}=fields[k];if(input.value.trim())known[k]={raw:input.value,unit:unit.value};}
 const sol=solve(known,isOne?'single':lawSelect.value,constantSelect?.value??'exact'),e=sol.entries,lines=[],used=new Set(sol.steps.flatMap(s=>s.deps));
 for(const k of keys)if(known[k]&&used.has(k)&&known[k].unit!==base[kind(k)]){const x=e[k],u=UNITS[kind(k)][x.unit],b=UNITS[kind(k)][base[kind(k)]],sym=symbol(k);const part=[sym+'&='+(u.offset?num(x.raw)+'+273.15':num(x.raw)+'\\times '+num(guard(u.factor))),'&='+latexNumber(guard(x.si))+latexUnit(b)];block('Convert '+label(k)+' to base units',part);lines.push(...part);}
 for(const step of sol.steps)lines.push(...show(step,e));if(lines.length){$('gasLatex').value=aligned(lines);$('gasLatexPanel').classList.remove('d-none');}
 let message=!sol.remaining.length?(sol.steps.length?'All quantities for this calculation are determined.':'All entered quantities are consistent.'):(sol.steps.length?'Calculated '+sol.steps.length+' unknown'+(sol.steps.length===1?'':'s')+'.':'Enter enough related known quantities to calculate a value.');
 if(isOne&&sol.steps.length&&sol.remaining.length)message+=' Optional quantities can be left blank; enter more related values to calculate them.';
 if(!isOne&&sol.remaining.length)message+=' Leave exactly one quantity blank for '+LAWS[lawSelect.value].title+'.';
 if(sol.zeroArea)message+=' Zero force and zero pressure do not determine the area.';
 if(sol.rounded)message+=' Redundant values agree within the supplied rounding precision.';status(message);
 }catch(err){reset();status(err.message,true);}}
 function refreshMode(){const keys=active();for(const [k,f] of Object.entries(fields)){f.card.hidden=!keys.includes(k);f.input.disabled=f.unit.disabled=f.card.hidden;}if(!isOne){const law=LAWS[lawSelect.value];$('gasLawHint').textContent=law.explain;render($('gasEqLaw'),law.eq);}calculate();}
 function clear(){for(const [k,f] of Object.entries(fields)){f.input.value='';f.unit.value=defaults[kind(k)];}}
 const put=(k,value,unit)=>{fields[k].input.value=value;fields[k].unit.value=unit;};
 function example(){clear();if(isOne){put('P','100.','kPa');put('V','24.0','L');put('T','20.0','C');put('A','10.0','cm2');}else{
 const m=lawSelect.value;
 if(m==='boyle'){put('P1','100.','kPa');put('V1','2.00','L');put('V2','1.00','L');}
 if(m==='charles'){put('V1','2.00','L');put('T1','300.','K');put('T2','450.','K');}
 if(m==='gay'){put('P1','100.','kPa');put('T1','300.','K');put('T2','600.','K');}
 if(m==='avogadro'){put('V1','2.00','L');put('n1','0.100','mol');put('n2','0.200','mol');}
 if(m==='combined'){put('P1','100.','kPa');put('V1','2.00','L');put('T1','300.','K');put('P2','200.','kPa');put('T2','450.','K');}}
 calculate();}
 if(isOne){setup(['P','V','T','n'],$('gasCore'));setup(['N'],$('gasParticles'));setup(['F','A'],$('gasPressure'));for(const [id,latex] of [['gasEqIdeal','PV=nRT'],['gasEqParticles','n=\\frac{N}{N_A}'],['gasEqPressure','P=\\frac{F}{A}']])render($(id),latex);constantSelect.addEventListener('change',calculate);}else{setup(TWO.filter(k=>k.endsWith('1')),$('gasState1'));setup(TWO.filter(k=>k.endsWith('2')),$('gasState2'));lawSelect.addEventListener('change',refreshMode);}
 $('gasForm').addEventListener('submit',e=>e.preventDefault());sig.addEventListener('change',calculate);$('gasClear').addEventListener('click',()=>{clear();calculate();fields[active()[0]].input.focus();});$('gasExample').addEventListener('click',example);$('gasCopyLatex').addEventListener('click',()=>copy($('gasLatex').value));refreshMode();
}
