/* Pangram World | Copyright 2026 Paul S. Davis. All rights reserved. */
import {TOPICS,generateRigidSheet} from './rigid_questions.js';
import {makeWorksheetPDF} from './worksheet_pdf.js';
export function makeRigidPDF(sheet,answers=false){
 return makeWorksheetPDF(sheet,answers,{brand:'Pangram World | A.4 Rigid body mechanics',title:'Torque and equilibrium',topicLabel:sheet.mode==='single'?'Single-step':sheet.mode==='two'?'Two-part':'Mixed practice',answerIntro:'Matching answers and worked calculations.',answerNote:'Accept equivalent units and sensible rounding. Keep full precision in working.',studentNote:'Show your working. Give numerical answers to 3 significant figures.',method:'Take anticlockwise moments as positive; use distances from the stated pivot.'});
}
function initialise(){
 const $=id=>document.getElementById(id);if(!$('rigidWorksheet'))return;
 const boxes=[...$('rwTopics').querySelectorAll('input')],status=$('rwStatus'),student=$('rwStudent'),answers=$('rwAnswers');let sheet=null;
 function change(){const active=boxes.some(b=>b.checked);$('rwGenerate').disabled=!active;status.textContent=active?(sheet?'Settings changed. Generate again to update the matching downloads.':'Choose options, then generate a worksheet.'):'Select at least one topic.';}
 function generate(){try{const next=generateRigidSheet({topics:boxes.filter(b=>b.checked).map(b=>b.value),count:Number($('rwCount').value),mode:$('rwMode').value,mixedUnits:$('rwUnits').checked,hints:$('rwHints').checked});const frag=document.createDocumentFragment();for(const q of next.questions){const li=document.createElement('li');li.className='mb-3';li.style.whiteSpace='pre-line';li.textContent=q.prompt;frag.append(li);}sheet=next;$('rwQuestions').replaceChildren(frag);$('rwPreview').hidden=false;$('rwInfo').textContent=sheet.id+' | '+sheet.questions.length+' questions';student.disabled=answers.disabled=false;status.textContent='Worksheet and matching worked answer key are ready.';}catch(e){status.textContent=e.message;}}
 function download(withAnswers){try{if(!sheet)return;const url=URL.createObjectURL(new Blob([makeRigidPDF(sheet,withAnswers)],{type:'application/pdf'}));const a=document.createElement('a');a.href=url;a.download=sheet.id+(withAnswers?'-answers':'-worksheet')+'.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}catch(e){status.textContent='Could not create PDF: '+e.message;}}
 for(const b of boxes)b.addEventListener('change',change);for(const id of ['rwCount','rwMode','rwUnits','rwHints'])$(id).addEventListener('change',change);
 $('rwGenerate').addEventListener('click',generate);student.addEventListener('click',()=>download(false));answers.addEventListener('click',()=>download(true));change();
}
if(typeof document!=='undefined')initialise();
