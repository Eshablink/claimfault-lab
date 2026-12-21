// Curated synthetic regression checks, shared by browser and Node tests.
(function(root){
  const E=typeof module!=='undefined'?require('./engine.js'):root.AutopsyEngine;
  function runChecks(){
    const d=[{name:'benefits',text:'Employees receive 20 paid leave days annually. Employees cannot carry forward unused paid leave days.'},{name:'security',text:'Support agents verify identity before granting access.'}];
    const s={docs:d,query:'paid leave days',answer:'Employees receive 20 paid leave days annually. Employees can carry forward 5 unused paid leave days. Employees receive a travel bonus.',topK:2,chunkSize:30,threshold:.64};
    const r=E.evaluate(s);
    const empty=E.evaluate({...s,query:'zzzzxyz',answer:'An unsupported statement.'});
    const miss=E.evaluate({...s,docs:[{name:'a',text:'Apple apple apple apple apple.'},{name:'b',text:'Bananas have yellow peels.'}],query:'apple',answer:'Bananas have yellow peels.',topK:1});
    const number=E.evaluate({...s,docs:[{name:'metrics',text:'The reset link expires after 30 minutes.'}],query:'reset link expires',answer:'The reset link expires after 48 minutes.'});
    const decimal=E.evaluate({...s,docs:[{name:'metrics',text:'The service costs 1,200 dollars.'}],query:'service costs',answer:'The service costs 1200 dollars.'});
    const curve=E.sweep(s,r);
    const checks=[
      ['BM25 ranks the relevant document first',r.selected[0]?.name==='benefits'],
      ['Exact source claim has support',r.claims[0].status==='Supported signal'],
      ['Changed negation is flagged',r.claims[1].status==='Conflict hint'],
      ['Fabricated detail is unverified',r.claims[2].status==='Unverified'],
      ['Support share is calculated',r.support===1/3],
      ['Long sentence respects chunk budget',E.chunkDocuments([{name:'long',text:Array(51).fill('word').join(' ')}],20).length===3],
      ['Unrelated query retrieves no passage',empty.selected.length===0],
      ['No evidence cannot yield support',empty.claims[0].status==='Unverified'],
      ['Excluded source is a retrieval miss',miss.claims[0].status==='Retrieval miss'],
      ['Numeric mismatch is flagged',number.claims[0].status==='Conflict hint'],
      ['Formatted matching number is not flagged as conflict',decimal.claims[0].status!=='Conflict hint'],
      ['Sensitivity sweep preserves claim count',curve.every(x=>x.total===r.claims.length&&x.selected<=x.k)],
      ['Generation prompt includes retrieved evidence',E.buildPrompt('paid leave',r.selected)[1].content.includes(r.selected[0].text)],
      ['String output handled',E.generatedAnswer([{generated_text:' Answer. '}])==='Answer.'],
      ['Chat output handled',E.generatedAnswer([{generated_text:[{role:'user',content:'Q'},{role:'assistant',content:'A'}]}])==='A'],
      ['Invalid model output fails closed',E.generatedAnswer([])==='']
    ];
    return checks.map(([name,pass])=>({name,pass}));
  }
  if(typeof module!=='undefined')module.exports=runChecks;else root.AutopsyChecks=runChecks;
})(typeof globalThis!=='undefined'?globalThis:this);
