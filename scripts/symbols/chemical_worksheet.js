/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis. All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */
import { BANK } from "./chemical_worksheet_bank.js";

const TYPES = {
  molecular: "Molecular equations",
  ionic: "All ionic equations",
  net: "Net ionic reactions",
  dissociation: "Salt dissociation",
  half: "Redox half-equations",
  mixed: "Mixed molecular and ionic"
};
const DESCRIPTIONS = {
  molecular: "Balance complete chemical equations using formulas for reactants and products.",
  ionic: "Balance net ionic reactions, salt dissociation and redox half-equations; conserve both atoms and charge.",
  net: "Balance reactions with spectator ions removed. Conserve atoms and net charge.",
  dissociation: "Balance the formal separation of soluble ionic solids into aqueous ions.",
  half: "Balance oxidation and reduction half-equations, including electrons.",
  mixed: "A mixture of molecular equations, net ionic reactions, salt dissociation and redox half-equations."
};
const COUNTS = [5,10,15,20,25,30];

export function eligible(type, nontrivial = false) {
  return BANK.filter(q =>
    (type === "mixed" || (type === "ionic" ? q.type !== "molecular" : q.type === type))
    && (!nontrivial || [...q.left,...q.right].some(s => s[0] > 1)));
}

function shuffle(items, random) {
  const out = items.slice();
  for (let i=out.length-1;i>0;i--) {
    const j = Math.floor(random()*(i+1));
    [out[i],out[j]]=[out[j],out[i]];
  }
  return out;
}

// Draw from each reaction family before drawing a second from the same
// family. Avoids worksheets dominated by one large homologous series.
export function chooseQuestions(type, count, nontrivial = false, random = Math.random) {
  if (!COUNTS.includes(count)) throw Error("Invalid worksheet size.");
  const pool = eligible(type,nontrivial);
  if (pool.length < count) throw Error("Not enough equations match the selected options.");
  if (type === "mixed") {
    const molecularCount = Math.ceil(count/2), ionicCount = count-molecularCount;
    return shuffle([
      ...drawFamilies(pool.filter(q=>q.type==="molecular"),molecularCount,random),
      ...drawFamilies(pool.filter(q=>q.type!=="molecular"),ionicCount,random)
    ],random);
  }
  return drawFamilies(pool,count,random);
}
function drawFamilies(pool,count,random) {
  const groups = new Map();
  for (const q of pool) {
    const key=q.type+":"+q.group;
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key).push(q);
  }
  const buckets = shuffle([...groups.values()].map(g=>shuffle(g,random)),random);
  const selected=[];
  while (selected.length<count) {
    let added=0;
    for (const bucket of buckets) {
      if (bucket.length) {
        selected.push(bucket.pop());
        added++;
        if (selected.length===count) break;
      }
    }
    if (!added) throw Error("Not enough equations in this group.");
  }
  return shuffle(selected,random);
}

// Minimal, dependency-free PDF writer. Standard A4 points and Helvetica
// base fonts; chemical subscripts/superscripts are positioned separately.
// The PDF stream remains ASCII, making xref offsets exact.
const W=595.28, H=841.89;
const WIDTHS = {
  " ":278,"(":333,")":333,"[":278,"]":278,"+":584,"-":333,".":278,",":278,
  ":":278,";":278,"/":278,"_":556,
  A:667,B:667,C:722,D:722,E:667,F:611,G:778,H:722,I:278,J:500,K:667,L:556,M:833,
  N:722,O:778,P:667,Q:778,R:722,S:667,T:611,U:722,V:667,W:944,X:667,Y:667,Z:611,
  a:556,b:556,c:500,d:556,e:556,f:278,g:556,h:556,i:222,j:222,k:500,l:222,
  m:833,n:556,o:556,p:556,q:556,r:333,s:500,t:278,u:556,v:500,w:722,x:500,y:500,z:500
};
const measure=(text,size)=>[...text].reduce((n,c)=>n+(WIDTHS[c]??(/[0-9]/.test(c)?556:600)),0)*size/1000;
const n2=n=>Number(n.toFixed(2)).toString();
const ascii=s=>String(s).replace(/[\u2010-\u2015\u2212]/g,"-").replace(/[^\x20-\x7e]/g,"?");
const literal=s=>ascii(s).replace(/([\\()])/g,"\\$1");

function pdfText(text,x,y,size=11,bold=false) {
  return "BT /"+(bold?"F2":"F1")+" "+n2(size)+" Tf "+n2(x)+" "+n2(y)
    +" Td ("+literal(text)+") Tj ET\n";
}
function stroke(x1,y1,x2,y2,weight=.65) {
  return n2(weight)+" w "+n2(x1)+" "+n2(y1)+" m "+n2(x2)+" "+n2(y2)+" l S\n";
}
function tokenMetrics(kind,value,size) {
  const state=kind==="base" && /^\((?:aq|s|l|g)\)$/.test(value);
  const small=kind==="sub"||kind==="sup"||state;
  return { size:small?size*.73:size, dy:kind==="sup"?size*.43:kind==="sub"?-size*.23:0 };
}
// Both measure and draw through the same arrangement; every blank keeps
// identical space on the corresponding teacher answer key.
function equationLine(q,size,x,y,answers,draw) {
  const start=x;
  let out="";
  const text=(s,px,py,fs,bold=false)=>{
    if(draw) out+=pdfText(s,px,py,fs,bold);
  };
  const line=(x1,y1,x2,y2,weight)=>{
    if(draw) out+=stroke(x1,y1,x2,y2,weight);
  };
  const plus=()=>{
    x+=size*.43;
    text("+",x,y,size);
    x+=measure("+",size)+size*.43;
  };
  const side=species=>{
    for (let i=0;i<species.length;i++) {
      if(i) plus();
      const [coefficient,tokens]=species[i];
      const bw=size*1.67;
      if (answers) {
        const c=String(coefficient);
        text(c,x+(bw-measure(c,size))/2,y,size,true);
      } else {
        line(x,y-2.5,x+bw,y-2.5,.75);
      }
      x+=bw+size*.22;
      for (const [kind,value] of tokens) {
        const m=tokenMetrics(kind,value,size);
        text(value,x,y+m.dy,m.size);
        x+=measure(value,m.size);
      }
    }
  };
  side(q.left);
  x+=size*.6;
  const ay=y+size*.29, end=x+size*1.65;
  line(x,ay,end,ay,.9);
  line(end-size*.37,ay+size*.22,end,ay,.9);
  line(end-size*.37,ay-size*.22,end,ay,.9);
  x=end+size*.6;
  side(q.right);
  return {width:x-start,out};
}

export function equationFontSize(q) {
  const normal=14;
  const width=equationLine(q,normal,0,0,false,false).width;
  return Math.min(normal,normal*475/width);
}

function pageContent(sheet,answers,pageIndex,totalPages) {
  let p="0.13 0.18 0.24 rg 0.13 0.18 0.24 RG\n";
  p+=pdfText("PANGRAM WORLD  |  CHEMISTRY",43,H-43,10,true);
  p+=pdfText(answers?"Chemical equation balancing - Answer key":"Chemical equation balancing - Worksheet",43,H-68,20,true);
  p+=pdfText(TYPES[sheet.type]+"   |   "+sheet.questions.length+" questions   |   "+sheet.id,43,H-88,10);
  p+=stroke(43,H-99,W-43,H-99,.7);
  if (answers) {
    p+=pdfText("Smallest whole-number coefficients, including 1. Matches the worksheet ID above.",43,H-120,10);
  } else {
    p+=pdfText("Name: ______________________________________    Date: ____________________",43,H-120,10);
    p+=pdfText("Fill every blank with the smallest positive whole-number coefficients (include 1).",43,H-139,10);
    p+=pdfText("Do not change subscripts or charges. For ionic equations, conserve atoms and charge.",43,H-153,10);
  }
  const perPage=10;
  const subset=sheet.questions.slice(pageIndex*perPage,(pageIndex+1)*perPage);
  subset.forEach((q,i)=>{
    const index=pageIndex*perPage+i+1, y=H-191-i*59;
    p+=pdfText(index+".",43,y,12,true);
    const size=equationFontSize(q);
    p+=equationLine(q,size,67,y,answers,true).out;
    p+=pdfText(q.note||q.group,67,y-19,9);
    p+="0.78 0.82 0.86 RG\n"+stroke(43,y-31,W-43,y-31,.42)+"0.13 0.18 0.24 RG\n";
  });
  p+=stroke(43,54,W-43,54,.6);
  p+=pdfText("www.pangram-world.com  |  "+sheet.id,43,38,9);
  p+=pdfText("Page "+(pageIndex+1)+" of "+totalPages,W-103,38,9);
  return p;
}

export function makeWorksheetPDF(sheet,answers=false) {
  if (!sheet?.questions?.length || !TYPES[sheet.type]) throw Error("Generate a worksheet first.");
  const pages=Math.ceil(sheet.questions.length/10);
  const objects=[];
  const add=body=>{objects.push(body);return objects.length;};
  add("<< /Type /Catalog /Pages 2 0 R >>");
  add(""); // Page tree filled after the page objects.
  const regular=add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  const bold=add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");
  const pageIds=[];
  for (let i=0;i<pages;i++) {
    const stream=pageContent(sheet,answers,i,pages);
    const content=add("<< /Length "+stream.length+" >>\nstream\n"+stream+"endstream");
    pageIds.push(add("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+W+" "+H+"]"
      +" /Resources << /Font << /F1 "+regular+" 0 R /F2 "+bold+" 0 R >> >>"
      +" /Contents "+content+" 0 R >>"));
  }
  objects[1]="<< /Type /Pages /Count "+pages+" /Kids ["+pageIds.map(id=>id+" 0 R").join(" ")+"] >>";
  let pdf="%PDF-1.4\n";
  const offsets=[0];
  objects.forEach((body,i)=>{
    offsets.push(pdf.length);
    pdf+=(i+1)+" 0 obj\n"+body+"\nendobj\n";
  });
  const xref=pdf.length;
  pdf+="xref\n0 "+offsets.length+"\n0000000000 65535 f \n";
  for (const offset of offsets.slice(1)) pdf+=String(offset).padStart(10,"0")+" 00000 n \n";
  pdf+="trailer\n<< /Size "+offsets.length+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n";
  if (/[^\x00-\x7f]/.test(pdf)) throw Error("PDF contains an unsupported character.");
  return pdf;
}

function initialise() {
  const root=document.getElementById("chemicalWorksheet");
  if(!root) return;
  const $=id=>document.getElementById(id);
  let sheet=null;
  const type=$("cwType"), count=$("cwCount"), nontrivial=$("cwNontrivial");
  const list=$("cwQuestions"), status=$("cwStatus");

  function optionLabels() {
    for(const option of type.options) {
      option.textContent=TYPES[option.value]+" ("+eligible(option.value).length+")";
    }
  }
  function updateOptions() {
    const available=eligible(type.value,nontrivial.checked).length;
    $("cwModeHelp").textContent=DESCRIPTIONS[type.value];
    $("cwPool").textContent=available+" eligible equations";
    for(const option of count.options) option.disabled=Number(option.value)>available;
    if (Number(count.value)>available || !count.value) {
      count.value=String(COUNTS.filter(n=>n<=available).at(-1)||5);
    }
    $("cwGenerate").disabled=available<5;
    if(sheet) status.textContent="Options changed. Downloads still match the displayed worksheet. Generate a new worksheet to apply the new options.";
  }
  function formula([coefficient,tokens]) {
    const term=document.createElement("span");
    term.className="cw-term";
    const blank=document.createElement("span");
    blank.className="cw-blank";
    blank.setAttribute("aria-label","Blank coefficient");
    term.append(blank);
    for(const [kind,value] of tokens) {
      const part=document.createElement(kind==="sub"?"sub":kind==="sup"?"sup":"span");
      part.textContent=value;
      if (/^\((?:aq|s|l|g)\)$/.test(value)) part.className="cw-state";
      term.append(part);
    }
    return term;
  }
  function separator(text) {
    const el=document.createElement("span");
    el.className="cw-separator";
    el.textContent=text;
    return el;
  }
  function render() {
    list.replaceChildren();
    for(const q of sheet.questions) {
      const li=document.createElement("li");
      const eq=document.createElement("div");
      eq.className="cw-equation";
      const side=species=>species.forEach((s,i)=>{
        if(i) eq.append(separator("+"));
        eq.append(formula(s));
      });
      side(q.left); eq.append(separator("\u2192")); side(q.right);
      li.append(eq);
      const note=document.createElement("small");
      note.className="text-secondary";
      note.textContent=q.note||q.group;
      li.append(note);
      list.append(li);
    }
    $("cwPreview").hidden=false;
    $("cwGeneratedInfo").textContent=sheet.id+" | "+TYPES[sheet.type]+" | "+sheet.questions.length+" questions";
    $("cwWorksheetPdf").disabled=$("cwAnswersPdf").disabled=false;
    status.textContent="Worksheet ready. The two PDF files share the same worksheet ID and question order.";
  }
  function generate() {
    try {
      const questions=chooseQuestions(type.value,Number(count.value),nontrivial.checked);
      const bytes=new Uint8Array(4); crypto.getRandomValues(bytes);
      const code=Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("").toUpperCase();
      sheet={type:type.value,questions,id:"PW-CHEM-"+code};
      render();
    } catch (error) { status.textContent=error.message; }
  }
  function download(answers) {
    if (!sheet) return;
    try {
      const pdf=makeWorksheetPDF(sheet,answers);
      const url=URL.createObjectURL(new Blob([pdf],{type:"application/pdf"}));
      const a=document.createElement("a");
      a.href=url;
      a.download=sheet.id+(answers?"-answers.pdf":"-worksheet.pdf");
      document.body.append(a);
      a.click(); a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
      status.textContent=answers?"Answer key downloaded.":"Worksheet downloaded.";
    } catch (err) { status.textContent="Unable to create the PDF: "+err.message; }
  }
  $("cwGenerate").addEventListener("click",generate);
  $("cwWorksheetPdf").addEventListener("click",()=>download(false));
  $("cwAnswersPdf").addEventListener("click",()=>download(true));
  [type,count,nontrivial].forEach(el=>el.addEventListener("change",updateOptions));
  $("cwBankCount").textContent=String(BANK.length);
  optionLabels(); updateOptions();
}

if (typeof document!=="undefined") initialise();
