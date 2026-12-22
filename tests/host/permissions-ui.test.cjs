'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const P=require('../../server/host/permissions');
const source=fs.readFileSync(path.join(__dirname,'../../server/host/frontend/common.js'),'utf8');
const context=vm.createContext({document:{getElementById:()=>null},window:{}});
vm.runInContext(source,context);
const bind=vm.runInContext('bindPermissionSelectAll',context);
class Check extends EventTarget {
 constructor(checked=false,disabled=false){super();Object.assign(this,{checked,disabled,indeterminate:false});}
 change(checked){this.checked=checked;this.dispatchEvent(new Event('change'));}
}
function fixture(initial=['result']){
 const master=new Check(),checks=Object.fromEntries(P.PERMISSIONS.map(k=>[k,new Check(initial.includes(k))])),sync=bind(master,checks);
 function constrain(kind,restricted){for(const [k,c] of Object.entries(checks)){c.disabled=(restricted&&P.GLOBAL.includes(k))||(kind==='team'&&P.INDIVIDUAL.includes(k));if(c.disabled)c.checked=false;}sync();}
 return {master,checks,constrain,selected:()=>Object.keys(checks).filter(k=>checks[k].checked&&!checks[k].disabled)};
}
test('seleção geral inicia parcial, marca tudo, atualiza com edição individual e desmarca tudo',()=>{
 const {master,checks,selected}=fixture();assert.equal(master.indeterminate,true);assert.equal(master.checked,false);
 master.change(true);assert.deepEqual(selected(),P.PERMISSIONS);assert.equal(master.checked,true);assert.equal(master.indeterminate,false);
 checks.correct.change(false);assert.equal(master.checked,false);assert.equal(master.indeterminate,true);
 checks.correct.change(true);assert.equal(master.checked,true);master.change(false);assert.deepEqual(selected(),[]);assert.equal(master.indeterminate,false);
});
test('seleção geral respeita escopo e competição; ampliar escopo não concede privilégios silenciosamente',()=>{
 const {master,checks,constrain,selected}=fixture(P.PERMISSIONS);
 constrain('individual',true);assert.deepEqual(selected(),['result','correct','advance']);assert.equal(master.checked,true);
 master.change(false);master.change(true);assert.deepEqual(selected(),P.scope(1,2,selected(),'individual'));assert.equal(checks.review.checked,false);
 constrain('individual',false);assert.equal(master.indeterminate,true);assert.equal(checks.review.checked,false);
 constrain('team',false);master.change(true);assert.deepEqual(selected(),['result','correct','generate']);assert.deepEqual(selected(),P.scope(null,null,selected(),'team'));
 constrain('team',true);assert.equal(master.checked,true);assert.deepEqual(selected(),['result','correct']);assert.deepEqual(selected(),P.scope(1,2,selected(),'team'));
});
test('edição restaura a seleção gravada, incluindo consulta e acesso completo',()=>{
 for(const initial of [[],['correct'],P.PERMISSIONS]){const {master,selected}=fixture(initial);assert.deepEqual(selected(),initial);assert.equal(master.checked,initial.length===P.PERMISSIONS.length);assert.equal(master.indeterminate,initial.length===1);}
});
