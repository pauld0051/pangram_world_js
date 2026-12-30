/* Pangram World | Copyright 2026 Paul S. Davis. All rights reserved. */
import {generateSHMSheet} from './shm_sl_questions.js';
import {makeWorksheetPDF} from './worksheet_pdf.js';
export function makeSHMPDF(sheet,answers=false){
 return makeWorksheetPDF(sheet,answers,{brand:'Pangram World | C.1 Simple harmonic motion (SL)',title:'Simple harmonic motion',topicLabel:sheet.mode==='single'?'Single-part':sheet.mode==='two'?'Two-part':'Mixed practice',answerIntro:'Matching answers and worked calculations.',answerNote:'Accept equivalent units and sensible rounding. Keep full precision in working.',studentNote:'Show your working. Give numerical results to 3 significant figures.',method:'Use omega in rad/s. The minus sign in a = -omega^2 x gives the restoring direction.'});
}
export function initialiseWorksheet(){
 const $=id=>document.getElementById(id);if(!$('shmWorksheet'))return;
 const boxes=[...$('shwTopics').querySelectorAll('input')],status=$('shwStatus'),student=$('shwStudent'),answers=$('shwAnswers');let sheet=null;
 function change(){const active=boxes.some(b=>b.checked);$('shwGenerate').disabled=!active;status.textContent=active?(sheet?'Settings changed. Generate again to update the matching downloads.':'Choose options, then generate a worksheet.'):'Select at least one topic.';student.disabled=answers.disabled=true;$('shwPreview').hidden=true;}
 function generate(){try{const next=generateSHMSheet({topics:boxes.filter(b=>b.checked).map(b=>b.value),count:Number($('shwCount').value),mode:$('shwMode').value,mixedUnits:$('shwUnits').checked,hints:$('shwHints').checked});const frag=document.createDocumentFragment();for(const q of next.questions){const li=document.createElement('li');li.className='mb-3';li.textContent=q.prompt;frag.append(li);}sheet=next;$('shwQuestions').replaceChildren(frag);$('shwPreview').hidden=false;$('shwInfo').textContent=sheet.id+' | '+sheet.questions.length+' questions';student.disabled=answers.disabled=false;status.textContent='Worksheet and matching worked answer key are ready.';}catch(e){status.textContent=e.message;}}
 function download(withAnswers){try{if(!sheet)return;const url=URL.createObjectURL(new Blob([makeSHMPDF(sheet,withAnswers)],{type:'application/pdf'}));const a=document.createElement('a');a.href=url;a.download=sheet.id+(withAnswers?'-answers':'-worksheet')+'.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}catch(e){status.textContent='Could not create PDF: '+e.message;}}
 for(const b of boxes)b.addEventListener('change',change);for(const id of ['shwCount','shwMode','shwUnits','shwHints'])$(id).addEventListener('change',change);
 $('shwGenerate').addEventListener('click',generate);student.addEventListener('click',()=>download(false));answers.addEventListener('click',()=>download(true));change();
}
