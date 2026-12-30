'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const M=require('../../modules/connectivity/manager-settings'),E=require('../../core/engine'),N=require('../../core/tournament'),T=require('../../modules/teams/teams');
function fixture(){let doc;class Node{constructor(tag){this.tagName=tag.toUpperCase();this.ownerDocument=doc;this.children=[];this.value='';this.textContent='';this.hidden=false;this.disabled=false;}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=nodes;}setAttribute(k,v){this[k]=v;}get all(){return [this,...this.children.flatMap(n=>n.all)];}}doc={createElement:tag=>new Node(tag)};return doc.createElement('div');}
const initial={name:' Escola ',format:'swiss',mode:'manual',color:'white',limit:4};
test('creation shares canonical individual settings and rejects invalid collective settings',()=>{
 assert.deepEqual(M.creation('individual',initial),{kind:'individual',settings:N.settings(initial)});
 assert.deepEqual(M.creation('team',{...initial,format:'rr',boards:2}),{kind:'team',settings:{name:'Escola',format:'rr',boards:2,limit:5}});
 assert.throws(()=>M.creation('team',{...initial,format:'ko',boards:2}));assert.throws(()=>M.creation('team',{...initial,boards:13}));
});
test('one creation form toggles relevant fields, restricts formats and locks retry',()=>{
 const ed=M.mountCreation(fixture(),{initial});assert.equal(ed.read().settings.limit,4);ed.fields.format.value='ko';ed.sync();assert(ed.fields.limit.disabled);
 ed.fields.kind.value='team';ed.sync();assert.equal(ed.fields.format.value,'swiss');assert(ed.fields.color.disabled);assert(!ed.fields.boards.disabled);assert(!ed.fields.limit.disabled);assert.deepEqual(ed.fields.format.children.map(o=>o.value),Object.keys(T.FORMATS));
 ed.fields.boards.value='2';assert.equal(ed.read().settings.boards,2);ed.lock(true);assert(Object.values(ed.fields).every(f=>f.disabled));ed.lock(false);assert(!ed.fields.name.disabled);
});
test('rules editor has presets and fixed calendar; started format protected',()=>{
 const t=N.create(initial,'t');t.players=Array.from({length:8},(_,i)=>({id:'p'+i,seed:i+1,active:true}));
 const model=M.rulesModel(t),root=fixture(),ed=M.mountRules(root,model);
 ed.preset.value='direct';ed.preset.onchange();assert.deepEqual(ed.order(),E.PRESETS.direct);
 ed.fields.format.value='rr';ed.fields.format.onchange();assert.equal(ed.fields.limit.value,'7');assert(ed.fields.limit.readOnly);assert(ed.fields.byePoints.disabled);
 ed.fields.format.value='swiss';ed.fields.format.onchange();assert.equal(ed.fields.limit.value,'4');
 const move=root.all.find(x=>x['aria-label']==='Descer critério'&&!x.disabled);move.onclick();assert.equal(ed.order()[1],'de');
 const started={...model,roundCount:2};const limited=M.mountRules(fixture(),started);
 assert(limited.fields.format.disabled);assert(limited.fields.firstWhite.disabled);limited.fields.limit.value='1';assert.throws(()=>limited.read());limited.fields.limit.value='5';assert(M.rulesChanged(started,limited.read()));limited.fields.format.value='rr';assert.throws(()=>limited.read());
});
test('collective editor preserves punctuation, counts reserves and rejects invalid roster',()=>{
 const root=fixture(),ed=M.mountTeam(root,null,2);ed.name.value=' A ';ed.members.value='Silva, Ana\nJoão\nBia';ed.members.oninput();assert.deepEqual(ed.read(),{name:'A',captain:'',members:['Silva, Ana','João','Bia']});assert(root.all.some(n=>n.textContent.includes('1 reserva(s)')));
 assert.throws(()=>M.teamInput({name:'A',members:'A'},2));assert.throws(()=>M.teamInput({name:'A',members:Array(33).fill('A').join('\n')},2));
 const team={id:'a',name:'Equipe A',captain:'Júlia',members:[{id:'p1',name:'Ana'},{id:'p2',name:'João'},{id:'p3',name:'Bia'}]},other={id:'b',name:'Equipe B',members:[{id:'q1',name:'Cris'},{id:'q2',name:'Davi'}]};
 const roster=fixture();let query;M.mountTeams(roster,[team,other],2,{query:'julia',onQuery:q=>query=q});assert.equal(query,'julia');const cards=roster.all.filter(n=>n.className==='game manager-team');assert.deepEqual(cards.map(n=>n.hidden),[false,true]);
 const lineup=M.mountLineup(fixture(),team,other,[{a:'p1',b:'q1'},{a:'p2',b:'q2'}]);assert.deepEqual(lineup.read(),{a:['p1','p2'],b:['q1','q2']});lineup.rows[1][0].value='p1';assert.throws(()=>lineup.read());lineup.rows[1][0].value='p3';assert.deepEqual(lineup.read().a,['p1','p3']);
});
test('all three contexts load and use the common forms and styles; no deprecated duplicate creation code',()=>{
 const read=f=>fs.readFileSync(path.join(__dirname,'../..',f),'utf8');
 for(const page of ['index.html','live.html','server/host/frontend/index.html']){assert.match(read(page),/manager-settings\.js/);assert.match(read(page),/manager-settings\.css/);}
 for(const files of [['core/app.js','modules/teams/teams-ui.js'],['server/host/frontend/tournaments.js','server/host/frontend/advanced.js'],['modules/live/page.js','modules/live/advanced.js']]){const js=files.map(read).join('\n');for(const f of ['mountCreation','mountRules','overview','mountTeam','mountTeams','mountLineup'])assert(js.includes('ChessManagerSettings.'+f+'('),files.join(',')+' '+f);}
 assert(!read('modules/live/page.js').includes('Integrantes separados por vírgula'));assert(!read('core/app.js').includes('function tieEditor'));assert.match(read('sw.js'),/manager-settings\.js/);
});
