/*
 * Pangram World
 * Copyright c 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */
import { calculateSigFigs, formatToSigFigs, formatPlainNumber } from "../../utils/sig_fig_util.js";
import { scientificInput, scientificText } from "../../utils/scientific_notation.js";
import { latexNumber } from "../../utils/worked_latex.js";

const U=(label,factor,latex)=>({label,factor,latex});
export const UNITS={
    charge:{C:U("C",1,"\\mathrm{C}"),mC:U("mC",1e-3,"\\mathrm{mC}"),uC:U("µC",1e-6,"\\mu\\mathrm{C}"),nC:U("nC",1e-9,"\\mathrm{nC}"),pC:U("pC",1e-12,"\\mathrm{pC}"),fC:U("fC",1e-15,"\\mathrm{fC}"),e:U("e (elementary charge)",1.602176634e-19,"e")},
    distance:{m:U("m",1,"\\mathrm{m}"),cm:U("cm",1e-2,"\\mathrm{cm}"),mm:U("mm",1e-3,"\\mathrm{mm}"),um:U("µm",1e-6,"\\mu\\mathrm{m}"),nm:U("nm",1e-9,"\\mathrm{nm}"),pm:U("pm",1e-12,"\\mathrm{pm}"),fm:U("fm",1e-15,"\\mathrm{fm}"),km:U("km",1e3,"\\mathrm{km}")},
    force:{N:U("N",1,"\\mathrm{N}"),kN:U("kN",1e3,"\\mathrm{kN}"),mN:U("mN",1e-3,"\\mathrm{mN}"),uN:U("µN",1e-6,"\\mu\\mathrm{N}"),nN:U("nN",1e-9,"\\mathrm{nN}"),pN:U("pN",1e-12,"\\mathrm{pN}"),fN:U("fN",1e-15,"\\mathrm{fN}")},
    field:{NC:U("N/C",1,"\\mathrm{N\\,C^{-1}}"),Vm:U("V/m",1,"\\mathrm{V\\,m^{-1}}"),kNC:U("kN/C",1e3,"\\mathrm{kN\\,C^{-1}}"),kVm:U("kV/m",1e3,"\\mathrm{kV\\,m^{-1}}"),MVm:U("MV/m",1e6,"\\mathrm{MV\\,m^{-1}}"),Vcm:U("V/cm",1e2,"\\mathrm{V\\,cm^{-1}}")},
    voltage:{V:U("V",1,"\\mathrm{V}"),mV:U("mV",1e-3,"\\mathrm{mV}"),uV:U("µV",1e-6,"\\mu\\mathrm{V}"),kV:U("kV",1e3,"\\mathrm{kV}"),MV:U("MV",1e6,"\\mathrm{MV}")}
};
const FIELDS={
    Q:{label:"Source charge (q₁)",symbol:"|q_1|",kind:"charge",base:"C",def:"uC",signed:true},
    q:{label:"Second charge (q₂)",symbol:"|q_2|",kind:"charge",base:"C",def:"uC",signed:true},
    r:{label:"Separation (r)",symbol:"r",kind:"distance",base:"m",def:"m",positive:true},
    F:{label:"Electric force magnitude (F)",symbol:"F",kind:"force",base:"N",def:"N"},
    E:{label:"Electric field magnitude (E)",symbol:"E",kind:"field",base:"NC",def:"NC"},
    V:{label:"Potential difference magnitude (V)",symbol:"|\\Delta V|",kind:"voltage",base:"V",def:"V"},
    d:{label:"Plate separation (d)",symbol:"d",kind:"distance",base:"m",def:"m"},
    uniformE:{label:"Uniform electric field magnitude (E)",symbol:"E",kind:"field",base:"Vm",def:"Vm"}
};
FIELDS.d.positive=true;
const MAIN=["Q","q","r","F","E"], UNIFORM=["V","d","uniformE"];
const norm=s=>String(s).trim().replace(/\u2212/g,"-").replace(/,/g,".");
const digits=raw=>Math.min(15,calculateSigFigs(raw)||15);
const guard=n=>Number(n.toPrecision(15)).toString();
function checked(n,label="Result") {
    if(!Number.isFinite(n))throw Error(label+" is outside the numerical range of this calculator.");
    return Object.is(n,-0)?0:n;
}
export function readNumber(text,label,sign=false,strict=false) {
    const raw=norm(text);
    if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw))throw Error("Enter a valid number for "+label+". Decimal commas and scientific notation are accepted.");
    const n=checked(Number(raw),label);
    if(n===0&&/[1-9]/.test(raw.split(/e/i)[0]))throw Error(label+" is too small to represent.");
    if(strict&&n<=0)throw Error(label+" must be greater than zero.");
    if(!sign&&n<0)throw Error(label+" must not be negative.");
    return n;
}
function ratio(top,bottom,root=false) {
    let mantissa=1, exponent=0;
    for(const [values,dir] of [[top,1],[bottom,-1]])for(const x of values){
        if(!Number.isFinite(x)||x<=0)throw Error("A positive quantity is required for this calculation.");
        const [m,e]=x.toExponential().split("e").map(Number);
        mantissa=dir===1?mantissa*m:mantissa/m; exponent+=dir*e;
    }
    if(root){if(exponent%2){mantissa*=10;exponent--;} mantissa=Math.sqrt(mantissa);exponent/=2;}
    const v=checked(Number(String(mantissa)+"e"+exponent));
    if(v===0)throw Error("The result is too small to represent.");
    return v;
}
function convert(n,kind,from,to) {
    if(n===0)return 0;
    return Math.sign(n)*ratio([Math.abs(n),UNITS[kind][from].factor],[UNITS[kind][to].factor]);
}
// 2022 CODATA vacuum permittivity; approximate static relative permittivities
// from OpenStax Physics, Appendix A (Table A22). Material values are illustrative.
export const MEDIA={
    vacuum:["Vacuum","1"],air:["Dry air","1.00059"],water:["Water (approx.)","8.0e1"],
    teflon:["PTFE (Teflon)","2.1"],polystyrene:["Polystyrene","2.56"],silicone:["Silicone oil","2.5"],
    glass:["Pyrex glass","5.6"],paper:["Paper","3.7"],nylon:["Nylon","3.4"],quartz:["Fused quartz","4.3"]
};
export function mediumConstant(reference,medium,custom="") {
    const ib=reference==="ib";
    const e0=ib?1/(4*Math.PI*8.99e9):8.8541878188e-12;
    const k0=ib?8.99e9:1/(4*Math.PI*e0);
    const refDigits=ib?3:11;
    let er,epsilon,k,kdigits,edigits,erdigits,raw,mode;
    if(Object.hasOwn(MEDIA,medium)||medium==="customRelative"){
        raw=medium==="customRelative"?norm(custom):MEDIA[medium][1];
        er=readNumber(raw,"Relative permittivity",false,true);
        erdigits=medium==="vacuum"?15:digits(raw);
        k=ratio([k0],[er]); epsilon=ratio([e0,er],[]);
        kdigits=edigits=Math.min(refDigits,erdigits); mode="relative";
    }else if(medium==="customAbsolute"){
        raw=norm(custom);epsilon=readNumber(raw,"Absolute permittivity",false,true);
        k=ratio([1],[4*Math.PI,epsilon]); er=ratio([epsilon],[e0]);
        kdigits=edigits=digits(raw);erdigits=Math.min(refDigits,edigits);mode="absolute";
    }else if(medium==="customK"){
        raw=norm(custom);k=readNumber(raw,"Coulomb constant",false,true);
        epsilon=ratio([1],[4*Math.PI,k]);er=ratio([epsilon],[e0]);
        kdigits=edigits=digits(raw);erdigits=Math.min(refDigits,kdigits);mode="k";
    }else throw Error("Choose a medium.");
    return {k,k0,e0,er,epsilon,kdigits,edigits,erdigits,refDigits,mode,raw,ib};
}
// Each relationship is written as product of quantities raised to powers = 1.
// Charge signs are retained independently; magnitudes determine F and E.
const RULES=[
    {name:"Coulomb's law",keys:["F","Q","q","r"],p:{F:1,Q:-1,q:-1,r:2},kp:-1,out:"F",factors:["Q","q"]},
    {name:"Point-charge field",keys:["E","Q","r"],p:{E:1,Q:-1,r:2},kp:-1,out:"E",factors:["Q"]},
    {name:"Force in an electric field",keys:["F","q","E"],p:{F:1,q:-1,E:-1},kp:0,out:"F",factors:["q","E"]}
];
const UNIFORM_RULE={name:"Uniform electric field",keys:["uniformE","V","d"],p:{uniformE:1,V:-1,d:1},kp:0,out:"uniformE",factors:["V"]};
function bounds(n,d,raw=n) {
    const mantissa=Number(Math.abs(raw).toExponential().split("e")[0]);
    const half=.5*10**(1-d)/mantissa, log=Math.log(n);
    return [log+Math.log1p(-half),log+Math.log1p(half)];
}
const scale=(b,p)=>p>=0?[b[0]*p,b[1]*p]:[b[1]*p,b[0]*p];
const plus=(a,b)=>[a[0]+b[0],a[1]+b[1]];
function relation(rule,entries,kb,omit=""){
    let b=scale(kb,rule.kp);
    for(const key of rule.keys)if(key!==omit)b=plus(b,scale(entries[key].bounds,rule.p[key]));
    return b;
}
function validate(rule,entries,k,kb) {
    const y=entries[rule.out], fs=rule.factors.map(f=>entries[f]);
    if(y?.si>0&&fs.some(f=>f?.si===0))throw Error("The entered quantities contradict "+rule.name+": a zero factor gives zero "+FIELDS[rule.out].label.toLowerCase()+".");
    if(y?.si===0&&fs.every(f=>f&&f.si>0))throw Error("A zero result is inconsistent with the non-zero factors in "+rule.name+".");
    if(rule.keys.some(key=>!entries[key]||entries[key].si===0))return false;
    let residual=rule.kp*Math.log(k);
    for(const key of rule.keys)residual+=rule.p[key]*Math.log(entries[key].si);
    if(Math.abs(residual)<1e-10)return false;
    const b=relation(rule,entries,kb);
    if(b[0]>1e-10||b[1]<-1e-10)throw Error("The known quantities disagree with "+rule.name+". Check the units or clear a value to calculate it instead.");
    return true;
}
export function solveLinked(known,constant,uniform=false){
    const rules=uniform?[UNIFORM_RULE]:RULES, keys=uniform?UNIFORM:MAIN;
    const k=uniform?1:constant.k,kd=uniform?15:constant.kdigits;
    if(!Number.isFinite(k)||k<=0)throw Error("Coulomb constant must be positive.");
    const kb=bounds(k,kd),entries={},steps=[];
    for(const key of keys){
        if(!Object.hasOwn(known,key))continue;
        const x=known[key], f=FIELDS[key], n=x.si;
        if(!Number.isFinite(n)||(!f.signed&&n<0)||(f.positive&&n<=0))throw Error("Invalid "+f.label.toLowerCase()+".");
        const d=digits(x.raw);
        entries[key]={...x,si:Math.abs(n),sign:f.signed?Math.sign(n):null,digits:d,bounds:n===0?null:bounds(Math.abs(n),d,Number(norm(x.raw))),known:true};
    }
    let rounded=false;
    function add(rule,key,value,dependencies,bd,zero=false){
        const d=Math.min(rule.kp?kd:15,...Object.values(dependencies).map(x=>x.digits));
        const entry={si:value,sign:null,digits:d,bounds:bd,known:false,raw:guard(value),unit:FIELDS[key].base};
        entries[key]=entry;steps.push({rule,key,entry,dependencies,zero});
    }
    for(let i=0;i<keys.length;i++){
        let changed=false;
        for(const rule of rules){
            rounded=validate(rule,entries,k,kb)||rounded;
            const y=entries[rule.out], zeroFactor=rule.factors.find(f=>entries[f]?.si===0);
            if(!y&&zeroFactor){add(rule,rule.out,0,{[zeroFactor]:entries[zeroFactor]},null,true);changed=true;continue;}
            if(y?.si===0){
                const missing=rule.factors.filter(f=>!entries[f]);
                if(missing.length===1&&rule.factors.filter(f=>f!==missing[0]).every(f=>entries[f]?.si>0)){
                    const deps=Object.fromEntries([rule.out,...rule.factors.filter(f=>f!==missing[0])].map(x=>[x,entries[x]]));
                    add(rule,missing[0],0,deps,null,true);changed=true;continue;
                }
            }
            const missing=rule.keys.filter(key=>!entries[key]);
            if(missing.length!==1||rule.keys.some(key=>entries[key]?.si===0))continue;
            const key=missing[0],power=rule.p[key],top=[],bottom=[];
            const include=(n,p)=>{for(let j=0;j<Math.abs(p);j++)(p>0?top:bottom).push(n);};
            include(k,-Math.sign(power)*rule.kp);
            const deps={};
            for(const f of rule.keys)if(f!==key){deps[f]=entries[f];include(entries[f].si,-Math.sign(power)*rule.p[f]);}
            const val=ratio(top,bottom,Math.abs(power)===2);
            add(rule,key,val,deps,scale(relation(rule,entries,kb,key),-1/power));changed=true;
        }
        for(const rule of rules)rounded=validate(rule,entries,k,kb)||rounded;
        if(!changed)break;
    }
    return {entries,steps,rounded,remaining:keys.filter(key=>!entries[key])};
}
export function forceDirection(entries) {
    const a=entries.Q,b=entries.q;
    if(a?.si===0||b?.si===0||entries.F?.si===0)return "Zero force.";
    if(a?.known&&b?.known)return a.sign===b.sign?"Repulsive force (like charges).":"Attractive force (opposite charges).";
    if(entries.F)return "Force magnitude determined; attraction or repulsion needs both charge signs.";
    return "";
}
const symbols={Q:"|q_1|",q:"|q_2|",r:"r",F:"F",E:"E",V:"|\\Delta V|",d:"d",uniformE:"E"};
const num=(x,group=false)=>latexNumber(typeof x==="number"?guard(x):x,group);
const frac=(a,b)=>"\\frac{"+a+"}{"+b+"}";
const times=a=>a.length?a.join("\\times "):"1";
const aligned=lines=>"\\begin{aligned}\n"+lines.join("\\\\\n")+"\n\\end{aligned}";
function formula(step,k,numeric){
    const {rule,key,dependencies}=step, power=rule.p[key],top=[],bottom=[];
    const inc=(s,p)=>{if(!p)return; (p>0?top:bottom).push(Math.abs(p)===1?s:s+"^{"+Math.abs(p)+"}");};
    inc(numeric?num(k,true):"k",-Math.sign(power)*rule.kp);
    for(const x of rule.keys)if(x!==key)inc(numeric?num(dependencies[x].si,true):symbols[x],-Math.sign(power)*rule.p[x]);
    let out=bottom.length?frac(times(top),times(bottom)):times(top);
    return Math.abs(power)===2?"\\sqrt{"+out+"}":out;
}
function fieldLine(step,k,format){
    const {key,entry,zero,dependencies}=step, f=FIELDS[key],base=UNITS[f.kind][f.base];
    if(zero){
        const context=Object.keys(dependencies).map(x=>symbols[x]+"="+num(dependencies[x].si)).join(",\\ ");
        return [symbols[key]+"&=0\\,"+base.latex+"\\quad\\left("+context+"\\right)"];
    }
    return [symbols[key]+"&="+formula(step,k,false),"&="+formula(step,k,true),"&\\approx "+num(format(entry.si,entry.digits))+"\\,"+base.latex];
}

export function initialise(){
    const $=id=>document.getElementById(id);
    const el=(tag,cls="",content="")=>{const node=document.createElement(tag);node.className=cls;if(content)node.textContent=content;return node;};
    const option=(select,value,label)=>{const o=el("option","",label);o.value=value;select.append(o);};
    const fields=new Map(), sig=$("sigFigCheckbox");
    const format=(n,d)=>scientificInput(sig.checked?formatToSigFigs(n,d):formatPlainNumber(n));
    const show=(n,d)=>scientificText(format(n,d));
    function render(host,latex){
        host.textContent=latex;
        try{window.katex?.render(latex,host,{displayMode:true,throwOnError:true,trust:false});}catch{host.textContent=latex;}
    }
    function appendMath(host,lines){
        for(let i=0;i<lines.length;i+=3){
            const part=el("div","calculator-equation overflow-auto mb-2");part.style.display="block";part.style.textAlign="center";
            render(part,aligned(lines.slice(i,i+3)));host.append(part);
        }
    }
    async function copy(value,feedback,area=null){
        if(!value)return;
        try{await navigator.clipboard.writeText(value);feedback.textContent="Copied.";}
        catch{
            feedback.replaceChildren();
            const t=area||el("textarea","form-control mt-2");
            if(!area){t.value=value;t.readOnly=true;feedback.append(t);}
            t.focus();t.select();feedback.append(document.createTextNode(" Selected. Press Ctrl+C to copy."));
        }
    }
    function setupFields(keys,host,calculate){
        for(const key of keys){
            const f=FIELDS[key],card=el("div","border rounded-3 bg-light p-3 mb-3");
            const label=el("label","form-label fw-bold",f.label), input=el("input","form-control"),unit=el("select","form-select");
            input.id="coulombInput-"+key; label.htmlFor=input.id;
            input.type="text";input.inputMode=f.signed?"text":"decimal";input.autocomplete="off";input.spellcheck=false;input.maxLength=100;
            input.placeholder="Leave blank to calculate";unit.id="coulombUnit-"+key;unit.setAttribute("aria-label","Unit of "+f.label);
            for(const [code,u] of Object.entries(UNITS[f.kind]))option(unit,code,u.label);
            unit.value=f.def;
            const row=el("div","row g-2"),a=el("div","col-7"),b=el("div","col-5");
            a.append(input);b.append(unit);row.append(a,b);
            const status=el("div","small fw-semibold mt-1");status.id="coulombReadout-"+key;input.setAttribute("aria-describedby",status.id);
            card.append(label,row,status);
            if(key==="Q")card.append(el("p","small text-muted mb-0 mt-1","The point charge producing the field."));
            if(key==="q")card.append(el("p","small text-muted mb-0 mt-1","Optional for field strength alone. Use a negative sign for a negative charge."));
            if(key==="r")card.append(el("p","small text-muted mb-0 mt-1","Distance between the charges, or from the source charge to the field point."));
            host.append(card);fields.set(key,{input,unit,status});
            input.addEventListener("input",calculate);unit.addEventListener("change",calculate);
        }
    }
    function read(keys){
        const known={};
        for(const key of keys){
            const f=FIELDS[key],control=fields.get(key),raw=norm(control.input.value);
            if(!raw)continue;
            const n=readNumber(raw,f.label,f.signed,f.positive);
            const si=convert(n,f.kind,control.unit.value,f.base);
            known[key]={si,raw,unit:control.unit.value};
        }
        return known;
    }
    function reset(keys,prefix){
        for(const key of keys){
            const f=fields.get(key);f.input.placeholder="Leave blank to calculate";delete f.input.dataset.result;
            f.input.classList.remove("border-primary");f.status.textContent="";f.status.classList.remove("text-primary");
        }
        $(prefix+"Results").replaceChildren();$(prefix+"Worked").replaceChildren();$(prefix+"Latex").value="";
        $(prefix+"LatexPanel").classList.add("d-none");$(prefix+"CopyFeedback").textContent="";
    }
    function status(prefix,message,error=false){
        $(prefix+"StatusHeading").textContent=error?"Check your inputs":"Solution status";
        $(prefix+"Status").textContent=message;
        const box=$(prefix+"StatusBox");box.classList.toggle("alert-warning",error);box.classList.toggle("bg-light",!error);
    }
    function addResult(step,prefix,k){
        const {key,entry}=step, f=FIELDS[key],control=fields.get(key),u=UNITS[f.kind][control.unit.value];
        const n=convert(entry.si,f.kind,f.base,control.unit.value),formatted=format(n,entry.digits),shown=scientificText(formatted);
        const magnitude=f.signed&&entry.si!==0;
        control.input.placeholder=formatted;control.input.dataset.result=formatted;control.input.classList.add("border-primary");
        control.status.classList.add("text-primary");
        control.status.textContent="Calculated "+(magnitude?"magnitude (sign unknown)":"value")+": "+shown+" "+u.label;
        const card=el("div","border rounded-3 bg-light p-3 mb-2");card.dataset.quantity=key;
        card.append(el("div","small fw-bold mb-1",magnitude?f.label+" magnitude":f.label),el("div","fs-4 fw-bold text-break mb-2",shown+" "+u.label));
        const copyBtn=el("button","btn btn-sm btn-outline-secondary","Copy value");copyBtn.type="button";copyBtn.addEventListener("click",()=>copy(formatted,$(prefix+"CopyFeedback")));
        card.append(copyBtn);$(prefix+"Results").append(card);
        const lines=fieldLine(step,k,format);
        if(control.unit.value!==f.base)lines.push("&\\approx "+num(formatted)+"\\,"+u.latex);
        const work=el("section","border rounded-3 p-3 mb-3");work.append(el("h3","h6 mb-2","Calculate "+(magnitude?f.label+" magnitude":f.label)));
        appendMath(work,lines);$(prefix+"Worked").append(work);
        return lines;
    }
    const epsUnit="\\mathrm{F\\,m^{-1}}",kUnit="\\mathrm{N\\,m^2\\,C^{-2}}";
    function constantLines(c){
        const out=[];
        if(c.ib)out.push("k_0&="+num("8.99e9")+"\\,"+kUnit,"\\varepsilon_0&="+frac("1","4\\pi k_0")+"\\approx "+num(format(c.e0,c.refDigits))+"\\,"+epsUnit);
        else out.push("\\varepsilon_0&="+num("8.8541878188e-12")+"\\,"+epsUnit,"k_0&="+frac("1","4\\pi\\varepsilon_0")+"\\approx "+num(format(c.k0,c.refDigits))+"\\,"+kUnit);
        if(c.mode==="relative"){
            out.push("\\varepsilon_r&="+num(c.raw),"\\varepsilon&=\\varepsilon_r\\varepsilon_0="+num(c.er,true)+"\\times "+num(c.e0,true)+"\\approx "+num(format(c.epsilon,c.edigits))+"\\,"+epsUnit,
                "k&="+frac("k_0","\\varepsilon_r")+"="+frac(num(c.k0,true),num(c.er,true))+"\\approx "+num(format(c.k,c.kdigits))+"\\,"+kUnit);
        }else if(c.mode==="absolute"){
            out.push("\\varepsilon&="+num(c.raw)+"\\,"+epsUnit,"k&="+frac("1","4\\pi\\varepsilon")+"="+frac("1","4\\pi "+num(c.epsilon,true))+"\\approx "+num(format(c.k,c.kdigits))+"\\,"+kUnit,
                "\\varepsilon_r&="+frac("\\varepsilon","\\varepsilon_0")+"\\approx "+num(format(c.er,c.erdigits)));
        }else{
            out.push("k&="+num(c.raw)+"\\,"+kUnit,"\\varepsilon&="+frac("1","4\\pi k")+"="+frac("1","4\\pi "+num(c.k,true))+"\\approx "+num(format(c.epsilon,c.edigits))+"\\,"+epsUnit,
                "\\varepsilon_r&="+frac("\\varepsilon","\\varepsilon_0")+"\\approx "+num(format(c.er,c.erdigits)));
        }
        return out;
    }
    function updateMedium(){
        const code=$("coulombMedium").value, custom=code.startsWith("custom");
        $("coulombCustomPanel").classList.toggle("d-none",!custom);
        const options={customRelative:["Relative permittivity (εᵣ)","e.g. 2.5"],customAbsolute:["Absolute permittivity (ε), F/m","e.g. 2.21e-11"],customK:["Coulomb constant (k), N m²/C²","e.g. 4.00e9"]};
        if(custom){const [label,placeholder]=options[code];$("coulombCustomLabel").textContent=label;$("coulombCustom").placeholder=placeholder;}
        const reference=$("coulombReference").value;
        return mediumConstant(reference,code,$("coulombCustom").value);
    }
    function workPanel(prefix,lines){
        $(prefix+"Latex").value=aligned(lines);$(prefix+"LatexPanel").classList.remove("d-none");
    }
    function calculateMain(){
        const p="coulomb";reset(MAIN,p);
        $("coulombConstantWork").replaceChildren();$("coulombK").textContent="—";$("coulombEpsilon").textContent="—";$("coulombEr").textContent="—";
        $("coulombDirection").textContent="";$("coulombFieldDirection").textContent="";$("coulombMediumNotice").textContent="";
        let c,lines;
        try{
            c=updateMedium();
            $("coulombK").textContent=show(c.k,c.kdigits)+" N m²/C²";
            $("coulombK").dataset.result=format(c.k,c.kdigits);
            $("coulombEpsilon").textContent=show(c.epsilon,c.edigits)+" F/m";
            $("coulombEr").textContent=$("coulombMedium").value==="vacuum"?"1 (exact)":show(c.er,c.erdigits);
            if(c.er<1-1e-12)$("coulombMediumNotice").textContent="Relative permittivity below 1 is not typical of static ordinary dielectrics. Treat this as a hypothetical model.";
            lines=constantLines(c);appendMath($("coulombConstantWork"),lines);
        }catch(e){delete $("coulombK").dataset.result;status(p,e.message,true);return;}
        try{
            const solution=solveLinked(read(MAIN),c);
            const e=solution.entries;
            $("coulombDirection").textContent=forceDirection(e);
            $("coulombFieldDirection").textContent=e.Q?.si===0?"Zero field from the source.":e.Q?.known?"Source field points "+(e.Q.sign<0?"towards":"away from")+" q₁.":e.E?.si>0?"Source charge sign is needed to determine field direction.":"";
            for(const step of solution.steps)lines.push(...addResult(step,p,c.k));
            workPanel(p,lines);
            const remaining=solution.remaining.map(key=>FIELDS[key].label).join(", ");
            let message=solution.steps.length?"Calculated "+solution.steps.length+(solution.steps.length===1?" unknown.":" unknowns."):"Enter any known quantities and leave the unknowns blank.";
            if(!remaining)message=solution.steps.length?"All five quantities are determined.":"All entered quantities are consistent.";
            else if(solution.steps.length)message+=" More information is needed for: "+remaining+".";
            if(solution.rounded)message+=" Redundant inputs agree within their supplied rounding precision.";
            status(p,message);
        }catch(e){
            reset(MAIN,p);$("coulombDirection").textContent="";$("coulombFieldDirection").textContent="";
            workPanel(p,constantLines(c));status(p,e.message,true);
        }
    }
    function calculateUniform(){
        const p="uniform";reset(UNIFORM,p);
        try{
            const solution=solveLinked(read(UNIFORM),null,true),lines=[];
            for(const step of solution.steps)lines.push(...addResult(step,p,1));
            if(lines.length)workPanel(p,lines);
            status(p,solution.remaining.length?(lines.length?"Calculated the available unknown.":"Enter two known quantities, or leave the output blank."):"All three quantities are determined."+(solution.rounded?" Entered values agree within their rounding precision.":""));
        }catch(e){reset(UNIFORM,p);status(p,e.message,true);}
    }
    function clear(keys){
        for(const key of keys){const c=fields.get(key);c.input.value="";c.unit.value=FIELDS[key].def;}
    }
    function put(key,value,unit){const c=fields.get(key);c.input.value=value;c.unit.value=unit;}
    for(const [code,[label,value]] of Object.entries(MEDIA))option($("coulombMedium"),code,code==="vacuum"?label:label+" (εᵣ ≈ "+Number(value)+")");
    for(const [code,label] of [["customRelative","Custom relative permittivity"],["customAbsolute","Custom absolute permittivity"],["customK","Custom Coulomb constant"]])option($("coulombMedium"),code,label);
    setupFields(MAIN,$("coulombInputs"),calculateMain);
    setupFields(UNIFORM,$("uniformInputs"),calculateUniform);
    $("coulombMedium").addEventListener("change",()=>{$("coulombCustom").value="";calculateMain();});
    $("coulombReference").addEventListener("change",calculateMain);$("coulombCustom").addEventListener("input",calculateMain);
    sig.addEventListener("change",()=>{calculateMain();calculateUniform();});
    $("coulombForm").addEventListener("submit",e=>e.preventDefault());
    $("uniformForm").addEventListener("submit",e=>e.preventDefault());
    $("coulombClear").addEventListener("click",()=>{clear(MAIN);calculateMain();fields.get("Q").input.focus();});
    $("uniformClear").addEventListener("click",()=>{clear(UNIFORM);calculateUniform();fields.get("V").input.focus();});
    $("coulombExample").addEventListener("click",()=>{clear(MAIN);$("coulombReference").value="ib";$("coulombMedium").value="vacuum";$("coulombCustom").value="";put("Q","3.00","uC");put("q","-2.00","uC");put("r","0.200","m");calculateMain();});
    $("uniformExample").addEventListener("click",()=>{clear(UNIFORM);put("V","120.","V");put("d","3.00","cm");calculateUniform();});
    for(const prefix of ["coulomb","uniform"])$(prefix+"CopyLatex").addEventListener("click",()=>copy($(prefix+"Latex").value,$(prefix+"CopyFeedback"),$(prefix+"Latex")));
    $("coulombCopyK").addEventListener("click",()=>copy($("coulombK").dataset.result,$("coulombCopyFeedback")));
    for(const [host,formula] of [[$("coulombEquation"),"F=k\\frac{|q_1q_2|}{r^2}"],[$("coulombFieldEquation"),"E=\\frac{F}{|q_2|}=k\\frac{|q_1|}{r^2}"],[$("uniformEquation"),"E=\\frac{|\\Delta V|}{d}"]])render(host,formula);
    calculateMain();calculateUniform();
}
