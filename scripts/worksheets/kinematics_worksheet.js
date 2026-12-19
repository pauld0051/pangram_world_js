/* Pangram World | Copyright 2026 Paul S. Davis. All rights reserved. */
import {TOPICS,generateKinematicsSheet} from './kinematics_questions.js';
import {makeWorksheetPDF} from './worksheet_pdf.js';

const modeLabel={single:'Single-step',two:'Two-part',mixed:'Mixed single-step and two-part'};
const shortTopic={horizontal:'Horizontal motion',earth:'Earth free fall',worlds:'Other worlds',wow:'High-speed and space'};
export function makeKinematicsPDF(sheet,answers=false){
 const selected=sheet.selected.length===1?shortTopic[sheet.selected[0]]:sheet.selected.length===4?'All contexts':'Selected contexts';
 return makeWorksheetPDF(sheet,answers,{
   brand:'Pangram World | A.1 Kinematics',
   title:'SUVAT kinematics',
   topicLabel:modeLabel[sheet.mode]+' | '+selected,
   answerIntro:'Matching answers and worked calculations. Keep unrounded intermediate values.',
   answerNote:'Accept equivalent units and sensible rounding. Negative values indicate direction.',
   studentNote:'Show your working. Give numerical answers to 3 significant figures.',
   method:'Assume constant acceleration within each stated interval. Follow the stated sign convention.'
 });
}
function mathText(el,s){
 let pos=0;
 for(const m of s.matchAll(/\^(-?\d+)/g)){
   el.append(document.createTextNode(s.slice(pos,m.index)));
   const sup=document.createElement('sup');sup.textContent=m[1];el.append(sup);
   pos=m.index+m[0].length;
 }
 el.append(document.createTextNode(s.slice(pos)));
}
export function initialiseKinematicsWorksheet(){
 const $=id=>document.getElementById(id);
 if(!$('kinematicsWorksheet'))return;
 const status=$('kwStatus'),list=$('kwQuestions'),student=$('kwWorksheetPdf'),answers=$('kwAnswersPdf'),boxes=[...$('kwTopics').querySelectorAll('input[type="checkbox"]')];
 let sheet=null;
 function changed(){
  const n=boxes.filter(b=>b.checked).length;
  $('kwGenerate').disabled=!n;
  status.textContent=!n?'Select at least one motion context.'+(sheet?' Existing downloads still match the preview.':''):sheet?'Settings changed. Generate a new worksheet to apply them; the downloads still match the current preview.':'Choose your motion contexts and question level, then generate a worksheet.';
 }
 function generate(){
  try{
   const next=generateKinematicsSheet({topics:boxes.filter(b=>b.checked).map(b=>b.value),count:Number($('kwCount').value),mode:$('kwMode').value,mixedUnits:$('kwMixedUnits').checked,hints:$('kwHints').checked});
   const fragment=document.createDocumentFragment();
   for(const q of next.questions){
    const li=document.createElement('li');li.className='mb-3';li.style.whiteSpace='pre-line';mathText(li,q.prompt);fragment.append(li);
   }
   sheet=next;list.replaceChildren(fragment);$('kwPreview').hidden=false;
   $('kwInfo').textContent=sheet.id+' | '+sheet.questions.length+' questions | '+modeLabel[sheet.mode]+' | '+sheet.selected.map(k=>TOPICS[k]).join(', ');
   student.disabled=answers.disabled=false;
   status.textContent='Worksheet ready. The question and answer PDFs share the same worksheet ID and question order.';
  }catch(e){status.textContent='Could not generate the worksheet: '+e.message;console.error(e);}
 }
 function download(withAnswers){
  if(!sheet)return;
  try{
   const pdf=makeKinematicsPDF(sheet,withAnswers),blob=new Blob([pdf],{type:'application/pdf'}),url=URL.createObjectURL(blob),a=document.createElement('a');
   a.href=url;a.download=sheet.id+(withAnswers?'-answers':'-worksheet')+'.pdf';document.body.append(a);a.click();a.remove();
   setTimeout(()=>URL.revokeObjectURL(url),30000);
  }catch(e){status.textContent='Could not create the PDF: '+e.message;console.error(e);}
 }
 for(const b of boxes)b.addEventListener('change',changed);
 for(const id of ['kwCount','kwMode','kwMixedUnits','kwHints'])$(id).addEventListener('change',changed);
 $('kwAll').addEventListener('click',()=>{boxes.forEach(b=>b.checked=true);changed();});
 $('kwNone').addEventListener('click',()=>{boxes.forEach(b=>b.checked=false);changed();});
 $('kwGenerate').addEventListener('click',generate);
 student.addEventListener('click',()=>download(false));answers.addEventListener('click',()=>download(true));
 changed();
}
if(typeof document!=='undefined')initialiseKinematicsWorksheet();
