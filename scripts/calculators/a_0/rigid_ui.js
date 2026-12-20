/* Pangram World | Copyright 2026 Paul S. Davis. All rights reserved. */
import {solveTorque,sinDeg,solveBeam} from './rigid_core.js';
import {findLeastSigFigs,formatToSigFigs,formatPlainNumber} from '../../utils/sig_fig_util.js';
import {scientificInput,scientificText} from '../../utils/scientific_notation.js';
import { latexNumber, appendWorkedLatex } from '../../utils/worked_latex.js';
import { gravityByCode } from "../../utils/gravity_presets.js";
const $=id=>document.getElementById(id);
const el=(tag,cls='',text='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=text;return e;};
const units={tau:{'N m':1,'kN m':1e3,'mN m':1e-3,'N cm':.01,'N mm':.001},F:{N:1,kN:1e3,MN:1e6,mN:1e-3,'µN':1e-6},r:{m:1,km:1e3,cm:.01,mm:.001,'µm':1e-6},theta:{'°':1,rad:180/Math.PI}};
const labels={tau:'Torque magnitude (τ)',F:'Force magnitude (F)',r:'Distance from pivot (r)',theta:'Angle between r and F (θ)'};
const base={tau:'N m',F:'N',r:'m',theta:'°'};
const latexUnit={tau:'\\mathrm{N\\,m}',F:'\\mathrm{N}',r:'\\mathrm{m}',theta:'{}^\\circ'};
function read(s,label,optional=false){
 const t=String(s).trim().replace(/−/g,'-').replace(/,/g,'.');
 if(!t&&optional)return null;
 if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(t)||!Number.isFinite(Number(t)))throw Error('Enter a valid number for '+label+'.');
 return Number(t);
}
function opt(select,obj){for(const k of Object.keys(obj)){const o=el('option','',k);o.value=k;select.append(o);}}
const num=x=>latexNumber(formatPlainNumber(x),true);
function formatter(raw){const n=Math.min(12,findLeastSigFigs(raw)||3);return x=>scientificInput($('sigFigCheckbox').checked?formatToSigFigs(x,n):formatPlainNumber(x));}
const shown=(x,fmt)=>scientificText(fmt(x));
function work(title,lines){appendWorkedLatex($('rigidWorked'),String.raw`\begin{aligned}`+'\n'+lines.join(String.raw`\\`+'\n')+'\n'+String.raw`\end{aligned}`,{title});}
function status(s,bad=false){$('rigidStatus').textContent=s;$('rigidStatusBox').classList.toggle('alert-warning',bad);}
function result(label,value){const p=el('div','border rounded-3 bg-light p-3 mb-2');p.append(el('div','fw-bold',label),el('div','fs-5 text-break',value));$('rigidResults').append(p);}
function reset(){ $('rigidResults').replaceChildren();$('rigidWorked').replaceChildren(); }
function switchFormat(calc){$('sigFigCheckbox').addEventListener('change',calc);$('rigidForm').addEventListener('submit',e=>e.preventDefault());}
function svg(svgContent,desc){$('rigidDiagram').innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 300" role="img" aria-label="'+desc+'" style="max-width:100%;height:auto"><defs><marker id="rigidArrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="context-stroke"/></marker></defs>'+svgContent+'</svg>';}
const line=(x,y,x2,y2,stroke='#222',ar=false,dash=false)=>`<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="3" ${ar?'marker-end="url(#rigidArrow)"':''} ${dash?'stroke-dasharray="6 5"':''}/>`;
const txt=(x,y,s,anchor='middle')=>`<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="16" fill="currentColor">${s}</text>`;
function torqueDiagram(theta,direction){
 const a=theta*Math.PI/180,sign=direction==='ccw'?-1:1,fx=410+112*Math.cos(a),fy=150+sign*112*Math.sin(a);
 const ex=410+48*Math.cos(a),ey=150+sign*48*Math.sin(a);
 svg(line(125,150,410,150)+line(410,150,565,150,'#777',false,true)+line(410,150,fx,fy,'#0b64ad',true)+
 '<circle cx="125" cy="150" r="9" fill="#222"/>'+txt(125,180,'Pivot')+txt(270,140,'r')+txt(fx,Math.max(20,Math.min(280,fy+sign*20)),'F')+
 (theta>0?`<path d="M458 150 A48 48 0 0 ${direction==='ccw'?0:1} ${ex} ${ey}" stroke="#777" stroke-width="2" fill="none"/>`:'')+txt(476,sign<0?122:187,'θ = '+Number(theta.toFixed(2))+'°')+txt(320,270,'Schematic · '+(direction==='ccw'?'anticlockwise':'clockwise')),'Force applied at distance r from the pivot, angle theta.');
}
function torqueInit(){
 const controls={};for(const k of Object.keys(labels)){
  const wrap=el('div','border rounded-3 bg-light p-3 mb-3'),l=el('label','form-label fw-bold',labels[k]);l.htmlFor='rigid-'+k;
  const row=el('div','row g-2'),a=el('div','col-7'),b=el('div','col-5'),inp=el('input','form-control'),sel=el('select','form-select'),note=el('div','small text-primary mt-1');
  inp.id=l.htmlFor;inp.type='text';inp.inputMode='decimal';inp.placeholder='Leave blank to calculate';inp.autocomplete='off';sel.setAttribute('aria-label','Unit for '+labels[k]);opt(sel,units[k]);sel.value=base[k];a.append(inp);b.append(sel);row.append(a,b);wrap.append(l,row,note);$('rigidInputs').append(wrap);controls[k]={inp,sel,note};
  inp.addEventListener('input',calc);sel.addEventListener('change',calc);
 }
 function calc(){
  reset();const raw=[],v={};for(const {inp,note} of Object.values(controls)){inp.placeholder='Leave blank to calculate';inp.classList.remove('border-primary');note.textContent='';}
  try{
   for(const [k,{inp,sel}] of Object.entries(controls)){const x=read(inp.value,labels[k],true);if(x!==null){raw.push(inp.value);v[k]=x*units[k][sel.value];}}
   const s=solveTorque(v),fmt=formatter(raw),dir=$('torqueDirection').value;status(s.note,!!s.inconsistent);
   torqueDiagram(v.theta??(s.key==='theta'?s.values[0]:90),dir);if(v.theta==null&&s.key!=='theta')$('rigidDiagram').insertAdjacentText('beforeend','Example geometry: angle not yet known.');if(v.theta==null&&s.key!=='theta')$('rigidDiagram').insertAdjacentText('beforeend','Example geometry: angle not yet known.');
   if(!s.key){if(v.tau!=null&&!s.inconsistent)result('Torque direction',v.tau===0?'No turning effect':dir==='ccw'?'Anticlockwise (+)':'Clockwise (−)');return;}
   const {key:k,values}=s,c=controls[k],fac=units[k][c.sel.value],display=values.map(x=>shown(x/fac,fmt)+' '+c.sel.value);
   c.inp.placeholder=display.join(' or ');c.inp.classList.add('border-primary');c.note.textContent='Calculated: '+display.join(' or ');
   result(labels[k],display.join(' or '));
   const tau=k==='tau'?values[0]:v.tau;
   if(tau!=null)result('Signed torque',shown((dir==='ccw'?1:-1)*tau,fmt)+' N m'+(tau===0?' (no turning effect)':dir==='ccw'?' (anticlockwise)':' (clockwise)'));
   const f={tau:[String.raw`\tau=Fr\sin\theta`,String.raw`\tau=`+num(v.F??0)+'\\times '+num(v.r??0)+'\\times\\sin('+num(v.theta??0)+'^\\circ)'],
   F:[String.raw`F=\frac{\tau}{r\sin\theta}`,String.raw`F=\frac{`+num(v.tau??0)+'}{'+num(v.r??0)+'\\sin('+num(v.theta??0)+'^\\circ)}'],
   r:[String.raw`r=\frac{\tau}{F\sin\theta}`,String.raw`r=\frac{`+num(v.tau??0)+'}{'+num(v.F??0)+'\\sin('+num(v.theta??0)+'^\\circ)}'],
   theta:[String.raw`\theta_1=\sin^{-1}\left(\frac{\tau}{Fr}\right)`,String.raw`\theta_1=\sin^{-1}\left(\frac{`+num(v.tau??0)+'}{'+num(v.F??0)+'\\times '+num(v.r??0)+'}\\right)']}[k];
   if(k==='tau'&&Object.keys(v).length<3)work('Zero turning effect',[String.raw`\tau=Fr\sin\theta`,String.raw`\tau=0\,\mathrm{N\,m}`]);
   else{const symbol=k==='tau'?'\\tau':k==='theta'?'\\theta_1':k;work('Calculation',[...f,symbol+'\\approx '+latexNumber(fmt(values[0]))+'\\,'+latexUnit[k],...(values.length===2?[String.raw`\theta_2=180^\circ-\theta_1`,String.raw`\theta_2\approx `+latexNumber(fmt(values[1]))+'^\\circ']:[])]);}
  }catch(e){status(e.message,true);torqueDiagram(90,$('torqueDirection').value);}
 }
 $('torqueDirection').addEventListener('change',calc);switchFormat(calc);
 $('rigidClear').addEventListener('click',()=>{for(const [k,c] of Object.entries(controls)){c.inp.value='';c.sel.value=base[k];}calc();});
 $('rigidExample').addEventListener('click',()=>{for(const [k,c] of Object.entries(controls)){c.inp.value={tau:'',F:'120.',r:'25.0',theta:'60.0'}[k];c.sel.value=k==='r'?'cm':base[k];}calc();});calc();
}
const beamUnits={N:1,kN:1000,mN:.001,kg:1,g:.001,t:1000};
const isMass=u=>['kg','g','t'].includes(u);
function beamDiagram(L,a,b,rows,res){
 const scale=x=>70+500*x/L, y=145;
 let out=line(70,y,570,y,'#222')+txt(70,170,'0')+txt(570,170,'L');
 const support=(x,label)=>`<path d="M${scale(x)} 150l-17 27h34Z" fill="#e1e5e9" stroke="#333"/>`+txt(scale(x),197,label);
 out+=support(a,b===null?'Pivot':'A');if(b!==null)out+=support(b,'B');
 const occupied=new Map();
 for(const [i,q] of rows.entries()){
  if(q.x==null||q.f==null||q.x<0||q.x>L)continue;
  const x=scale(q.x),slot=occupied.get(Math.round(x/24))||0;occupied.set(Math.round(x/24),slot+1);
  if(q.f===0){out+=txt(x,95-slot*17,'F'+q.id+' = 0');continue;}
  const yy=q.f<0?42+slot*20:246-slot*20;
  out+=line(x,yy,x,q.f<0?y-5:y+5,'#0b64ad',true)+txt(x, q.f<0?yy-7:yy+17,'F'+q.id);
 }
 if(res){for(const [x,f,label] of [[a,res.RA,'R_A'],...(res.RB===null?[]:[[b,res.RB,'R_B']])]){if(f!==0){const xx=scale(x),end=f>0?105:225;out+=line(xx,145,xx,end,'#9b4800',true)+txt(xx+12,end,label,'start');}}out+=txt(320,20,'Reactions: A '+(res.RA===0?'zero':res.RA<0?'down':'up')+(res.RB===null?'':' · B '+(res.RB===0?'zero':res.RB<0?'down':'up')));}
 out+=txt(320,290,'Schematic · loads are not drawn to scale');
 svg(out,'Horizontal beam with indicated supports and numbered force arrows.');
}
function beamInit(){
    let serial = 0, records = [];
    const planetSelect = $("beamPlanet");
    const gravityInput = $("beamG");

    for (const [code, [name, gravity]] of Object.entries(gravityByCode)) {
      const option = document.createElement("option");
      option.value = code;
      option.textContent = `${name} (${gravity} N/kg)`;
      planetSelect.append(option);
    }

    planetSelect.value = "e";
    gravityInput.value = gravityByCode.e[1];

    planetSelect.addEventListener("change", () => {
      if (gravityByCode[planetSelect.value]) {
        gravityInput.value = gravityByCode[planetSelect.value][1];
        calc();
      }
    });

    gravityInput.addEventListener("input", () => {
      planetSelect.value = "";
    });
 const lenFactor=()=>units.r[$('beamUnit').value];
 function addRow(x='',f='',unit='N'){
  const id=++serial,box=el('div','border rounded-3 bg-light p-3 mb-2'),head=el('div','d-flex align-items-center justify-content-between mb-2'),name=el('strong','','Load '+id),remove=el('button','btn btn-sm btn-outline-secondary','Remove');
  remove.type='button';remove.setAttribute('aria-label','Remove load '+id);head.append(name,remove);
  const grid=el('div','row g-2'),cols=[el('div','col-6'),el('div','col-6')],inputX=el('input','form-control'),inputF=el('input','form-control'),sel=el('select','form-select mt-1'),note=el('div','small text-primary mt-2');
  for(const [i,inp,caption] of [[0,inputX,'Position from left'],[1,inputF,'Force or mass']]){inp.type='text';inp.inputMode='decimal';inp.id='beam'+id+'-'+i;inp.placeholder='Unknown';const l=el('label','form-label',caption);l.htmlFor=inp.id;cols[i].append(l,inp);grid.append(cols[i]);inp.addEventListener('input',calc);}
  opt(sel,beamUnits);sel.value=unit;sel.setAttribute('aria-label','Load '+id+' unit');sel.addEventListener('change',calc);cols[1].append(sel);inputX.value=x;inputF.value=f;box.append(head,grid,note);$('beamRows').append(box);records.push({id,box,inputX,inputF,sel,note});
  remove.addEventListener('click',()=>{records=records.filter(r=>r.id!==id);box.remove();calc();});
 }
 function calc(){
  reset();records.forEach(r=>{r.note.textContent='';r.inputX.placeholder=r.inputF.placeholder='Unknown';});
  const two=$('beamMode').value==='two';$('beamSupportBWrap').hidden=!two;
  try{
   const fac=lenFactor(),L=read($('beamLength').value,'beam length')*fac,a=read($('beamA').value,'support A')*fac,b=two?read($('beamB').value,'support B')*fac:null;
   const g=read($('beamG').value,'gravitational field strength');if(g<=0)throw Error('Gravitational field strength must be positive.');
   const raw=[$('beamLength').value,$('beamA').value,...(two?[$('beamB').value]:[])];
   const loads=records.map(r=>{const x=read(r.inputX.value,'load position',true),v=read(r.inputF.value,'load value',true),u=r.sel.value,mass=isMass(u);if(v!=null&&mass&&v<0)throw Error('A mass must be non-negative. Use signed N for upward force.');if(x!=null)raw.push(r.inputX.value);if(v!=null)raw.push(r.inputF.value);if(mass)raw.push($('beamG').value);return {id:r.id,x:x==null?null:x*fac,f:v==null?null:v*beamUnits[u]*(mass?-g:1),k:mass?'mass':'force'};});
   const s=solveBeam({L,a,b,loads}),fmt=formatter(raw);
   beamDiagram(L,a,b,s.rows,s);
   if(s.inferred){const {id,key,value}=s.inferred,r=records.find(r=>r.id===id),v=key==='x'?value/fac:value/beamUnits[r.sel.value]*(isMass(r.sel.value)?-1/g:1),u=key==='x'?$('beamUnit').value:r.sel.value;r.note.textContent='Calculated: '+shown(v,fmt)+' '+u;(key==='x'?r.inputX:r.inputF).placeholder=shown(v,fmt);result('Load '+id+' '+(key==='x'?'position':'value'),shown(v,fmt)+' '+u);}
   result('Reaction at '+(two?'support A':'pivot'),shown(s.RA,fmt)+' N'+(s.RA<0?' downward':s.RA>0?' upward':''));
   if(two)result('Reaction at support B',shown(s.RB,fmt)+' N'+(s.RB<0?' downward':s.RB>0?' upward':''));
   const m= nearZero(s.sumM,s.moments)?0:s.sumM;
   if(!two)result('Net torque about pivot',shown(m,fmt)+' N m'+(m>0?' anticlockwise':m<0?' clockwise':''));
   const negative=s.RA<0||s.RB<0;
   status((!s.balanced?'Not in rotational equilibrium. The displayed pivot reaction balances vertical forces only.':negative?'Equilibrium requires a downward reaction. An ordinary unanchored support cannot provide this.':'Both force and torque balance.')+(records.length===0?' No loads have been entered.':''),!s.balanced||negative);
   for(const q of s.moments)work('Moment of load '+q.id,[String.raw`\tau_{F}=(x-a)F`,String.raw`\tau_{F}=(`+num(q.x)+'-'+num(a)+')'+num(q.f),String.raw`\tau_{F}\approx `+latexNumber(fmt(q.m))+'\\,\\mathrm{N\\,m}']);
   if(s.inferred){const q=s.inferred,k=q.key==='x'?'x':'F';work('Unknown load',[q.key==='x'?String.raw`x=a-\frac{\sum\tau_{other}}{F}`:String.raw`F=-\frac{\sum\tau_{other}}{x-a}`,k+'='+ (q.key==='x'?num(a)+'-':'-')+String.raw`\frac{`+num(q.other)+'}{'+num(q.divisor)+'}',k+'\\approx '+latexNumber(fmt(q.value))+'\\,'+(q.key==='x'?'\\mathrm{m}':'\\mathrm{N}')]);}
   if(two)work('Balance moments about A',[String.raw`\sum\tau_A=R_B(b-a)+\sum\tau_{loads}=0`,String.raw`R_B=-\frac{`+num(s.sumM)+'}{'+num(b)+'-'+num(a)+'}',String.raw`R_B\approx `+latexNumber(fmt(s.RB))+'\\,\\mathrm{N}']);
   work('Balance vertical forces',[String.raw`R_A=-\sum F_{loads}`+(two?'-R_B':''),'R_A=-'+num(s.sumF)+(two?'-'+num(s.RB):''),String.raw`R_A\approx `+latexNumber(fmt(s.RA))+'\\,\\mathrm{N}']);
  }catch(e){$('rigidDiagram').textContent='Enter valid beam geometry and load data to draw the diagram.';status(e.message,true);}
 }
 function nearZero(m,rows){return Math.abs(m)<=1e-10*rows.reduce((s,q)=>s+Math.abs(q.m),0);}
 function loadExample(type){
  records.forEach(r=>r.box.remove());records=[];serial=0;$('beamUnit').value='m';
  const ex={seesaw:['single','4.00','2.00','4.00',[['0.50','50.0','kg'],['3.50','','kg']]],bridge:['two','12.0','0','12.0',[['6.00','4000','kg'],['3.00','1800','kg'],['9.50','1200','kg']]],bike:['two','1.10','0','1.10',[['0.65','80.0','kg'],['0.55','12.0','kg']]],lever:['single','1.00','0.40','1.00',[['0.10','-50.0','N'],['0.90','','N']]],custom:['single','2.00','1.00','2.00',[]]}[type];
  [$('beamMode').value,$('beamLength').value,$('beamA').value,$('beamB').value]=ex.slice(0,4);for(const q of ex[4])addRow(...q);calc();
 }
 for(const id of ['beamMode','beamLength','beamA','beamB','beamUnit','beamG'])$(id).addEventListener($(id).tagName==='SELECT'?'change':'input',calc);
 $('beamAdd').addEventListener('click',()=>{if(records.length>=12){status('A maximum of 12 loads is supported.',true);return;}addRow();calc();});
 $('rigidExample').addEventListener('click',()=>loadExample($('beamExample').value));$('rigidClear').addEventListener('click',()=>loadExample('custom'));switchFormat(calc);loadExample('seesaw');
}
export function initialise(){document.body.dataset.rigid==='torque'?torqueInit():beamInit();}
