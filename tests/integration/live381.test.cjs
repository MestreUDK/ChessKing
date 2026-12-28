'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const O=require('../../modules/connectivity/operations.js'),U=require('../../modules/live/advanced.js'),P=require('../../modules/connectivity/providers.js');
const apply=(d,kind,cmd)=>O.apply(d,kind,cmd,'Organizador (Live)','Live');
function setup(format='swiss',kind='individual'){
 const id=randomUUID(),t=kind==='individual'?O.N.create({name:'Teste',format,mode:'manual',color:'white',limit:3},id):O.makeTeam({name:'Equipes',format,boards:2,limit:3},id);
 let d=O.F.payload({events:kind==='individual'?[t]:[],teamEvents:kind==='team'?[t]:[],registry:[],meetings:[]},kind,id);
 if(kind==='individual')return apply(d,kind,{type:'enroll',list:'Ana\nBeto\nCaio\nDani',columns:[]});
 for(let i=0;i<4;i++)d=apply(d,kind,{type:'addTeam',team:{name:'Equipe '+i,captain:'',members:['A'+i,'B'+i,'C'+i]}});
 return d;
}
test('advanced individual commands keep requested byes, review lock and revision envelope',()=>{
 const kind='individual';let d=setup(),t=d.events[0],ids=t.players.map(p=>p.id);
 d=apply(d,kind,{type:'tournamentSettings',settings:{name:'Novo',format:'swiss',limit:3,firstWhite:true,byePoints:1,k:20,tieOrder:['wins','bh'],tieModel:'fide2026'}});
 d=apply(d,kind,{type:'arbitrationSettings',required:true});
 d=apply(d,kind,{type:'availability',players:[{id:ids[3],active:true,points:.5}]});t=d.events[0];
 assert.deepEqual(U.manualRoster(t,false,false),ids.slice(0,3));
 const games=[{white:ids[0],black:ids[1]},{white:ids[2],black:null,byePoints:1}];
 assert.throws(()=>U.manualCommand(t,false,false,[games[0],{white:ids[0],black:null,byePoints:1}]),/exatamente uma vez/);
 const cmd=U.manualCommand(t,false,false,games);P.commandEnvelope({revision:3,operationId:randomUUID().replaceAll('-',''),command:cmd},'admin');
 assert.throws(()=>P.commandEnvelope({revision:3,operationId:randomUUID().replaceAll('-',''),command:cmd},'arbiter'));
 d=apply(d,kind,cmd);t=d.events[0];assert.equal(t.rounds[0].games[2].byeKind,'requested');
 assert.equal(U.historyRows(t,false,t.rounds[0]).length,3);
 d=apply(d,kind,{type:'swapColors',round:1,game:0});
 d=apply(d,kind,{type:'editBye',round:1,game:1,points:.5});
 d=apply(d,kind,{type:'result',round:1,game:0,result:'1-0'});
 d=apply(d,kind,{type:'review',round:1});
 assert.throws(()=>apply(d,kind,{type:'clearResult',round:1,game:0,confirm:true}),/conferida/);
 d=apply(d,kind,{type:'reopen',round:1,reason:'Conferir súmula'});
 d=apply(d,kind,{type:'clearResult',round:1,game:0,confirm:true});
 d=apply(d,kind,{type:'undoRound',round:1,confirm:true});assert.equal(d.events[0].players[3].nextBye,.5);
});
test('collective manual pairing validates roster and lineup, history and undo',()=>{
 const kind='team';let d=setup('swiss',kind),t=d.teamEvents[0],ids=t.teams.map(x=>x.id);
 const cmd=U.manualCommand(t,true,false,[{white:ids[0],black:ids[1]},{white:ids[2],black:ids[3]}]);d=apply(d,kind,cmd);t=d.teamEvents[0];
 const m=t.rounds[0].matches[0],a=t.teams[0].members,b=t.teams[1].members;
 d=apply(d,kind,{type:'lineup',round:1,game:0,a:[a[2].id,a[0].id],b:[b[1].id,b[2].id]});
 d=apply(d,kind,{type:'result',round:1,game:0,board:0,result:'1-0'});
 assert.throws(()=>apply(d,kind,{type:'lineup',round:1,game:0,a:[a[0].id,a[1].id],b:[b[0].id,b[1].id]}),/Limpe/);
 t=d.teamEvents[0];assert.equal(U.historyRows(t,true,t.rounds[0])[0].white,a[2].name);
 d=apply(d,kind,{type:'teamCorrection',round:1,game:0,board:0,result:null,confirm:true});
 d=apply(d,kind,{type:'teamUndo',round:1,confirm:true});assert.equal(d.teamEvents[0].rounds.length,0);
});
test('round-robin history allows correction but not alteration of protected rounds',()=>{
 const kind='individual';let d=setup('rr');d=apply(d,kind,{type:'generate'});
 for(const [game,g] of d.events[0].rounds[0].games.entries())if(g.black)d=apply(d,kind,{type:'result',round:1,game,result:'1-0'});
 d=apply(d,kind,{type:'review',round:1});d=apply(d,kind,{type:'generate'});
 const correction={type:'historicalResult',round:1,game:0,result:'0-1',confirm:true};
 assert.throws(()=>apply(d,kind,correction),/conferida/);
 d=apply(d,kind,{type:'reopen',round:1,reason:'Correção de súmula'});
 d=apply(d,kind,correction);assert.equal(U.historyRows(d.events[0],false,d.events[0].rounds[0])[0].result,'0-1');
});
test('browser loads shared motor and advanced module before the page controller',()=>{
 const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'../..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
 const context=vm.createContext({console});
 for(const [,src] of read('live.html').matchAll(/<script src="([^"]+)"/g)){
  if(src==='modules/live/page.js')break;
  vm.runInContext(read(src),context,{filename:src});
 }
 assert.equal(typeof context.ChessLiveAdvanced.mount,'function');assert.equal(typeof context.ChessLiveAdvanced.manualCommand,'function');
 assert(read('live.html').includes('data-tab="settings" hidden'));assert(read('live.html').includes('data-tab="history" hidden'));
});
