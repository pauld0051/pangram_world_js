/* Pangram World | Copyright 2026 Paul S. Davis. All rights reserved. */
import {generateSoundDopplerSheet} from './doppler_hl_questions.js';
import {makeWorksheetPDF} from './worksheet_pdf.js';
export function makeSoundDopplerPDF(sheet,answers=false){
 return makeWorksheetPDF(sheet,answers,{brand:'Pangram World | C.5 Doppler effect (HL)',title:'Doppler effect: sound',topicLabel:sheet.mode==='single'?'Single-step':sheet.mode==='two'?'Two-part':'Mixed practice',answerIntro:'Matching answers and worked calculations.',answerNote:'Accept equivalent units and sensible rounding. Keep full precision in working.',studentNote:'Show your working. Give numerical results to 3 significant figures.',method:'Positive velocities mean towards the other object; negative means away.'});
}
export function initialiseWorksheet(){
 const $=id=>document.getElementById(id);if(!$('dopplerHLWorksheet'))return;
 const boxes=[...$('hdwTopics').querySelectorAll('input')],status=$('hdwStatus'),student=$('hdwStudent'),answers=$('hdwAnswers');let sheet=null;
 function change(){const active=boxes.some(b=>b.checked);$('hdwGenerate').disabled=!active;status.textContent=active?(sheet?'Settings changed. Generate again to update the matching downloads.':'Choose options, then generate a worksheet.'):'Select at least one topic.';student.disabled=answers.disabled=true;$('hdwPreview').hidden=true;}
 function generate(){try{const next=generateSoundDopplerSheet({topics:boxes.filter(b=>b.checked).map(b=>b.value),count:Number($('hdwCount').value),mode:$('hdwMode').value,targetMode:$('hdwTarget').value,mixedUnits:$('hdwUnits').checked,moreMedia:$('hdwMedia').checked,hints:$('hdwHints').checked});const frag=document.createDocumentFragment();for(const q of next.questions){const li=document.createElement('li');li.className='mb-3';li.textContent=q.prompt;frag.append(li);}sheet=next;$('hdwQuestions').replaceChildren(frag);$('hdwPreview').hidden=false;$('hdwInfo').textContent=sheet.id+' | '+sheet.questions.length+' questions';student.disabled=answers.disabled=false;status.textContent='Worksheet and matching worked answer key are ready.';}catch(e){status.textContent=e.message;}}
 function download(withAnswers){try{if(!sheet)return;const url=URL.createObjectURL(new Blob([makeSoundDopplerPDF(sheet,withAnswers)],{type:'application/pdf'}));const a=document.createElement('a');a.href=url;a.download=sheet.id+(withAnswers?'-answers':'-worksheet')+'.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}catch(e){status.textContent='Could not create PDF: '+e.message;}}
 for(const b of boxes)b.addEventListener('change',change);for(const id of ['hdwCount','hdwMode','hdwTarget','hdwUnits','hdwMedia','hdwHints'])$(id).addEventListener('change',change);
 $('hdwGenerate').addEventListener('click',generate);student.addEventListener('click',()=>download(false));answers.addEventListener('click',()=>download(true));change();
}
