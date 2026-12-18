/* Pangram World | Copyright 2026 Paul S. Davis. All rights reserved. */
import {LAWS,generateGasSheet} from './gas_questions.js';
import {makeWorksheetPDF} from './worksheet_pdf.js';
export function makeGasPDF(sheet,answers=false){
 return makeWorksheetPDF(sheet,answers,{
  brand:'Pangram World | B.3 Gas laws',title:'Gas laws',
  topicLabel:sheet.selected.length===1?LAWS[sheet.selected[0]].label:sheet.selected.length===Object.keys(LAWS).length?'All topics':'Selected topics ('+sheet.selected.length+')',
  answerIntro:'Matching answers and worked calculations. Keep unrounded intermediate values.',
  answerNote:'Accept equivalent units and rounding. Temperatures in gas equations must be in kelvin.',
  studentNote:'Show your working. Give numerical answers to 3 significant figures.',
  method:'R = 8.31 J mol^-1 K^-1; NA = 6.02 x 10^23 mol^-1; T(K) = T(°C) + 273.15. Use absolute pressure.'
 });
}
function mathText(el,s){let pos=0;for(const m of s.matchAll(/\^(-?\d+)/g)){el.append(document.createTextNode(s.slice(pos,m.index).replace(/ x 10/g,' × 10')));const sup=document.createElement('sup');sup.textContent=m[1];el.append(sup);pos=m.index+m[0].length;}el.append(document.createTextNode(s.slice(pos).replace(/ x 10/g,' × 10')));}
export function initialiseGasWorksheet(){
 const $=id=>document.getElementById(id);if(!$('gasWorksheet'))return;
 const status=$('gwStatus'),list=$('gwQuestions'),student=$('gwWorksheetPdf'),answers=$('gwAnswersPdf'),boxes=[...$('gwTopics').querySelectorAll('input[type="checkbox"]')];
 let sheet=null;
 function changed(){const count=boxes.filter(b=>b.checked).length;$('gwGenerate').disabled=!count;status.textContent=!count?'Select at least one topic.'+(sheet?' Existing downloads still match the preview.':''):sheet?'Settings changed. Generate a new worksheet to apply them; the downloads still match the preview.':'Choose your topics and number of questions, then generate a worksheet.';}
 function generate(){try{const next=generateGasSheet(boxes.filter(b=>b.checked).map(b=>b.value),Number($('gwCount').value),$('gwLabelLaw').checked),fragment=document.createDocumentFragment();for(const q of next.questions){const li=document.createElement('li');li.className='mb-3';mathText(li,q.prompt);fragment.append(li);}sheet=next;list.replaceChildren(fragment);$('gwPreview').hidden=false;$('gwInfo').textContent=sheet.id+' | '+sheet.questions.length+' questions | '+sheet.selected.map(k=>LAWS[k].label).join(', ');student.disabled=answers.disabled=false;status.textContent='Worksheet ready. The question and answer PDFs share the same worksheet ID and question order.';}catch(e){status.textContent='Could not generate the worksheet: '+e.message;console.error(e);}}
 function download(withAnswers){if(!sheet)return;try{const pdf=makeGasPDF(sheet,withAnswers),blob=new Blob([pdf],{type:'application/pdf'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=sheet.id+(withAnswers?'-answers':'-worksheet')+'.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}catch(e){status.textContent='Could not create the PDF: '+e.message;console.error(e);}}
 for(const b of boxes)b.addEventListener('change',changed);$('gwCount').addEventListener('change',changed);$('gwLabelLaw').addEventListener('change',changed);
 $('gwAll').addEventListener('click',()=>{boxes.forEach(b=>b.checked=true);changed();});$('gwNone').addEventListener('click',()=>{boxes.forEach(b=>b.checked=false);changed();});$('gwGenerate').addEventListener('click',generate);student.addEventListener('click',()=>download(false));answers.addEventListener('click',()=>download(true));changed();
}
if(typeof document!=='undefined')initialiseGasWorksheet();
