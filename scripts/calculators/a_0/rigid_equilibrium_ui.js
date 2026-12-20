/* Pangram World | Copyright 2026 Paul S. Davis. All rights reserved. */
import {solveBeam} from './rigid_core.js';
import {findLeastSigFigs, formatToSigFigs, formatPlainNumber} from '../../utils/sig_fig_util.js';
import {scientificText} from '../../utils/scientific_notation.js';
import {latexNumber, appendWorkedLatex} from '../../utils/worked_latex.js';
import {gravityByCode} from '../../utils/gravity_presets.js';
const $=id=>document.getElementById(id);
const dist={m:1,cm:.01,mm:.001,km:1000},force={N:1,kN:1000,MN:1e6,mN:.001},mass={kg:1,g:.001,t:1000};
const scenarios={
 seesaw:{mode:'single',L:'4.00',a:'2.00',b:'4.00',loads:[['Person 1','0.50','50.0','kg','-1'],['Person 2','3.50','','kg','-1']],desc:'Two people sit on a seesaw. One mass is unknown. Balance occurs when the clockwise and anticlockwise moments are equal.'},
 lever:{mode:'single',L:'1.20',a:'0.20',b:'1.20',loads:[['Load','0.00','300','N','-1'],['Hand','1.20','','N','-1']],desc:'A lever pivots near one end. Find the downward hand force that balances the load.'},
 bridge:{mode:'two',L:'20.0',a:'0',b:'20.0',loads:[['Bridge deck','10.0','12.0','t','-1'],['Truck','5.00','8.00','t','-1'],['Car','16.0','1.50','t','-1']],desc:'The bridge deck, truck and car act as downward loads. Move a vehicle to see the support reactions change.'},
 multi:{mode:'multi',L:'20.0',a:'0',b:'20.0',extra:[['10.0','40.0','kN']],loads:[['Bridge deck','10.0','12.0','t','-1'],['Truck','5.00','8.00','t','-1']],desc:'Three supports share the load of a continuous beam. The central reaction is specified; real reactions require additional information about bending or stiffness.'},
 shelf:{mode:'fixed',L:'0.60',a:'0',b:'0.60',loads:[['Shelf','0.30','4.00','kg','-1'],['Books','0.50','12.0','kg','-1']],desc:'A shelf is fixed rigidly to a wall. The wall provides both a vertical reaction and a resisting moment.'},
 bike:{mode:'two',L:'1.10',a:'0',b:'1.10',loads:[['Bicycle','0.55','12.0','kg','-1'],['Rider','0.45','75.0','kg','-1']],desc:'A bicycle is stationary on level ground. A is the rear wheel and B the front wheel. This is weight distribution, separate from turning the handlebars.'},
 custom:{mode:'single',L:'4.00',a:'2.00',b:'4.00',loads:[['Load 1','1.00','100','N','-1'],['Load 2','3.00','','N','-1']],desc:'Build your own horizontal rigid beam. Change the support arrangement, load positions and forces.'},
 bars:{desc:'Top view: two hands act on opposite grips. Equal and opposite perpendicular forces form a couple, turning the handlebars without a resultant force.'},
 pedal:{desc:'Side view: a downward force on a bicycle pedal produces a turning moment about the crank axle. Change the crank angle to see why the moment varies.'}
};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const val=id=>$(id).value;
const read=s=>{const t=String(s).trim().replace(/−/g,'-').replace(/,/g,'.');if(!t)return null;if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(t)||!Number.isFinite(Number(t)))return NaN;return Number(t);};
const finite=Number.isFinite,positive=x=>finite(x)&&x>0,nonnegative=x=>finite(x)&&x>=0;
let nextId=0,currentRaw=[];
function node(tag,cls='',text=''){const e=document.createElement(tag);e.className=cls;e.textContent=text;return e;}
function options(obj,selected){return Object.keys(obj).map(k=>'<option'+(k===selected?' selected':'')+'>'+k+'</option>').join('');}
function loadRow(d=['New load','','','N','-1']){
 const n=++nextId,e=node('div','eq-load-row border rounded-3 bg-light p-3 mb-2');e.dataset.id=String(n);
 e.innerHTML='<div class="d-flex gap-2 align-items-center mb-2"><label class="visually-hidden" for="eq-name-'+n+'">Load name</label><input class="form-control eq-name" id="eq-name-'+n+'" maxlength="40" value="'+esc(d[0])+'"><button type="button" class="btn btn-outline-secondary btn-sm eq-remove" aria-label="Remove load">Remove</button></div>'+
 '<label class="form-label" for="eq-x-'+n+'">Position from left end</label><input class="form-control mb-2 eq-x" id="eq-x-'+n+'" inputmode="decimal" value="'+esc(d[1])+'" placeholder="Leave blank if unknown">'+
 '<label class="form-label" for="eq-f-'+n+'">Magnitude (force or mass)</label><div class="d-flex gap-2 mb-2"><input class="form-control eq-f" id="eq-f-'+n+'" inputmode="decimal" value="'+esc(d[2])+'" placeholder="Leave blank if unknown"><select class="form-select w-auto eq-u" aria-label="Load unit">'+options({...force,...mass},d[3])+'</select></div>'+
 '<label class="form-label" for="eq-dir-'+n+'">Force direction</label><select class="form-select eq-dir" id="eq-dir-'+n+'"><option value="-1">Downward</option><option value="1">Upward</option></select><p class="small text-primary mb-0 mt-1 eq-inferred"></p>';
 e.querySelector('.eq-dir').value=d[4];$('eqLoads').append(e);return e;
}
function extraRow(d=['','','N']){
 const n=++nextId,e=node('div','eq-load-row border rounded-3 p-2 mb-2');e.dataset.id=String(n);
 e.innerHTML='<div class="d-flex justify-content-between align-items-center"><strong>Extra support</strong><button type="button" class="btn btn-outline-secondary btn-sm eq-remove" aria-label="Remove extra support">Remove</button></div>'+
 '<label class="form-label" for="eq-sx-'+n+'">Position from left end</label><input id="eq-sx-'+n+'" class="form-control mb-2 eq-x" inputmode="decimal" value="'+esc(d[0])+'">'+
 '<label class="form-label" for="eq-sf-'+n+'">Known upward reaction</label><div class="d-flex gap-2"><input id="eq-sf-'+n+'" class="form-control eq-f" inputmode="decimal" value="'+esc(d[1])+'"><select class="form-select w-auto eq-u" aria-label="Reaction force unit">'+options(force,d[2])+'</select></div>';
 $('eqExtra').append(e);return e;
}
const digits=()=>Math.max(1,Math.min(12,findLeastSigFigs(currentRaw)||3));
const formatted=n=>$('sigFigCheckbox').checked?formatToSigFigs(n,digits()):formatPlainNumber(n);
const fmt=n=>scientificText(formatted(n));
function status(s,bad=false){$('rigidStatus').textContent=s;$('rigidStatusBox').classList.toggle('alert-warning',bad);}
function result(label,value){const div=node('div','border rounded-3 p-3 mb-2');div.append(node('div','fw-bold',label),node('div','fs-5 text-break',value));$('rigidResults').append(div);}
function work(title,lines){appendWorkedLatex($('rigidWorked'),'\\begin{aligned}\n'+lines.join('\\\\\n')+'\n\\end{aligned}',{title});}
const ln=x=>latexNumber(formatPlainNumber(x),true);
const ans=(x,u)=>latexNumber(formatted(x))+'\\,\\mathrm{'+u+'}';
const sense=x=>x===0?'no turning effect':x>0?'anticlockwise':'clockwise';
const direction=x=>x===0?'zero':x>0?'upward':'downward';
const color={load:'#a33b16',support:'#075caa',unknown:'#606a78',beam:'#25354a'};
function line(x,y,x2,y2,c=color.beam,arrow=false,dash=false){return '<line x1="'+x+'" y1="'+y+'" x2="'+x2+'" y2="'+y2+'" stroke="'+c+'" stroke-width="3" '+(arrow?'marker-end="url(#eqArrow)" ':'')+(dash?'stroke-dasharray="5 5"':'')+'/>';}
function t(x,y,s,anchor='middle',size=15){return '<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" font-size="'+size+'" fill="#182636">'+esc(s)+'</text>';}
function turnArc(x,y,tau,r=30){
 if(!finite(tau)||tau===0)return '';
 const sweep=tau<0?1:0,c='#5e3986';
 return '<path d="M'+(x+r)+' '+y+' A'+r+' '+r+' 0 1 '+sweep+' '+(x-r)+' '+y+'" stroke="'+c+'" stroke-width="3" fill="none" marker-end="url(#eqArrow)"/>';
}
function circle(x,y,r=6){return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+color.beam+'"/>';}
function svg(body,description,height=340){$('rigidDiagram').innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 '+height+'" role="img" aria-label="'+esc(description)+'"><defs><marker id="eqArrow" markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto" markerUnits="strokeWidth"><path d="M0 0L7 3L0 6Z" fill="context-stroke"/></marker></defs>'+body+'</svg>';}
function legend(items){const ul=node('ul','eq-legend-list');for(const item of items)ul.append(node('li','',item));$('eqLegend').replaceChildren(ul);}
function support(x,y,label,f,shape='pivot',lane=0){
 let out='';
 if(shape==='fixed'){out+=line(x,y-38,x,y+38);for(let i=-30;i<=30;i+=12)out+=line(x-13,y+i+9,x,y+i);}
 else if(shape==='wheel')out+='<circle cx="'+x+'" cy="'+(y+19)+'" r="18" stroke="'+color.beam+'" stroke-width="3" fill="none"/>';
 else out+='<path d="M'+x+' '+(y+4)+' l-14 23 h28 z" fill="#dbe4ed" stroke="'+color.beam+'" stroke-width="2"/>';
 out+=t(x,y+39+lane*16,label);
 if(finite(f)&&f!==0)out+=line(x,y,x,y-(f>0?75:-62),color.support,true)+t(x+(x>520?-8:8),y-(f>0?83:-78),label,x>520?'end':'start',13);
 else if(!finite(f))out+=line(x,y,x,y-50,color.unknown,true,true)+t(x+(x>520?-8:8),y-57,label+' ?',x>520?'end':'start',13);
 return out;
}
function beamDiagram(m,s){
 const {L,a,b,rows,extra,mode,scenario}=m,y=142,left=50,right=590;
 if(!positive(L)){svg(t(320,130,'Enter a positive beam length to position forces.'),'Beam length missing',240);legend([...rows,...extra].map(q=>q.name+': '+(finite(q.f)?fmt(Math.abs(q.f))+' N '+direction(q.f):'force unknown')+', position '+(finite(q.x)?fmt(q.x)+' m':'unknown')));return;}
 const xmap=x=>left+(right-left)*(x/L),within=x=>finite(x)&&x>=0&&x<=L;
 let body=line(left,y,right,y)+t(left,y+106,'0 m')+t(right,y+106,fmt(L)+' m')+line(left,y+88,right,y+88,'#8997a5');
 const items=[],sx=s?new Map(s.rows.map(q=>[q.id,q])):new Map(),bike=scenario==='bike'&&mode==='two';
 const supports=[{name:bike?'A (rear)':'A',x:a,f:mode==='single'&&s&&!s.balanced?null:s?.RA,shape:mode==='fixed'?'fixed':bike?'wheel':'pivot'}];
 if(mode==='two'||mode==='multi')supports.push({name:bike?'B (front)':'B',x:b,f:s?.RB,shape:bike?'wheel':'pivot'});
 if(mode==='multi')extra.forEach(q=>supports.push({name:q.name,x:q.x,f:q.f,shape:'pivot'}));
 supports.forEach((q,i)=>{if(within(q.x))body+=support(xmap(q.x),y,q.name.split(' ')[0],q.f,q.shape,i%2);items.push(q.name+': '+(finite(q.f)?fmt(Math.abs(q.f))+' N '+direction(q.f):'reaction unknown')+' at '+(within(q.x)?fmt(q.x)+' m':'unknown/invalid position'));});
 rows.forEach((original,i)=>{const q=sx.get(original.id)||original,label='L'+(i+1),f=q.f;
 if(within(q.x)){const x=xmap(q.x),dy=finite(f)?(f>0?-1:1):(q.dir>0?-1:1),len=56+(i%3)*16,side=x<85?1:x>555?-1:i%2===0?-1:1;body+=circle(x,y,4);if(f!==0)body+=line(x,y,x,y+dy*len,finite(f)?color.load:color.unknown,true,!finite(f));body+=t(x+side*8,y+dy*(len+13),label+(finite(f)?'':' ?'),side<0?'end':'start',13);}
 items.push(label+' '+original.name+': '+(finite(f)?fmt(Math.abs(f))+' N '+direction(f):'force unknown')+' at '+(within(q.x)?fmt(q.x)+' m':'unknown/invalid position')+(s?.inferred?.id===q.id?' (calculated)':''));
 });
 if(mode==='single'&&s&&!s.balanced){body+=turnArc(xmap(a),y,s.sumM,24)+t(320,22,'Unbalanced: '+sense(s.sumM));}
 if(mode==='fixed'&&s){body+=turnArc(xmap(a),y,-s.sumM,24)+t(320,22,'Holding moment at A: '+fmt(Math.abs(s.sumM))+' N m '+sense(-s.sumM));}
 body+=t(320,285,'L = applied load  |  A, B, S3… = supports','middle',13)+t(320,307,'Orange: applied force  •  Blue: support reaction  •  Dashed: unknown','middle',12);
 svg(body,'Horizontal beam with labelled loads and supports. The force list below provides exact values.',326);legend(items);
}
function getBeam(){
 const raw=[],r=s=>{if(String(s).trim())raw.push(s);return read(s);};
 const fac=dist[val('eqUnit')],L=r(val('eqLength')),a=r(val('eqA')),mode=val('eqMode'),b=(mode==='two'||mode==='multi')?r(val('eqB')):null;
 const scale=(x,f)=>x===null?null:x*f;
 const rows=[],extra=[];let err='';const g=read(val('beamG'));let hasMass=false;
 for(const e of $('eqLoads').children){
  const q=c=>e.querySelector(c),name=q('.eq-name').value.trim()||'Load',u=q('.eq-u').value,isMass=Object.hasOwn(mass,u),x=r(q('.eq-x').value),v=r(q('.eq-f').value);
  q('.eq-inferred').textContent='';q('.eq-dir').disabled=isMass;if(isMass)q('.eq-dir').value='-1';
  if(isMass)hasMass=true;
  const f=v===null?null:isMass? nonnegative(g)?-v*mass[u]*g:NaN :v*force[u]*Number(q('.eq-dir').value);
  if(v!==null&&!nonnegative(v))err='Enter non-negative load magnitudes and choose their directions.';
  rows.push({id:e.dataset.id,name,k:isMass?'mass':'force',u,x:scale(x,fac),f: v!==null&&!nonnegative(v)?NaN:f,e,massKg:isMass&&finite(v)?v*mass[u]:null,dir:Number(q('.eq-dir').value)});
 }
 if(hasMass){raw.push(val('beamG'));if(!nonnegative(g))err='Enter a non-negative gravitational field strength to convert masses to weights.';}
 if(mode==='multi')for(const [i,e] of Array.from($('eqExtra').children).entries()){
  const x=r(e.querySelector('.eq-x').value),v=r(e.querySelector('.eq-f').value),u=e.querySelector('.eq-u').value;
  extra.push({id:'extra'+e.dataset.id,name:'S'+(i+3),k:'force',x:scale(x,fac),f:scale(v,force[u]),u});
  if(v!==null&&!nonnegative(v))err='Extra support reactions must be non-negative.';
 }
 currentRaw=raw;
 return {L:scale(L,fac),a:scale(a,fac),b:scale(b,fac),rows,extra,mode,scenario:val('eqScenario'),g,fac,err};
}
export function solveModel(m){
 const {L,a,b,mode,rows,extra,err}=m;
 if(err)throw Error(err);
 if(!positive(L)||!finite(a)||a<0||a>L)throw Error('Enter a positive length and a valid support A position.');
 if(mode==='two'||mode==='multi'){if(!finite(b)||b<=a||b>L)throw Error('Support B must be to the right of A and within the beam.');}
 if(mode==='multi'){
  if(!extra.length)throw Error('Add at least one extra support, or choose two supports.');
  if(extra.some(q=>!finite(q.x)||q.x<0||q.x>L))throw Error('Enter positions for all extra supports within the beam.');
  const positions=[a,b,...extra.map(q=>q.x)];if(new Set(positions).size!==positions.length)throw Error('Support positions must be distinct.');
  if(extra.some(q=>!nonnegative(q.f)))throw Error('Three or more supports are statically indeterminate. Specify each additional reaction to calculate A and B.');
 }
 if(rows.some(q=>(q.x!==null&&(!finite(q.x)||q.x<0||q.x>L))||(q.f!==null&&!finite(q.f))))throw Error('Check the load magnitudes and positions.');
 if(mode==='fixed'&&rows.some(q=>q.x===null||q.f===null))throw Error('Enter all loads for a fixed support.');
 if(rows.some(q=>q.k==='mass'&&q.f===null)&&m.g===0)throw Error('A mass cannot be determined from its weight in zero gravity.');
 const s=solveBeam({L,a,b,loads:[...rows,...extra]});
 if(s.inferred){const q=s.rows.find(q=>q.id===s.inferred.id);if(s.inferred.key==='f'&&q.k==='force'&&q.f!==0&&Math.sign(q.f)!==q.dir)throw Error('Balancing requires the opposite direction for '+q.name+'. Change its direction to calculate.');}
 if(mode==='single'&&s.balanced)s.sumM=0;return s;
}
function beamCalc(){
 const m=getBeam();let s;
 try{s=solveModel(m);}catch(e){beamDiagram(m,null);status(e.message,true);return;}
 beamDiagram(m,s);
 if(s.inferred){const q=m.rows.find(r=>r.id===s.inferred.id),key=s.inferred.key,v=s.inferred.value;let msg;
 if(key==='x')msg=fmt(v/m.fac)+' '+val('eqUnit');else if(q.k==='mass')msg=fmt(-v/(m.g*mass[q.u]))+' '+q.u;else msg=fmt(Math.abs(v)/force[q.u])+' '+q.u+' '+direction(v);
 q.e.querySelector('.eq-inferred').textContent='Calculated: '+msg;result('Balancing '+q.name,msg);
 if(key==='f'){work('Find the balancing load',['(x-a)F&=-\\sum\\tau_{\\mathrm{other}}','F&=\\frac{'+ln(-s.inferred.other)+'}{'+ln(s.inferred.divisor)+'}','F&\\approx '+ans(v,'N')]);if(q.k==='mass')work('Convert weight to mass',['m&=\\frac{|F|}{g}','&=\\frac{'+ln(Math.abs(v))+'}{'+ln(m.g)+'}','&\\approx '+ans(Math.abs(v)/m.g,'kg')]);}
 else work('Find the balancing position',['(x-a)F&=-\\sum\\tau_{\\mathrm{other}}','x&='+ln(m.a)+'-\\frac{'+ln(s.inferred.other)+'}{'+ln(s.inferred.divisor)+'}','x&\\approx '+ans(v,'m')]);
 }
 result(m.mode==='multi'?'Net force of loads and specified reactions':'Net applied force (vertical)',fmt(Math.abs(s.sumF))+' N '+direction(s.sumF));
 result(m.mode==='multi'?'Net moment of loads and specified reactions about A':'Net applied torque about A',fmt(Math.abs(s.sumM))+' N m '+sense(s.sumM));
 result(m.mode==='single'&&!s.balanced?'Reaction A needed for vertical balance only':'Reaction A',fmt(Math.abs(s.RA))+' N '+direction(s.RA));
 if(s.RB!==null)result('Reaction B',fmt(Math.abs(s.RB))+' N '+direction(s.RB));
 if(m.mode==='fixed')result('Holding moment of fixed support',fmt(Math.abs(s.sumM))+' N m '+sense(-s.sumM));
 const lifted=m.mode!=='fixed'&&(s.RA<0||(s.RB!==null&&s.RB<0));
 status(lifted?'The mathematical solution requires a downward reaction at a contact support. An unanchored support cannot provide this; lifting or tipping is possible.':m.mode==='fixed'?'The fixed support supplies the force and opposing moment needed for static equilibrium.':!s.balanced?'The beam is not in rotational equilibrium. It has a net '+sense(s.sumM)+' moment about the pivot.':m.mode==='multi'?'Equilibrium is satisfied using the specified extra reactions. Their values are not derived from this model.':'Both the forces and moments balance. The beam can remain at rest.',lifted||(!s.balanced&&m.mode!=='fixed'));
 const terms=s.rows.map(q=>'('+ln(q.x)+'-'+ln(m.a)+')\\cdot '+ln(q.f));
 for(const q of s.rows.filter(q=>q.k==='mass'&&(finite(q.massKg)||m.g>0)))work('Weight of '+q.name,['W&=mg','&='+ln(q.massKg??Math.abs(q.f)/m.g)+'\\cdot '+ln(m.g),'&\\approx '+ans(Math.abs(q.f),'N')]);
 work('Moments of the applied loads and known reactions about A',['\\sum\\tau_A&=\\sum_i(x_i-a)F_i',...terms.map((v,i)=>(i?'&\\quad+':'&=')+v),'&\\approx '+ans(s.sumM,'N\\,m')]);
 if(s.RB!==null)work('Use moments to find reaction B',['0&=\\sum\\tau_A+(b-a)R_B','R_B&=\\frac{-\\sum\\tau_A}{b-a}','&=\\frac{'+ln(-s.sumM)+'}{'+ln(m.b-m.a)+'}','&\\approx '+ans(s.RB,'N')]);
 if(m.mode==='fixed')work('Moment supplied by the fixed support',['\\tau_{\\mathrm{wall}}&=-\\sum\\tau_A','&='+ln(-s.sumM)+'\\,\\mathrm{N\\,m}']);
 work('Vertical force balance',['0&=R_A'+(s.RB!==null?'+R_B':'')+'+\\sum_i F_i','R_A&=-\\sum_i F_i'+(s.RB!==null?'-R_B':''),'&=-'+ln(s.sumF)+(s.RB!==null?'-'+ln(s.RB):''),'&\\approx '+ans(s.RA,'N')]);
}
export function barPhysics(w,l,r){if(!positive(w)||!finite(l)||!finite(r))throw Error('Enter a positive grip separation and both hand forces.');const net=l+r,tau=w/2*(r-l);if(!finite(net)||!finite(tau))throw Error('Values are too large.');return {net,tau};}
export function pedalPhysics(r,F,angle){if(!positive(r)||!nonnegative(F)||!finite(angle)||angle<0||angle>360)throw Error('Enter a positive crank length, non-negative force and an angle from 0 to 360 degrees.');let c=Math.cos(angle*Math.PI/180);if(Math.abs(c)<1e-14)c=0;const tau=c===0||F===0?0:-r*F*c;if(!finite(tau))throw Error('Values are too large.');return {tau,arm:Math.abs(r*c)};}
function barsCalc(){
 const fields=['eqBarWidth','eqLeftForce','eqRightForce'];currentRaw=fields.map(val).filter(x=>x.trim());const [w,l,r]=fields.map(id=>read(val(id))),lf=nonnegative(l)?l*Number(val('eqLeftDir')):null,rf=nonnegative(r)?r*Number(val('eqRightDir')):null;
 const x1=125,x2=515,y=145;let body=line(x1,y,x2,y)+circle(320,y,10)+t(320,175,'Steering axis')+t(320,24,'Top view • Forward ↑')+t(320,260,positive(w)?'Grip separation: '+fmt(w)+' m':'Grip separation unknown');
 const items=[];[[x1,lf,'Left hand'],[x2,rf,'Right hand']].forEach(([x,f,name])=>{if(finite(f)&&f!==0){body+=line(x,y,x,y-(f>0?85:-85),color.load,true)+t(x,y-(f>0?96:-100),name,'middle',13);}else body+=t(x,y+24,name+(f===0?' (0 N)':' (?)'),'middle',13);items.push(name+': '+(finite(f)?fmt(Math.abs(f))+' N '+(f>0?'forwards':f<0?'backwards':'(zero)'):'unknown'));});
 let s;try{if(lf===null||rf===null)throw Error('Enter both non-negative hand force magnitudes.');s=barPhysics(w,lf,rf);}catch(e){svg(body,'Handlebars seen from above with available forces.',290);legend(items);status(e.message,true);return;}
 if(s.net!==0){body+=line(320,y,320,y+(s.net>0?65:-65),color.support,true)+t(328,y+(s.net>0?80:-75),'Axis reaction','start',12);}
 body+=turnArc(320,y,s.tau,36)+t(320,285,'Applied turning effect: '+sense(s.tau));
 svg(body,'Top view of the handlebars, showing applied hand forces and the axis reaction if held.',310);legend([...items,'Axis reaction if held: '+fmt(Math.abs(s.net))+' N '+(s.net>0?'backwards':s.net<0?'forwards':'(zero)')]);
 result('Applied torque about steering axis',fmt(Math.abs(s.tau))+' N m '+sense(s.tau));result('Net applied force',fmt(Math.abs(s.net))+' N '+(s.net>0?'forwards':s.net<0?'backwards':'(zero)'));result('Counter-torque if held stationary',fmt(Math.abs(s.tau))+' N m '+sense(-s.tau));
 status(s.net===0&&s.tau!==0?'A pure force couple: the forces cancel but their moments add. The handlebars tend to turn '+sense(s.tau)+'.':s.tau===0?'The applied turning moments cancel.':'The hand forces create a net force and a turning moment. The steering axis supplies a reaction if held in place.');
 work('Torque about the steering axis',['\\tau&=(-d/2)F_L+(d/2)F_R','&='+ln(-w/2)+'\\cdot '+ln(lf)+'+'+ln(w/2)+'\\cdot '+ln(rf),'&\\approx '+ans(s.tau,'N\\,m')]);work('Net force along the bicycle',['F_{\\mathrm{net}}&=F_L+F_R','&='+ln(lf)+'+'+ln(rf),'&\\approx '+ans(s.net,'N')]);
}
function pedalCalc(){
 const fields=['eqCrank','eqPedalForce','eqAngle'];currentRaw=fields.map(val).filter(x=>x.trim());const [r,F,a]=fields.map(id=>read(val(id))),cx=320,cy=150;
 let body=circle(cx,cy,10)+t(cx-15,cy-16,'Axle','end',13)+line(100,cy,540,cy,'#8997a5',false,true)+t(320,25,'Side view • Angle from right-hand horizontal');
 const items=['Crank length: '+(positive(r)?fmt(r)+' m':'unknown/invalid'),'Downward force: '+(nonnegative(F)?fmt(F)+' N':'unknown/invalid'),'Angle: '+(finite(a)?fmt(a)+'°':'unknown/invalid')];
 if(finite(a)&&a>=0&&a<=360){const rad=a*Math.PI/180,x=cx+100*Math.cos(rad),y=cy-100*Math.sin(rad);body+=line(cx,cy,x,y)+circle(x,y,7)+t(x+12,y-10,'Pedal','start',13);if(nonnegative(F)&&F>0)body+=line(x,y,x,y+62,color.load,true)+t(x+12,y+65,'F','start',13);body+=line(x,y,cx,y,'#8997a5',false,true);}
 else body+=t(320,245,'Enter an angle to position the crank');
 let s;try{s=pedalPhysics(r,F,a);}catch(e){svg(body,'Crank with known geometry and force.',340);legend(items);status(e.message,true);return;}
 if(F>0)body+=line(cx,cy,cx,cy-65,color.support,true)+t(cx+12,cy-72,'Axle reaction','start',12);
 body+=turnArc(cx,cy,s.tau,35)+t(320,325,'Applied turning effect: '+sense(s.tau));
 svg(body,'Side view of pedal crank, downward force, and axle reaction if held.',355);legend([...items,'Perpendicular lever arm: '+fmt(s.arm)+' m','Upward axle reaction if held: '+fmt(F)+' N']);
 result('Perpendicular lever arm',fmt(s.arm)+' m');result('Applied torque',fmt(Math.abs(s.tau))+' N m '+sense(s.tau));result('Counter-torque if held stationary',fmt(Math.abs(s.tau))+' N m '+sense(-s.tau));
 status(s.tau===0?'The line of action passes through the axle, or the force is zero. There is no turning moment.':'The force tends to rotate the crank '+sense(s.tau)+'. The torque is greatest in magnitude when the crank is horizontal.');
 work('Perpendicular lever arm',['r_\\perp&=|r\\cos\\theta|','&=|'+ln(r)+'\\cos('+ln(a)+'^\\circ)|','&\\approx '+ans(s.arm,'m')]);work('Applied torque',['\\tau&=-Fr\\cos\\theta','&=-'+ln(F)+'\\cdot '+ln(r)+'\\cos('+ln(a)+'^\\circ)','&\\approx '+ans(s.tau,'N\\,m')]);
}
function refreshMode(){const mode=val('eqMode');$('eqBWrap').hidden=mode!=='two'&&mode!=='multi';$('eqExtraWrap').hidden=mode!=='multi';$('eqModeNote').textContent={single:'Leave one load magnitude or position blank to find the balancing value. The pivot itself cannot supply a moment.',two:'Enter all loads. The two vertical support reactions are calculated.',multi:'Enter all loads and specify the reactions of additional supports; only A and B are unknown.',fixed:'A fixed support provides both a reaction force and a resisting moment. Enter all applied loads.'}[mode];}
function calc(){ $('rigidResults').replaceChildren();$('rigidWorked').replaceChildren();try{const sc=val('eqScenario');if(sc==='bars')barsCalc();else if(sc==='pedal')pedalCalc();else{refreshMode();beamCalc();}}catch(e){status('Cannot calculate: '+e.message,true);console.error(e);}}
function loadExample(){const sc=val('eqScenario'),s=scenarios[sc];$('eqDescription').textContent=s.desc;$('eqBeam').hidden=!s.mode;$('eqBars').hidden=sc!=='bars';$('eqPedal').hidden=sc!=='pedal';
 if(s.mode){$('eqMode').value=s.mode;$('eqUnit').value='m';$('eqLength').value=s.L;$('eqA').value=s.a;$('eqB').value=s.b;$('eqLoads').replaceChildren();$('eqExtra').replaceChildren();s.loads.forEach(loadRow);(s.extra||[]).forEach(extraRow);}
 else if(sc==='bars'){for(const [k,v] of Object.entries({eqBarWidth:'0.60',eqLeftForce:'40.0',eqRightForce:'40.0',eqLeftDir:'1',eqRightDir:'-1'}))$(k).value=v;}
 else{for(const [k,v] of Object.entries({eqCrank:'0.170',eqPedalForce:'200',eqAngle:'0',eqAngleSlider:'0'}))$(k).value=v;}
 calc();
}
export function initialise(){
 for(const [code,[name,g]] of Object.entries(gravityByCode)){const o=node('option','',name+' ('+g+' N/kg)');o.value=code;$('beamPlanet').append(o);}
 $('beamPlanet').value='e';$('beamG').value=gravityByCode.e[1];
 $('eqScenario').addEventListener('change',loadExample);$('eqReset').addEventListener('click',loadExample);
 $('rigidForm').addEventListener('submit',e=>e.preventDefault());
 $('rigidForm').addEventListener('input',e=>{if(e.target.id==='beamG')$('beamPlanet').value='';if(e.target.id==='eqAngleSlider')$('eqAngle').value=e.target.value;if(e.target.id==='eqAngle'&&finite(read(e.target.value)))$('eqAngleSlider').value=read(e.target.value);if(e.target.id!=='beamPlanet'&&e.target.id!=='eqMode')calc();});
 $('rigidForm').addEventListener('change',e=>{if(e.target.id==='beamPlanet'&&gravityByCode[e.target.value])$('beamG').value=gravityByCode[e.target.value][1];if(e.target.id==='eqMode'&&val('eqMode')==='multi'&&!$('eqExtra').children.length)extraRow();calc();});
 $('rigidForm').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.classList.contains('eq-remove')){b.closest('.eq-load-row').remove();calc();}else if(b.id==='eqAddLoad'){loadRow();calc();}else if(b.id==='eqAddSupport'){extraRow();calc();}else if(b.id==='rigidClear'){
 const sc=val('eqScenario');if(sc==='bars'){['eqBarWidth','eqLeftForce','eqRightForce'].forEach(k=>$(k).value='');}else if(sc==='pedal'){['eqCrank','eqPedalForce','eqAngle'].forEach(k=>$(k).value='');}else{['eqLength','eqA','eqB'].forEach(k=>$(k).value='');for(const e of [...$('eqLoads').children,...$('eqExtra').children]){e.querySelector('.eq-x').value='';e.querySelector('.eq-f').value='';}}calc();}
 });
 loadExample();
}
