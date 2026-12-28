/* Pangram World | Copyright 2026 Paul S. Davis. All rights reserved. */
import {generateDopplerSheet} from './doppler_questions.js';
import {makeWorksheetPDF} from './worksheet_pdf.js';
export function makeDopplerPDF(sheet,answers=false){
 return makeWorksheetPDF(sheet,answers,{brand:'Pangram World | C.5 Doppler effect (SL)',title:'Doppler effect',topicLabel:sheet.mode==='single'?'Single-step':sheet.mode==='two'?'Two-part':'Mixed practice',answerIntro:'Matching answers and worked calculations.',answerNote:'Accept equivalent units and sensible rounding. Keep full precision in working.',studentNote:'Show your working. Give shifts and velocities to 3 significant figures.',method:'Use c = 299792458 m/s; positive radial velocity means receding. um = micrometres.'});
}
export function initialiseWorksheet(){
 const $=id=>document.getElementById(id);if(!$('dopplerWorksheet'))return;
 const boxes=[...$('dwTopics').querySelectorAll('input')],status=$('dwStatus'),student=$('dwStudent'),answers=$('dwAnswers');let sheet=null;
 function change(){const active=boxes.some(b=>b.checked);$('dwGenerate').disabled=!active;status.textContent=active?(sheet?'Settings changed. Generate again to update the matching downloads.':'Choose options, then generate a worksheet.'):'Select at least one topic.';student.disabled=answers.disabled=true;}
 function generate(){try{const next=generateDopplerSheet({topics:boxes.filter(b=>b.checked).map(b=>b.value),count:Number($('dwCount').value),mode:$('dwMode').value,mixedUnits:$('dwUnits').checked,hints:$('dwHints').checked});const frag=document.createDocumentFragment();for(const q of next.questions){const li=document.createElement('li');li.className='mb-3';li.textContent=q.prompt;frag.append(li);}sheet=next;$('dwQuestions').replaceChildren(frag);$('dwPreview').hidden=false;$('dwInfo').textContent=sheet.id+' | '+sheet.questions.length+' questions';student.disabled=answers.disabled=false;status.textContent='Worksheet and matching worked answer key are ready.';}catch(e){status.textContent=e.message;}}
 function download(withAnswers){try{if(!sheet)return;const url=URL.createObjectURL(new Blob([makeDopplerPDF(sheet,withAnswers)],{type:'application/pdf'}));const a=document.createElement('a');a.href=url;a.download=sheet.id+(withAnswers?'-answers':'-worksheet')+'.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}catch(e){status.textContent='Could not create PDF: '+e.message;}}
 for(const b of boxes)b.addEventListener('change',change);for(const id of ['dwCount','dwMode','dwUnits','dwHints'])$(id).addEventListener('change',change);
 $('dwGenerate').addEventListener('click',generate);student.addEventListener('click',()=>download(false));answers.addEventListener('click',()=>download(true));change();
}
