const assert=require('node:assert/strict');
const runChecks=require('../docs/checks.js');
const checks=runChecks();for(const check of checks){assert.ok(check.pass,check.name);console.log('PASS '+check.name);}
console.log(checks.length+'/'+checks.length+' synthetic checks passed.');
