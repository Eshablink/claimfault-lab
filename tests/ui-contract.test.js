// Lightweight DOM contract harness. Not a real browser or visual test.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {performance}=require('node:perf_hooks');
const E=require('../docs/engine.js'), checks=require('../docs/checks.js');
class Element{
 constructor(tag='div'){this.tag=tag;this.children=[];this.style={setProperty(){}};this.value='';this.textContent='';this.classList={toggle:()=>true};this.listeners={};this.hidden=false;this.disabled=false;this.attrs={};}
 append(...items){this.children.push(...items);}
 replaceChildren(...items){this.children=[...items];}
 setAttribute(k,v){this.attrs[k]=v;}
 addEventListener(k,v){this.listeners[k]=v;}
 setCustomValidity(){} reportValidity(){} showModal(){this.open=true;} close(){this.open=false;}
 click(){this.onclick?.();}
}
const html=fs.readFileSync(require.resolve('../docs/index.html'),'utf8');
const ids=new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(x=>[x[1],new Element()]));
const get=id=>{assert.ok(ids.has(id),'Missing element #'+id);return ids.get(id);};
let worker;
class FakeWorker { constructor(){worker=this;}postMessage(m){this.message=m;}terminate(){this.terminated=true;} }
const context=vm.createContext({AutopsyEngine:E,AutopsyChecks:checks,document:{getElementById:get,createElement:tag=>new Element(tag)},window:{confirm:()=>true},performance,Worker:FakeWorker,Blob,URL,setTimeout});
vm.runInContext(fs.readFileSync(require.resolve('../docs/app.js'),'utf8'),context);
assert.equal(get('scenarios').children.length,3);
assert.equal(get('support').textContent,33);
assert.match(get('answerOrigin').textContent,/sample/);
assert.equal(get('claims').children.length,3);
assert.equal(get('sweep').children.length,4);
get('showAll').click();assert.equal(get('showAll').textContent,'Selected only');
get('topK').value='1';get('topK').listeners.input();assert.equal(get('export').disabled,true);
get('run').click();assert.equal(get('export').disabled,false);
get('generate').click();assert.equal(worker.message.type,'generate');assert.ok(worker.message.messages[1].content.includes('SOURCE EXCERPTS'));
worker.onmessage({data:{type:'result',output:[{generated_text:'Employees receive 20 paid leave days annually.'}]}});
assert.match(get('answerOrigin').textContent,/Local SmolLM2/);assert.equal(get('support').textContent,100);
get('useBaseline').click();assert.match(get('answerOrigin').textContent,/Extractive baseline/);
get('generate').click();get('cancelModel').click();assert.equal(worker.terminated,true);assert.equal(get('generate').disabled,false);
get('pasteBtn').click();get('pasteName').value='local source';get('pasteText').value='The service opens at nine.';get('addPaste').click();assert.equal(get('docs').children.length,4);
get('methodBtn').click();get('runTests').click();assert.match(get('testReport').children[0].textContent,/16\/16/);
get('reset').click();assert.match(get('answerOrigin').textContent,/Authored sample/);
console.log('UI contract checks passed (DOM harness including mocked local generation success/cancel).');
