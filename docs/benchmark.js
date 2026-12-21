(function(root){
'use strict';
const E=typeof module!=='undefined'?require('./engine.js'):root.AutopsyEngine;
const synthetic=typeof module!=='undefined'?require('./data/synthetic-dev.js'):root.SyntheticClaimDataset;
const publicData=typeof module!=='undefined'?require('./data/ragtruth-test-slice.js'):root.PublicClaimDataset;
const FIXED=.64;
function segment(text){
  // Preserve exact offsets. RAGTruth spans use Unicode code points; JS indices use UTF-16.
  const result=[];let start=0;
  const emit=end=>{const raw=text.slice(start,end),left=raw.length-raw.trimStart().length,right=raw.trimEnd().length;
    if(raw.trim()){const a=start+left,b=start+right;result.push({text:text.slice(a,b),start:Array.from(text.slice(0,a)).length,end:Array.from(text.slice(0,b)).length});}};
  for(const m of text.matchAll(/(?<=[.!?])\s+|\n+/g)){emit(m.index);start=m.index+m[0].length;}emit(text.length);return result;
}
function rowsDev(){
  return synthetic.groups.flatMap(([topic,evidence,pos,neg],i)=>[...pos.map(c=>[c,true]),...neg.map(c=>[c,false])].map(([claim,gold],j)=>({id:'S'+String(i*6+j+1).padStart(2,'0'),group:'s'+i,topic,claim,gold,evidence,context:[{id:'D1',name:topic,text:evidence}]})));
}
function rowsPublic(){
  const sources=Object.fromEntries(publicData.sources.map(s=>[s.id,s]));
  return publicData.responses.flatMap(r=>{
    const source=sources[r.sourceId],context=[{id:'D1',name:'RAGTruth source '+r.sourceId,text:source.passages}];
    return segment(r.text).map((s,i)=>{const annotations=r.labels.filter(l=>s.start<l.end&&s.end>l.start);return {id:r.id+'.'+(i+1),group:r.sourceId,topic:source.question,claim:s.text,gold:annotations.length===0,evidence:source.passages,context,model:r.model,start:s.start,end:s.end,annotations};});
  });
}
function evaluate(rows,threshold=FIXED){
  return rows.map(row=>{const b=E.keywordSupport(row.claim,row.context,threshold),m=E.audit(row.claim,row.context,row.context,threshold)[0];return {...row,baseline:b.supported,method:m?.status==='Supported signal',score:b.score,matchedSentence:b.match,diagnostic:m?.status||'Unverified',flags:m?.flags||[]};});
}
function metrics(rows,key,positiveSupport=true){
  let tp=0,fp=0,tn=0,fn=0;
  for(const row of rows){const gold=positiveSupport?row.gold:!row.gold,pred=positiveSupport?row[key]:!row[key];if(gold&&pred)tp++;else if(!gold&&pred)fp++;else if(!gold&&!pred)tn++;else fn++;}
  const precision=tp+fp?tp/(tp+fp):null,recall=tp+fn?tp/(tp+fn):null,f1=precision!=null&&recall!=null&&precision+recall>0?2*precision*recall/(precision+recall):null;
  return {tp,fp,tn,fn,precision,recall,f1,total:rows.length};
}
function clusterCI(rows,key,positiveSupport=true,iters=500){
  const groups=[...new Set(rows.map(x=>x.group))],map=Object.fromEntries(groups.map(g=>[g,rows.filter(x=>x.group===g)])),scores={precision:[],recall:[],f1:[]};let seed=16793;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<iters;i++){const sampled=Array.from({length:groups.length},()=>map[groups[Math.floor(random()*groups.length)]]).flat(),m=metrics(sampled,key,positiveSupport);for(const k of Object.keys(scores))if(m[k]!=null)scores[k].push(m[k]);}
  return Object.fromEntries(Object.entries(scores).map(([k,v])=>{v.sort((a,b)=>a-b);return [k,v.length?[v[Math.floor(.025*(v.length-1))],v[Math.ceil(.975*(v.length-1))]]:null];}));
}
function run(which='public'){
 const positiveSupport=which==='dev',raw=positiveSupport?rowsDev():rowsPublic(),rows=evaluate(raw,FIXED);
 const results={};for(const k of ['baseline','method'])results[k]={...metrics(rows,k,positiveSupport),ci:clusterCI(rows,k,positiveSupport)};
 const curve=[.40,.50,.60,.64,.70,.80,.90].map(t=>{const p=evaluate(raw,t);return {threshold:t,baseline:metrics(p,'baseline',positiveSupport),method:metrics(p,'method',positiveSupport)};});
 return {which,name:positiveSupport?synthetic.name:publicData.name,description:positiveSupport?synthetic.description:publicData.selection,positiveLabel:positiveSupport?'Supported':'Has annotated unsupported span',threshold:FIXED,rows,groups:new Set(rows.map(r=>r.group)).size,results,curve};
}
const api={run,metrics,segment,rowsDev,rowsPublic,clusterCI,evaluate,threshold:FIXED};
if(typeof module!=='undefined')module.exports=api;else root.ClaimFaultBenchmark=api;
})(typeof globalThis!=='undefined'?globalThis:this);
