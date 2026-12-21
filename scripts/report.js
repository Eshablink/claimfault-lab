const fs=require('node:fs'),path=require('node:path'),B=require('../docs/benchmark.js');
const output={method:'Fixed lexical coverage and numeric/negation guards',threshold:B.threshold,datasets:['dev','public'].map(which=>{const r=B.run(which);return {name:r.name,description:r.description,positiveLabel:r.positiveLabel,total:r.rows.length,groups:r.groups,results:r.results,curve:r.curve};})};
fs.mkdirSync(path.join(__dirname,'../eval'),{recursive:true});fs.writeFileSync(path.join(__dirname,'../eval/summary.json'),JSON.stringify(output,null,2)+'\n');console.log('Eval summary written.');
