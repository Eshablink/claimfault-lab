const E=AutopsyEngine,$=id=>document.getElementById(id);
const cases=[
 {name:'Company policy',icon:'▤',desc:'Hallucinated leave allowance',query:'How many paid leave days do employees receive, and can they carry forward unused leave?',answer:'Employees receive 20 paid leave days annually. Employees can carry forward 5 unused paid leave days. Employees receive a 500 dollar annual travel bonus.',docs:[{name:'Employee handbook.txt',text:'Employees receive 20 paid leave days annually. Employees cannot carry forward unused paid leave days. Employees must request leave through the HR portal at least two working days in advance.'},{name:'Benefits guide.txt',text:'Employees receive comprehensive health insurance. Employees are eligible for a monthly wellness allowance. The benefits team reviews the employee guide each January.'},{name:'Travel policy.txt',text:'Business travel booking requires manager approval. Receipts are required for reimbursement of travel costs. Local commutes are not reimbursed.'}]},
 {name:'Technical support',icon:'⌘',desc:'Incorrect recovery instructions',query:'How does the account recovery process work and how long does the reset link last?',answer:'Account recovery requires a verified email address. The reset link expires after 48 hours. Users must share their password with support to recover their account.',docs:[{name:'Account recovery.md',text:'Account recovery requires a verified email address. The reset link expires after 30 minutes. Users must never share their password with support.'},{name:'Product operations.md',text:'The support team handles account recovery requests during business hours. An account owner can request an audit of recent activity. The product exports records as CSV.'},{name:'Security guide.md',text:'Two-factor authentication adds an extra verification step to account sign-in. Recovery codes should be stored securely. Suspicious login attempts are logged.'}]},
 {name:'Research brief',icon:'◈',desc:'Evidence outside the context window',query:'What did the pilot study find about response times and participant satisfaction?',answer:'Median response time fell by 12 percent. Participant satisfaction increased by 8 points. The pilot enrolled 300 participants.',docs:[{name:'Pilot results.txt',text:'Median response time fell by 12 percent. Response times were measured across the pilot study with the same monitoring system before and after the change.'},{name:'Participant survey.txt',text:'Participant satisfaction increased by 8 points. The same voluntary survey was administered at baseline and follow-up.'},{name:'Study methods.txt',text:'The pilot enrolled 120 participants. Participants were recruited from a single location. The observational design does not establish causality.'},{name:'Research overview.txt',text:'The pilot study evaluated response times and participant satisfaction. The research team monitored response times and participant satisfaction throughout the pilot.'}]}
];
const states={'Supported signal':'#bdf76d','Conflict hint':'#ffad87','Retrieval miss':'#f6d883','Unverified':'#9da99e'};
let active=0, docs=[], result=null, snapshot=null, expanded=false, dirty=false, sweepResult=[], modelWorker=null, generating=false, modelSnapshot='', modelReady=false, answerOrigin='Authored sample · synthetic';
const MAX_CORPUS=250000;
function elem(tag,cls,text){const x=document.createElement(tag);if(cls)x.className=cls;if(text!==undefined)x.textContent=text;return x;}
function setFeedback(v){$('feedback').textContent=v;}
function edit(){$('answerOrigin').textContent=answerOrigin;dirty=true;$('run').textContent='Run updated investigation ↵';setFeedback('Settings changed. Run investigation to refresh the results.');$('export').disabled=true;}
function clean(){dirty=false;$('run').textContent='Run investigation ↵';$('export').disabled=false;setFeedback('');}
function renderCases(){const parent=$('scenarios');parent.replaceChildren();cases.forEach((c,i)=>{let b=elem('button','scenario'+(active===i?' active':''));b.setAttribute('aria-pressed',String(active===i));const icon=elem('span','scenario-icon',c.icon),text=elem('span');text.append(elem('b','',c.name),elem('small','',c.desc));b.append(icon,text);b.onclick=()=>loadCase(i);parent.append(b);});}
function renderDocs(){$('doccount').textContent=docs.length+' docs';const list=$('docs');list.replaceChildren();docs.forEach((d,i)=>{const x=elem('div','doc');const detail=elem('div','doc-details');detail.append(elem('div','doc-name',d.name),elem('small','',(d.origin||'User source')+' · '+d.text.trim().split(/\s+/).length+' words'));const rm=elem('button','remove','×');rm.setAttribute('aria-label','Remove '+d.name);rm.onclick=()=>{docs.splice(i,1);renderDocs();edit();};x.append(elem('span','doc-icon','▧'),detail,rm);list.append(x);});if(!docs.length)list.append(elem('p','empty','No source documents. Add or upload a source.'));}
function renderSettings(){$('topKValue').textContent=$('topK').value;$('chunkValue').textContent=$('chunkSize').value+' words';$('thresholdValue').textContent=Math.round(Number($('threshold').value)*100)+'%';}
function loadCase(i){if(generating)cancelGeneration();answerOrigin='Authored sample · synthetic';active=i;let c=cases[i];docs=c.docs.map(d=>({...d,origin:'Synthetic source'}));$('query').value=c.query;$('answer').value=c.answer;$('topK').value=i===2?1:2;$('chunkSize').value=45;$('threshold').value=.64;expanded=false;renderSettings();renderCases();renderDocs();run();}
function current(){return {answerOrigin,docs:docs.map(d=>({...d})),query:$('query').value.trim(),answer:$('answer').value.trim(),topK:+$('topK').value,chunkSize:+$('chunkSize').value,threshold:+$('threshold').value};}
function run(){let s=current();if(!s.docs.length||!s.query){setFeedback('Add at least one source and enter a question before running.');return;}snapshot={...s,answerOrigin:s.answer?answerOrigin:'Extractive baseline'};result=E.evaluate(s);$('answerOrigin').textContent=snapshot.answerOrigin.trim();sweepResult=E.sweep(s,result);clean();renderResults();}
function renderResults(){const r=result;
 $('queryTerms').textContent=new Set(E.terms(snapshot.query)).size+' terms';
 $('chunkMetric').textContent=r.chunks.length+' chunks';
 $('retrievedMetric').textContent=r.selected.length+' selected';
 $('claimMetric').textContent=r.claims.length+' examined';
 $('claimCount').textContent=r.claims.length+' claims';
 $('support').textContent=Math.round(r.support*100);
 const counts=Object.fromEntries(Object.keys(states).map(k=>[k,r.claims.filter(c=>c.status===k).length]));
 $('signalbar').replaceChildren();$('legend').replaceChildren();
 for(const [key,color] of Object.entries(states)){if(counts[key]){const segment=elem('div');segment.style.width=counts[key]/r.claims.length*100+'%';segment.style.background=color;$('signalbar').append(segment);}const item=elem('span','legend-item');const dot=elem('span','swatch');dot.style.background=color;item.append(dot,elem('span','',counts[key]+' '+key.toLowerCase()));$('legend').append(item);}
 $('conclusion').textContent=counts['Retrieval miss']?'Likely evidence was excluded. Try increasing the retrieved passages.':counts['Conflict hint']?'Potential contradictions detected. Compare the flagged claim with its source.':counts['Unverified']?'Some claims lack matching retrieved evidence. Expand the corpus or revise the answer.':'All claims have a lexical support signal. Review semantics before trusting the answer.';
 $('claims').replaceChildren();
 r.claims.forEach(c=>{
    const card=elem('article','claim');card.style.setProperty('--state',states[c.status]);
    const cause={'Supported signal':'Lexical match','Conflict hint':'Possible misread / contradiction','Retrieval miss':'Suspected retrieval gap','Unverified':'No sufficient lexical evidence'};
    card.append(elem('div','status',c.status),elem('p','claim-text',c.claim),elem('p','reason',c.reason),elem('div','claim-method',cause[c.status]+' · '+Math.round(c.lexicalScore*100)+'% lexical coverage · keyword '+(c.keywordBaseline?'passes':'fails')));
    const ev=c.status==='Retrieval miss'?c.global:c.evidence;
    if(ev){let button=elem('button','evidence-button','Inspect '+ev.id+' · '+Math.round(ev.match*100)+'% overlap');button.setAttribute('aria-expanded','false');button.onclick=()=>{const open=card.classList.toggle('open');button.setAttribute('aria-expanded',String(open));};card.append(button,elem('div','evidence-quote',ev.name+' — '+ev.text));}
    const stress=elem('button','ghost stress-toggle','Test evidence dependency'),details=elem('div','stress-details');details.hidden=true;
    stress.onclick=()=>{details.hidden=!details.hidden;if(!details.hidden){
      details.replaceChildren(elem('strong','','Leave-one-out'),elem('p','reason','Remove each retrieved chunk and recompute this claim; only changed verdicts are listed.'));
      const changed=E.removeEvidence(c.claim,r.selected,r.chunks,snapshot.threshold);
      if(!changed.length)details.append(elem('p','reason','No single selected-chunk removal changes the heuristic verdict.'));
      for(const item of changed)details.append(elem('p','stress-line',item.id+' removed → '+item.status));
      details.append(elem('strong','','Counterfactual edits'));
      const variants=E.mutations(c.claim);if(!variants.length)details.append(elem('p','reason','No simple number or negation edit available for this sentence.'));
      for(const v of variants){const a=E.audit(v.text,r.selected,r.chunks,snapshot.threshold)[0];details.append(elem('p','stress-line',v.type+': '+v.text+' → '+a.status));}
      details.append(elem('p','reason','These edits are diagnostic probes, not independently verified ground truth.'));
    }};
    card.append(stress,details);$('claims').append(card);
  });
 $('baseline').textContent=r.corrected;
 renderRetrieval();renderSweep();
}
function renderSweep(){
  $('sweep').replaceChildren();
  for(const point of sweepResult){
    const button=elem('button',snapshot.topK===point.k?'active':'');button.setAttribute('aria-label','Retrieve '+point.k+' passages');button.setAttribute('aria-pressed',String(snapshot.topK===point.k));
    const chart=elem('div','sweep-chart');
    for(const [value,color] of [[point.supported,states['Supported signal']],[point.missed,states['Retrieval miss']],[point.conflicts,states['Conflict hint']]]){
      const bar=elem('span');bar.style.height=(point.total?value/point.total*100:0)+'%';bar.style.background=color;chart.append(bar);
    }
    button.append(elem('strong','',point.k+' passages'),chart,elem('small','',point.supported+'/'+point.total+' supported'),elem('small','',point.missed+' missed · '+point.conflicts+' conflict'));
    button.onclick=()=>{$('topK').value=point.k;renderSettings();run();};$('sweep').append(button);
  }
}
function renderRetrieval(){if(!result)return;const r=result;const list=$('retrieval');list.replaceChildren();const entries=expanded?r.ranked:r.selected,highest=r.ranked[0]?.score||1;$('showAll').textContent=expanded?'Selected only':'Show all';if(!entries.length)list.append(elem('p','empty','No matching retrieval results. Try another query or corpus.'));entries.forEach(c=>{const selected=r.selected.some(x=>x.id===c.id),card=elem('article','passage'+(selected?' selected':'')),head=elem('div','passage-head');head.append(elem('span','pid',c.id+' · '+(selected?'SELECTED':'EXCLUDED')),elem('span','score','BM25 '+c.score.toFixed(2)));card.append(head,elem('div','source-name',c.name),elem('p','',c.text));const track=elem('div','score-track'),bar=elem('i');bar.style.width=c.score/highest*100+'%';track.append(bar);card.append(track);list.append(card);});}
$('query').addEventListener('input',edit);$('answer').addEventListener('input',()=>{answerOrigin=$('answer').value.trim()?'User-provided answer':'Extractive baseline';edit();});['topK','chunkSize','threshold'].forEach(id=>$(id).addEventListener('input',()=>{renderSettings();edit();}));
$('run').onclick=run;$('reset').onclick=()=>loadCase(active);$('showAll').onclick=()=>{expanded=!expanded;renderRetrieval();};$('useBaseline').onclick=()=>{if(!result||dirty){setFeedback('Run the updated investigation first.');return;}$('answer').value=result.corrected;answerOrigin='Extractive baseline';run();setFeedback('Now auditing the extractive evidence-only baseline.');};
$('file').onchange=async e=>{const files=[...e.target.files];let added=0,skipped=0;for(const file of files){if(file.size>MAX_CORPUS||docs.length>=20||!/\.(txt|md|csv|json)$/i.test(file.name)){skipped++;continue;}try{let content=await file.text();if(!content.trim()||docs.reduce((n,d)=>n+d.text.length,0)+content.length>MAX_CORPUS){skipped++;continue;}docs.push({name:file.name,text:content});added++;}catch{skipped++;}}e.target.value='';renderDocs();if(added)edit();setFeedback(added+' source(s) added.'+(skipped?' '+skipped+' skipped (empty, unsupported, over the 250,000-character corpus limit).':'')+' Run investigation to update.');};
$('pasteBtn').onclick=()=>$('pasteDialog').showModal();$('addPaste').onclick=()=>{const text=$('pasteText').value.trim();if(!text||docs.reduce((n,d)=>n+d.text.length,0)+text.length>MAX_CORPUS||docs.length>=20){$('pasteText').setCustomValidity('Enter text within the 250,000-character total corpus limit, with fewer than 20 sources.');$('pasteText').reportValidity();return;}$('pasteText').setCustomValidity('');docs.push({name:$('pasteName').value.trim()||'Notes.txt',text});$('pasteText').value='';$('pasteDialog').close();renderDocs();edit();};$('pasteText').oninput=()=>$('pasteText').setCustomValidity('');
$('methodBtn').onclick=$('methodFooter').onclick=()=>$('method').showModal();
$('export').onclick=()=>{if(!result||dirty){setFeedback('Run the current investigation before exporting.');return;}const file=new Blob([JSON.stringify({method:'BM25 lexical retrieval + overlap/numeric/negation heuristics',settings:snapshot,results:result,retrievalSensitivity:sweepResult,limitations:'Lexical signals do not establish semantic entailment or factual truth.'},null,2)],{type:'application/json'}),url=URL.createObjectURL(file);const a=elem('a');a.href=url;a.download='claimfault-evidence.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);setFeedback('Evidence report exported.');};

function setModelStatus(text){$('modelStatus').textContent=text;}
function finishGeneration(){generating=false;$('generate').disabled=false;$('cancelModel').hidden=true;$('modelProgress').hidden=true;}
function cancelGeneration(){modelWorker?.terminate();modelWorker=null;modelReady=false;finishGeneration();setModelStatus('Cancelled · the instant audit remains available.');}
$('cancelModel').onclick=cancelGeneration;
$('generate').onclick=()=>{
  if(generating)return;
  if(dirty||!snapshot||!result){setModelStatus('Run your updated investigation before generating.');return;}
  if(!result.selected.length){setModelStatus('No matching evidence. Change the question or corpus.');return;}
  if(!modelReady&&!window.confirm('Download approximately 137 MB of model weights and inference runtime? The AI runs on this device; no documents are sent to an inference API.'))return;
  generating=true;modelSnapshot=JSON.stringify(current());$('generate').disabled=true;$('cancelModel').hidden=false;$('modelProgress').hidden=false;$('modelFill').style.width='0%';setModelStatus('Preparing local inference…');
  try{
    if(!modelWorker){
      modelWorker=new Worker('./model-worker.js',{type:'module'});
      modelWorker.onerror=()=>{setModelStatus('Local runtime failed to load. Try again or use the instant audit.');modelWorker?.terminate();modelWorker=null;modelReady=false;finishGeneration();};
      modelWorker.onmessage=({data})=>{
        if(data.type==='progress'){
          const value=Number.isFinite(data.percent)?Math.max(0,Math.min(100,data.percent)):0;$('modelFill').style.width=value+'%';setModelStatus('Downloading '+data.file+' · '+Math.round(value)+'%');
        }else if(data.type==='phase'){setModelStatus(data.text);}
        else if(data.type==='error'){setModelStatus('Local generation unavailable: '+String(data.message).slice(0,210)+'. Instant audit is still available.');modelReady=false;finishGeneration();}
        else if(data.type==='result'){
          modelReady=true;finishGeneration();
          const answer=E.generatedAnswer(data.output);
          if(!answer){setModelStatus('The model returned no usable answer. Try another question.');return;}
          if(JSON.stringify(current())!==modelSnapshot){setModelStatus('Question or evidence changed while generating. Rerun to use the current settings.');return;}
          $('answer').value=answer.slice(0,6000);answerOrigin='Local SmolLM2-135M-Instruct (q8 / WASM)';run();setModelStatus('Generated locally · now audited. The model may still make errors.');
        }
      };
    }
    modelWorker.postMessage({type:'generate',messages:E.buildPrompt(snapshot.query,result.selected)});
  }catch(error){finishGeneration();setModelStatus('Could not start local generation. Use the instant audit or try a modern browser.');}
};
$('runTests').onclick=()=>{const checks=AutopsyChecks();$('testReport').replaceChildren(elem('strong','',checks.filter(x=>x.pass).length+'/'+checks.length+' synthetic checks passed'));for(const check of checks)$('testReport').append(elem('div',check.pass?'pass':'fail',(check.pass?'✓ ':'× ')+check.name));};
loadCase(0);
