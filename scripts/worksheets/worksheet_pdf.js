/* Pangram World | Copyright 2026 Paul S. Davis. All rights reserved. */
const W=595.28,H=841.89,M=43,R=W-M;
// Standard Helvetica / WinAnsi. All generated PDF streams are ASCII with
// escaped byte codes for the handful of mathematical glyphs.
const widths={" ":278,"(":333,")":333,"+":584,"-":333,".":278,",":278,":":278,";":278,"/":278,"=":584,"%":889,"_":556,
 A:667,B:667,C:722,D:722,E:667,F:611,G:778,H:722,I:278,J:500,K:667,L:556,M:833,N:722,O:778,P:667,Q:778,R:722,S:667,T:611,U:722,V:667,W:944,X:667,Y:667,Z:611,
 a:556,b:556,c:500,d:556,e:556,f:278,g:556,h:556,i:222,j:222,k:500,l:222,m:833,n:556,o:556,p:556,q:556,r:333,s:500,t:278,u:556,v:500,w:722,x:500,y:500,z:500};
const n2=n=>Number(n.toFixed(2)).toString();
// Keep PDF source ASCII while rendering the mathematical glyphs through WinAnsi.
const pretty=s=>String(s).replace(/Ω/g,'ohms').replace(/π/g,'pi').replace(/−/g,'-');
const codes={'±':'261','×':'327','µ':'265','°':'260','½':'275','²':'262','³':'263'};
const escape=s=>[...s].map(c=>codes[c]?'\\'+codes[c]:'\\()'.includes(c)?'\\'+c:c).join('');
function glyphs(s,size){
 const parts=[];let last=0;
 const t=pretty(s);
 for(const m of t.matchAll(/\^\(?(-?\d+(?:\.\d+)?)\)?/g)){
  if(m.index>last)parts.push([t.slice(last,m.index),size,0]);
  parts.push([m[1],size*.72,size*.42]);last=m.index+m[0].length;
 }
 if(last<t.length)parts.push([t.slice(last),size,0]);return parts;
}
const measure=(s,size,bold=false)=>glyphs(s,size).reduce((total,[str,fs])=>total+[...str].reduce((n,c)=>n+(widths[c]??(/[0-9]/.test(c)?556:640)),0)*fs/1000*(bold?1.12:1),0);
function text(s,x,y,size=11,bold=false){
 let p='';
 for(const [str,fs,dy] of glyphs(s,size)){
  p+='BT /'+(bold?'F2':'F1')+' '+n2(fs)+' Tf 1 0 0 1 '+n2(x)+' '+n2(y+dy)+' Tm ('+escape(str)+') Tj ET\n';
  x+=[...str].reduce((n,c)=>n+(widths[c]??(/[0-9]/.test(c)?556:640)),0)*fs/1000;
 }
 return p;
}
function wrap(s,size,width,bold=false){
 // Keep a value and its power of ten together.
 const words=s.replace(/ (?:x|×) 10\^/g,'\u0001×\u000110^').split(/\s+/).map(w=>w.replace(/\u0001/g,' '));
 const lines=[];let line='';
 for(const word of words){
  const next=line?line+' '+word:word;
  if(line&&measure(next,size,bold)>width){lines.push(line);line=word;}else line=next;
 }
 if(line)lines.push(line);
 return lines;
}
const line=(x,y,x2,y2,w=.6)=>n2(w)+' w '+n2(x)+' '+n2(y)+' m '+n2(x2)+' '+n2(y2)+' l S\n';
function pages(sheet,answers){
 const chunks=[];let page=[],used=0;
 for(const [idx,q] of sheet.questions.entries()){
  const extended=Number.isInteger(q.writingLines);
  const prompt=extended?String(q.prompt).split(/\r?\n/).flatMap(p=>wrap(p,11,R-M-30)):wrap(q.prompt,11,R-M-30);
  const work=answers?(extended?String(q.working).split(/\r?\n/).flatMap(p=>wrap(p,10,R-M-30)):wrap(q.working,10,R-M-30)):[];
  const answer=answers?(extended?String(q.answer).split(/\r?\n/).flatMap(p=>wrap(p,11,R-M-80)):[q.answer]):[];
  const writingLines=Number.isInteger(q.writingLines)?Math.max(3,Math.min(7,q.writingLines)):3;
  // Same numbering and question text on both documents. Student pages reserve
  // three writing lines. Teacher pages contain the result and working.
  const height=answers?prompt.length*15+work.length*14+45+Math.max(0,answer.length-1)*15:prompt.length*15+26+writingLines*21;
  if(used+height>630&&page.length){chunks.push(page);page=[];used=0;}
  page.push({idx,q,prompt,work,answer,writingLines,height});used+=height;
 }
 if(page.length)chunks.push(page);return chunks;
}
function pageStream(sheet,answers,items,index,total,config){
 let p='0.12 0.16 0.20 rg 0.12 0.16 0.20 RG\n';
 p+=text(config.brand,M,H-40,10,true);
 p+=text(config.title+(answers?' - Answer key':' - Worksheet'),M,H-66,19,true);
 p+=text(config.topicLabel+' | '+sheet.questions.length+' questions | '+sheet.id,M,H-85,10);
 p+=line(M,H-97,R,H-97);
 p+=text(answers?config.answerIntro:'Name: _____________________________________  Date: ___________________',M,H-117,10);
 p+=text(answers?config.answerNote:config.studentNote,M,H-134,10);
 p+=text(config.method,M,H-148,10);
 let y=H-178;
 for(const {idx,q,prompt,work,answer,writingLines,height} of items){
  p+=text((idx+1)+'.',M,y,11,true);
  prompt.forEach((s,i)=>p+=text(s,M+26,y-i*15,11));
  let b=y-prompt.length*15-5;
  if(answers){
   p+=text('Answer:',M+26,b,11,true);answer.forEach((s,i)=>p+=text(s,M+73,b-i*15,11));b-=17+Math.max(0,answer.length-1)*15;
   work.forEach((s,i)=>p+=text(s,M+26,b-i*14,10));
  } else {
   p+='0.68 0.71 0.74 RG\n';for(let i=0;i<writingLines;i++)p+=line(M+26,b-11-i*21,R,b-11-i*21,.45);p+='0.12 0.16 0.20 RG\n';
  }
  y-=height;
 }
 if(y<31)throw Error('Worksheet page layout overflow.');
 p+=line(M,52,R,52);
 p+=text('www.pangram-world.com | '+sheet.id,M,35,9);
 p+=text('Page '+(index+1)+' of '+total,R-70,35,9);
 return p;
}
export function makeWorksheetPDF(sheet,answers,config){
 if(!sheet?.questions?.length)throw Error('Generate a worksheet first.');
 const groups=pages(sheet,answers),objects=['<< /Type /Catalog /Pages 2 0 R >>','',
 '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
 '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
 const add=s=>objects.push(s);
 const ids=[];
 groups.forEach((group,i)=>{
  const stream=pageStream(sheet,answers,group,i,groups.length,config);
  const c=add('<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream');
  ids.push(add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+W+' '+H+'] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+c+' 0 R >>'));
 });
 objects[1]='<< /Type /Pages /Count '+ids.length+' /Kids ['+ids.map(i=>i+' 0 R').join(' ')+'] >>';
 let pdf='%PDF-1.4\n',offsets=[0];
 objects.forEach((s,i)=>{offsets.push(pdf.length);pdf+=(i+1)+' 0 obj\n'+s+'\nendobj\n';});
 const xref=pdf.length;
 pdf+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
 if(/[^\x00-\x7f]/.test(pdf))throw Error('PDF contains unsupported characters.');
 return pdf;
}
