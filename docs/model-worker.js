// This worker is loaded only after an explicit click. Source texts never leave the worker.
let generator=null;
self.onmessage=async({data})=>{
  if(data?.type!=='generate')return;
  try{
    if(!generator){
      postMessage({type:'phase',text:'Loading inference runtime…'});
      const {pipeline,env}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2');
      env.allowLocalModels=false;
      if(env.backends?.onnx?.wasm)env.backends.onnx.wasm.numThreads=1;
      generator=await pipeline('text-generation','HuggingFaceTB/SmolLM2-135M-Instruct',{
        dtype:'q8',device:'wasm',
        progress_callback:p=>{if(p.status==='progress')postMessage({type:'progress',file:p.file||'Model',percent:p.progress});else if(p.status==='initiate')postMessage({type:'phase',text:'Downloading '+(p.file||'model assets')+'…'});}
      });
    }
    postMessage({type:'phase',text:'Generating on your device…'});
    const output=await generator(data.messages,{max_new_tokens:100,do_sample:false,return_full_text:false});
    postMessage({type:'result',output});
  }catch(error){
    generator=null;
    postMessage({type:'error',message:String(error?.message||error)});
  }
};
