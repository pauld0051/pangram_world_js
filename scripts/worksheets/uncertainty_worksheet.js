/* Pangram World | Copyright 2026 Paul S. Davis. All rights reserved. */
import {TOPICS,generateSheet} from './uncertainty_questions.js';
import {makeWorksheetPDF} from './worksheet_pdf.js';
export function makePDF(sheet,answers=false){
 return makeWorksheetPDF(sheet,answers,{
  brand:'Pangram World | Mathematics and measurement',
  title:'Measurement uncertainty',
  topicLabel:TOPICS[sheet.topic],
  answerIntro:'Matching answers and worked calculations. Keep unrounded intermediate values.',
  answerNote:'Accept equivalent units and correct rounding; reporting questions specify their own rounding.',
  studentNote:'Show your working. Give numerical answers to 3 significant figures unless stated otherwise.',
  method:'Use first-order classroom propagation rules. Add uncertainty magnitudes, not quadrature.'
 });
}
export function initialise(){
 const $=id=>document.getElementById(id);
 if(!$('uncertaintyWorksheet'))return;
 const topic=$('uwTopic'),count=$('uwCount'),status=$('uwStatus'),list=$('uwQuestions'),student=$('uwWorksheetPdf'),answers=$('uwAnswersPdf');
 let sheet=null;
 function generate(){
  try{
   const next=generateSheet(topic.value,Number(count.value)),fragment=document.createDocumentFragment();
   for(const question of next.questions){
    const li=document.createElement('li');li.className='mb-3';li.textContent=question.prompt.replace(/\bpi\b/g,'π');fragment.append(li);
   }
   sheet=next;list.replaceChildren(fragment);$('uwPreview').hidden=false;
   $('uwInfo').textContent=sheet.id+' | '+TOPICS[sheet.topic]+' | '+sheet.questions.length+' questions';
   student.disabled=answers.disabled=false;
   status.textContent='Worksheet ready. The question and answer PDFs share the same worksheet ID and question order.';
  }catch(e){status.textContent='Could not generate the worksheet: '+e.message;console.error(e);}
 }
 function changed(){if(sheet)status.textContent='Settings changed. Generate a new worksheet to apply them; the downloads still match the preview.';}
 function download(withAnswers){
  if(!sheet)return;
  try{
   const pdf=makePDF(sheet,withAnswers),blob=new Blob([pdf],{type:'application/pdf'}),url=URL.createObjectURL(blob),a=document.createElement('a');
   a.href=url;a.download=sheet.id+(withAnswers?'-answers':'-worksheet')+'.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  }catch(e){status.textContent='Could not create the PDF: '+e.message;console.error(e);}
 }
 $('uwGenerate').addEventListener('click',generate);topic.addEventListener('change',changed);count.addEventListener('change',changed);
 student.addEventListener('click',()=>download(false));answers.addEventListener('click',()=>download(true));
}
if(typeof document!=='undefined')initialise();
