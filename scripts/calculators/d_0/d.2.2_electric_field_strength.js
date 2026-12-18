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
    E:{label:"Electric field strength (E)",symbol:"E",kind:"field",base:"NC",def:"NC"},
    V:{label:"Potential difference magnitude (V)",symbol:"|\\Delta V|",kind:"voltage",base:"V",def:"V"},
    d:{label:"Plate separation (d)",symbol:"d",kind:"distance",base:"m",def:"m",positive:true},
    F:{label:"Electric force magnitude (F)",symbol:"F",kind:"force",base:"N",def:"N"},
    q:{label:"Test charge (q)",symbol:"|q|",kind:"charge",base:"C",def:"uC",signed:true}
};
const MAIN=["E","V","d","F","q"];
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
// Magnitudes in a uniform electric field; the sign of a known charge
// determines the direction of its force relative to the field.
const RULES=[
    {name:"E = V/d",keys:["E","V","d"],p:{E:1,V:-1,d:1},out:"E",factors:["V"]},
    {name:"F = |q|E",keys:["F","q","E"],p:{F:1,q:-1,E:-1},out:"F",factors:["q","E"]}
];
function bounds(n,d,raw=n) {
    const mantissa=Number(Math.abs(raw).toExponential().split("e")[0]);
    const half=.5*10**(1-d)/mantissa, log=Math.log(n);
    return [log+Math.log1p(-half),log+Math.log1p(half)];
}
const scale=(b,p)=>p>=0?[b[0]*p,b[1]*p]:[b[1]*p,b[0]*p];
const plus=(a,b)=>[a[0]+b[0],a[1]+b[1]];
function relation(rule,entries,omit=""){
    let b=[0,0];
    for(const key of rule.keys)if(key!==omit)b=plus(b,scale(entries[key].bounds,rule.p[key]));
    return b;
}
function validate(rule,entries) {
    const y=entries[rule.out], fs=rule.factors.map(f=>entries[f]);
    if(y?.si>0&&fs.some(f=>f?.si===0))throw Error("The entered quantities contradict "+rule.name+": a zero factor gives zero "+FIELDS[rule.out].label.toLowerCase()+".");
    if(y?.si===0&&fs.every(f=>f&&f.si>0))throw Error("A zero result is inconsistent with the non-zero factors in "+rule.name+".");
    if(rule.keys.some(key=>!entries[key]||entries[key].si===0))return false;
    let residual=0;
    for(const key of rule.keys)residual+=rule.p[key]*Math.log(entries[key].si);
    if(Math.abs(residual)<1e-10)return false;
    const b=relation(rule,entries);
    if(b[0]>1e-10||b[1]<-1e-10)throw Error("The known quantities disagree with "+rule.name+". Check the units or clear a value to calculate it instead.");
    return true;
}
export function solveLinked(known){
    const rules=RULES,keys=MAIN,entries={},steps=[];
    for(const key of keys){
        if(!Object.hasOwn(known,key))continue;
        const x=known[key], f=FIELDS[key], n=x.si;
        if(!Number.isFinite(n)||(!f.signed&&n<0)||(f.positive&&n<=0))throw Error("Invalid "+f.label.toLowerCase()+".");
        const d=digits(x.raw);
        entries[key]={...x,si:Math.abs(n),sign:f.signed?Math.sign(n):null,digits:d,bounds:n===0?null:bounds(Math.abs(n),d,Number(norm(x.raw))),known:true};
    }
    let rounded=false;
    function add(rule,key,value,dependencies,bd,zero=false){
        const d=Math.min(15,...Object.values(dependencies).map(x=>x.digits));
        const entry={si:value,sign:null,digits:d,bounds:bd,known:false,raw:guard(value),unit:FIELDS[key].base};
        entries[key]=entry;steps.push({rule,key,entry,dependencies,zero});
    }
    for(let i=0;i<keys.length;i++){
        let changed=false;
        for(const rule of rules){
            rounded=validate(rule,entries)||rounded;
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
            const deps={};
            for(const f of rule.keys)if(f!==key){deps[f]=entries[f];include(entries[f].si,-Math.sign(power)*rule.p[f]);}
            const val=ratio(top,bottom,Math.abs(power)===2);
            add(rule,key,val,deps,scale(relation(rule,entries,key),-1/power));changed=true;
        }
        for(const rule of rules)rounded=validate(rule,entries)||rounded;
        if(!changed)break;
    }
    return {entries,steps,rounded,remaining:keys.filter(key=>!entries[key])};
}
export function direction(entries){
    const q=entries.q;
    if(entries.F?.si===0||entries.E?.si===0||q?.si===0)return "No electric force.";
    if(q?.known)return q.sign>0?"A positive charge experiences force along the electric field.":"A negative charge experiences force opposite to the electric field.";
    if(q)return "Charge magnitude determined; its sign is needed to determine force direction.";
    return "";
}
const symbols={q:"|q|",F:"F",E:"E",V:"|\\Delta V|",d:"d"};
const num=(x,group=false)=>latexNumber(typeof x==="number"?guard(x):x,group);
const frac=(a,b)=>"\\frac{"+a+"}{"+b+"}";
const times=a=>a.length?a.join("\\times "):"1";
const aligned=lines=>"\\begin{aligned}\n"+lines.join("\\\\\n")+"\n\\end{aligned}";
function formula(step,numeric){
    const {rule,key,dependencies}=step, power=rule.p[key],top=[],bottom=[];
    const inc=(s,p)=>{if(!p)return; (p>0?top:bottom).push(Math.abs(p)===1?s:s+"^{"+Math.abs(p)+"}");};
    for(const x of rule.keys)if(x!==key)inc(numeric?num(dependencies[x].si,true):symbols[x],-Math.sign(power)*rule.p[x]);
    let out=bottom.length?frac(times(top),times(bottom)):times(top);
    return Math.abs(power)===2?"\\sqrt{"+out+"}":out;
}
function fieldLine(step,format){
    const {key,entry,zero,dependencies}=step, f=FIELDS[key],base=UNITS[f.kind][f.base];
    if(zero){
        const context=Object.keys(dependencies).map(x=>symbols[x]+"="+num(dependencies[x].si)).join(",\\ ");
        return [symbols[key]+"&=0\\,"+base.latex+"\\quad\\left("+context+"\\right)"];
    }
    return [symbols[key]+"&="+formula(step,false),"&="+formula(step,true),"&\\approx "+num(format(entry.si,entry.digits))+"\\,"+base.latex];
}

export function initialise(){
    const $=id=>document.getElementById(id);
    const el=(tag,cls="",content="")=>{const node=document.createElement(tag);node.className=cls;if(content)node.textContent=content;return node;};
    const option=(select,value,label)=>{const o=el("option","",label);o.value=value;select.append(o);};
    const fields=new Map(), sig=$("sigFigCheckbox");
    const format=(n,d)=>scientificInput(sig.checked?formatToSigFigs(n,d):formatPlainNumber(n));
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
            input.id="electricInput-"+key; label.htmlFor=input.id;
            input.type="text";input.inputMode=f.signed?"text":"decimal";input.autocomplete="off";input.spellcheck=false;input.maxLength=100;
            input.placeholder="Leave blank to calculate";unit.id="electricUnit-"+key;unit.setAttribute("aria-label","Unit of "+f.label);
            for(const [code,u] of Object.entries(UNITS[f.kind]))option(unit,code,u.label);
            unit.value=f.def;
            const row=el("div","row g-2"),a=el("div","col-7"),b=el("div","col-5");
            a.append(input);b.append(unit);row.append(a,b);
            const status=el("div","small fw-semibold mt-1");status.id="electricReadout-"+key;input.setAttribute("aria-describedby",status.id);
            card.append(label,row,status);
            if(key==="q")card.append(el("p","small text-muted mb-0 mt-1","Use a negative sign for a negative charge. An inferred charge is a magnitude."));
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
    function addResult(step,prefix){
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
        const lines=fieldLine(step,format);
        if(control.unit.value!==f.base)lines.push("&\\approx "+num(formatted)+"\\,"+u.latex);
        const work=el("section","border rounded-3 p-3 mb-3");work.append(el("h3","h6 mb-2","Calculate "+(magnitude?f.label+" magnitude":f.label)));
        appendMath(work,lines);$(prefix+"Worked").append(work);
        return lines;
    }
    const prefix="electric";
    function calculate(){
        reset(MAIN,prefix);
        $("electricDirection").textContent="";
        $("electricEquivalence").textContent="";
        try{
            const solution=solveLinked(read(MAIN)), e=solution.entries, lines=[];
            if(e.E){
                const display=scientificText(format(e.E.si,e.E.digits));
                $("electricEquivalence").textContent=display+" N/C = "+display+" V/m";
            }
            $("electricDirection").textContent=direction(e);
            for(const step of solution.steps)lines.push(...addResult(step,prefix));
            if(lines.length){
                $("electricLatex").value=aligned(lines);$("electricLatexPanel").classList.remove("d-none");
            }
            let message=solution.steps.length?"Calculated "+solution.steps.length+(solution.steps.length===1?" unknown.":" unknowns."):"Enter two related quantities to start a calculation.";
            if(!solution.remaining.length)message=solution.steps.length?"All five quantities are determined.":"All entered quantities are consistent.";
            else if(solution.steps.length)message+=" More information is needed for: "+solution.remaining.map(k=>FIELDS[k].label).join(", ")+".";
            else if(Object.keys(e).length>=2)message="The supplied quantities do not yet determine another value. Enter two values in one equation, or add another independent known quantity.";
            if(e.E?.si===0&&e.V?.si===0&&!e.d)message+=" Zero field and zero potential difference do not determine the plate separation.";
            if(e.E?.si===0&&e.F?.si===0&&!e.q)message+=" Zero force in a zero field does not determine the charge.";
            if(e.q?.si===0&&e.F?.si===0&&!e.E)message+=" A neutral test charge cannot be used to determine the field from force.";
            if(solution.rounded)message+=" Redundant inputs agree within their supplied rounding precision.";
            status(prefix,message);
        }catch(e){reset(MAIN,prefix);$("electricDirection").textContent="";$("electricEquivalence").textContent="";status(prefix,e.message,true);}
    }
    function clear(){
        for(const key of MAIN){const f=fields.get(key);f.input.value="";f.unit.value=FIELDS[key].def;}
    }
    function put(key,value,unit){const f=fields.get(key);f.input.value=value;f.unit.value=unit;}
    setupFields(["E"],$("electricShared"),calculate);
    setupFields(["V","d"],$("electricPlates"),calculate);
    setupFields(["F","q"],$("electricForce"),calculate);
    sig.addEventListener("change",calculate);
    $("electricForm").addEventListener("submit",e=>e.preventDefault());
    $("electricClear").addEventListener("click",()=>{clear();calculate();fields.get("E").input.focus();});
    $("electricExample").addEventListener("click",()=>{clear();put("V","120.","V");put("d","3.00","cm");put("q","-2.00","uC");calculate();});
    $("electricCopyLatex").addEventListener("click",()=>copy($("electricLatex").value,$("electricCopyFeedback"),$("electricLatex")));
    for(const [id,latex] of [["electricPlateEquation","E=\\frac{|\\Delta V|}{d}"],["electricForceEquation","E=\\frac{F}{|q|}"],["electricUnitEquation","1\\,\\mathrm{N\\,C^{-1}}=1\\,\\mathrm{V\\,m^{-1}}"]])render($(id),latex);
    calculate();
}
