(function(){
'use strict';
const $=id=>document.getElementById(id),B=ClaimFaultBenchmark;
let report=null,shown=12;
function el(tag,cls,txt){const x=document.createElement(tag);if(cls)x.className=cls;if(txt!==undefined)x.textContent=txt;return x;}
const pct=n=>n==null?'N/A':(n*100).toFixed(1)+'%';
const ci=a=>a?pct(a[0])+'–'+pct(a[1]):'N/A';
function run(which){
 report=B.run(which);shown=12;$('errorFilter').value='errors';
 const root=$('benchBody');root.replaceChildren();
 const result=report.results,publicMode=which==='public';
 root.append(el('h3','',report.name),el('p','subline',report.rows.length+' sentence-like segments · '+report.groups+' source groups · positive: '+report.positiveLabel+' · fixed threshold '+report.threshold),el('p','source-note',publicMode?'Ground truth proxy: overlaps an annotated hallucination span, including implicit-true spans. No span does not prove entailment.':'Labels: 36 supported + 36 unsupported assistant-authored synthetic claims; development only.'));
 const insight=el('div','bench-insight');insight.append(el('strong','',publicMode?'The generalization gap':'Synthetic development result'),el('p','',publicMode?'Precision is '+pct(result.method.precision)+'; most flagged segments have no annotated span. Numeric and negation checks alone are not a dependable hallucination detector.':'The guards improve support precision from '+pct(result.baseline.precision)+' to '+pct(result.method.precision)+' on the constructed examples. This is not independent validation.'));
 root.append(insight);
 const table=el('div','bench-table'),head=el('div','bench-table-row');head.append(el('span','','Metric'),el('strong','','Keyword overlap'),el('strong','','Overlap + guards'));table.append(head);
 for(const k of ['precision','recall','f1']){const row=el('div','bench-table-row'),label=k==='f1'?'F1':k[0].toUpperCase()+k.slice(1);row.append(el('span','',label));for(const n of ['baseline','method']){const cell=el('div','metric-cell');cell.append(el('strong','',pct(result[n][k])),el('small','','95% interval: '+ci(result[n].ci[k])));row.append(cell);}table.append(row);}
 for(const k of ['tp','fp','tn','fn']){const row=el('div','bench-table-row');row.append(el('span','',k.toUpperCase()),el('span','',String(result.baseline[k])),el('span','',String(result.method[k])));table.append(row);}
 root.append(table,el('p','source-note','95% percentile intervals from 500 deterministic bootstrap replicates resampling source groups, not individual sentences. Few groups and proxy labeling limit interpretation.'));
 const pr=el('div','pr-curve');pr.append(el('h3','','Precision–recall by threshold'),el('p','subline','Diagnostic sweep only. The reported result uses the pre-existing 0.64 threshold; these numbers do not select it.'));
 const chart=el('div','curve-rows');for(const t of report.curve){const row=el('div','curve-row'+(t.threshold===report.threshold?' current':''));const label=el('span','',t.threshold.toFixed(2));row.append(label);for(const type of ['baseline','method']){const m=t[type],cell=el('div','curve-cell');cell.append(el('span','','P '+pct(m.precision)+' / R '+pct(m.recall)));const meter=el('div','curve-meter'),a=el('i'),b=el('i');a.style.width=(m.precision||0)*100+'%';b.style.width=(m.recall||0)*100+'%';meter.append(a,b);cell.append(meter);row.append(cell);}chart.append(row);}pr.append(chart);root.append(pr);
 $('benchErrors').hidden=false;renderErrors();
}
function renderErrors(){
 if(!report)return;const f=$('errorFilter').value,positive=report.which==='dev',matches=report.rows.filter(r=>{const gold=positive?r.gold:!r.gold,pred=positive?r.method:!r.method;return f==='all'||(f==='fp'&&!gold&&pred)||(f==='fn'&&gold&&!pred)||(f==='errors'&&gold!==pred);});const list=$('errorList');list.replaceChildren(el('p','subline',matches.length+' matching segments. Showing '+Math.min(shown,matches.length)+'.'));
 for(const r of matches.slice(0,shown)){const gold=positive?r.gold:!r.gold,pred=positive?r.method:!r.method,details=el('details','error-case'),summary=el('summary','');summary.append(el('span','error-label',gold===pred?'Correct':pred?'False positive':'False negative'),el('span','',r.id+' · '+r.claim));details.append(summary,el('p','reason',r.topic+' · Gold '+(gold?'positive':'negative')+' · Predicted '+(pred?'positive':'negative')+' · '+Math.round(r.score*100)+'% lexical coverage'),el('p','evidence-snippet','Nearest source: '+(r.matchedSentence||'None')),el('p','reason','Audit: '+r.diagnostic+(r.flags.length?' · '+r.flags.join(', '):'')));if(r.annotations?.length)details.append(el('p','reason','Marked span(s): '+r.annotations.map(x=>x.text).join(' | ')));list.append(details);}
 $('moreErrors').hidden=shown>=matches.length;
}
$('benchDev').onclick=()=>run('dev');$('benchPublic').onclick=()=>run('public');$('errorFilter').onchange=()=>{shown=12;renderErrors();};$('moreErrors').onclick=()=>{shown+=12;renderErrors();};
$('benchExport').onclick=()=>{if(!report)return;const blob=new Blob([JSON.stringify(report,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download='claimfault-'+report.which+'-evaluation.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
})();
