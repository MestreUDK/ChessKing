'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto'),{openStore}=require('../../server/host/database'),{E,N,B}=require('../../server/host/core'),X=require('../../modules/exchange/exchange'),D=require('../../modules/display/display'),{isPage,isDownload,ORIGIN}=require('../../platforms/desktop/policy.cjs');
const creation={name:'Paridade',format:'swiss',limit:3,mode:'manual',color:'white'};
test('regras compartilhadas, backup, bloqueios, retirada e desfazer com versões de mesa',async t=>{
 const s=openStore(':memory:');t.after(()=>s.stop());let x=await s.createNative({creationId:randomUUID(),settings:creation});
 const cmd=(c)=>x=s.command(x.id,x.revision,c,randomUUID().replaceAll('-',''));const data=()=>B.parse(s.exportData(x.id,'backup')).events[0];
 cmd({type:'enroll',list:'Ana\nBeto\nCris\nDani',columns:[]});
 const q={...s.get(x.id).settings,name:'Paridade ajustada',tieOrder:['sb','wins'],tieModel:'legacy',k:40,byePoints:.5};
 const local=data();N.updateSettings(local,q);cmd({type:'tournamentSettings',settings:q});for(const k of ['name','format','limit','tieModel','tieOrder','byePoints','k','firstWhite'])assert.deepEqual(data()[k],local[k]);
 cmd({type:'exchangeSettings',metadata:{city:'Breves',federation:'BRA'}});cmd({type:'reportSettings',columns:['school','ties']});assert.equal(data().exchange.city,'Breves');assert.deepEqual(data().reportColumns,['school','ties']);
 cmd({type:'arbitrationSettings',required:true});cmd({type:'generate'});
 const first=x.games[0];cmd({type:'swapColors',round:1,game:first.game});assert.equal(x.games[0].white,first.black);
 const rev=x.revision,game=x.games[0],old={type:'result',round:1,game:game.game,result:'1-0',gameRevision:game.gameRevision};
 assert.throws(()=>s.command(x.id,rev,{type:'tournamentSettings',settings:{...q,k:10}}),/Confirme/);
 assert.throws(()=>s.command(x.id,rev,{type:'tournamentSettings',settings:{...q,format:'rr',confirm:true}}),/Sistema/);
 for(const g of x.games)cmd({type:'result',round:1,game:g.game,result:'1-0'});
 assert.throws(()=>s.command(x.id,x.revision,{type:'generate'}),/Confira/);cmd({type:'review',round:1});
 assert.throws(()=>s.command(x.id,x.revision,{type:'undoRound',round:1,confirm:true}),/protegida/);assert.throws(()=>s.command(x.id,x.revision,{type:'clearResult',round:1,game:0,confirm:true}),/protegida/);
 cmd({type:'reopen',round:1,reason:'Conferir'});cmd({type:'clearResult',round:1,game:0,confirm:true});assert.equal(x.games[0].result,null);
 assert.throws(()=>s.command(x.id,rev,old),e=>e.status===409);
 cmd({type:'result',round:1,game:0,result:'½-½'});cmd({type:'review',round:1});
 assert.match(X.exportTRF(data()).data,/Breves/);assert.match(s.exportData(x.id,'standings'),/"SB";"V"/);assert.match(s.exportData(x.id,'cross'),/"R1"/);
 for(const view of Object.keys(D.VIEWS))assert(D.model(data(),view,1).html);
 cmd({type:'reopen',round:1,reason:'Cancelar rodada'});cmd({type:'undoRound',round:1,confirm:true});assert.equal(data().rounds.length,0);cmd({type:'generate'});assert.throws(()=>s.command(x.id,rev,old),e=>e.status===409);
});
test('histórico RR preserva calendário e só muda resultado não conferido',async t=>{
 const s=openStore(':memory:');t.after(()=>s.stop());let x=await s.createNative({creationId:randomUUID(),settings:{...creation,format:'rr'}});const cmd=c=>x=s.command(x.id,x.revision,c);
 cmd({type:'enroll',list:'A\nB\nC\nD',columns:[]});for(let n=1;n<=2;n++){cmd({type:'generate'});for(const g of x.games)if(g.black)cmd({type:'result',round:n,game:g.game,result:'1-0'});}
 cmd({type:'review',round:1});assert.throws(()=>cmd({type:'historicalResult',round:1,game:0,result:'0-1',confirm:true}),/protegida/);cmd({type:'reopen',round:1,reason:'Correção'});cmd({type:'historicalResult',round:1,game:0,result:'0-1',confirm:true});assert.equal(s.get(x.id).history[0].games[0].result,'0-1');assert.equal(x.round,2);
 const p=s.get(x.id).players[0];cmd({type:'playerMetadata',id:p.id,player:{club:'7A',category:'Sub-14',school:'Escola',age:13}});assert.equal(s.get(x.id).players[0].category,'Sub-14');
 assert(isPage(ORIGIN+'/reports/display.html?event=x'));assert(isDownload(ORIGIN+'/api/v1/sessions/'+x.id+'/cross'));
});

test('Pausar/Ativar usa a regra compartilhada, não remove histórico e rejeita comandos desatualizados',async t=>{
 const s=openStore(':memory:');t.after(()=>s.stop());let x=await s.createNative({creationId:randomUUID(),settings:creation});
 const cmd=c=>x=s.command(x.id,x.revision,c,randomUUID().replaceAll('-',''));
 const data=()=>B.parse(s.exportData(x.id,'backup')).events[0];
 cmd({type:'enroll',list:'Ana\nBeto\nCris\nDani',columns:[]});
 const id=data().players[0].id;cmd({type:'availability',players:[{id,active:true,points:.5}]});
 const local=data(),rev=x.revision;N.setActive(local,id,false);cmd({type:'playerActive',id,active:false});
 assert.deepEqual(data().players,local.players);assert.equal(data().players[0].nextBye,undefined);
 assert.throws(()=>s.command(x.id,rev,{type:'playerActive',id,active:true}),/Revisão/);
 assert.equal(s.get(x.id).canSetActive,true);cmd({type:'playerActive',id,active:true});cmd({type:'generate'});
 assert.equal(s.get(x.id).canSetActive,false);assert.throws(()=>cmd({type:'playerActive',id,active:false}),/Conclua/);
 for(const g of x.games)if(g.black)cmd({type:'result',round:1,game:g.game,result:'1-0'});
 const rounds=data().rounds;cmd({type:'playerActive',id,active:false});assert.deepEqual(data().rounds,rounds);
 cmd({type:'generate'});assert(!data().rounds[1].games.some(g=>g.white===id||g.black===id));
});
test('Pausar/Ativar antes do início em RR, bloqueado depois do calendário',async t=>{
 const s=openStore(':memory:');t.after(()=>s.stop());let x=await s.createNative({creationId:randomUUID(),settings:{...creation,format:'rr'}});
 const cmd=c=>x=s.command(x.id,x.revision,c,randomUUID().replaceAll('-',''));
 cmd({type:'enroll',list:'A\nB\nC\nD',columns:[]});const id=s.get(x.id).players[0].id;
 cmd({type:'playerActive',id,active:false});assert.equal(s.get(x.id).players[0].active,false);
 cmd({type:'playerActive',id,active:true});cmd({type:'generate'});
 for(const g of x.games)if(g.black)cmd({type:'result',round:1,game:g.game,result:'1-0'});
 assert.equal(s.get(x.id).canSetActive,false);assert.throws(()=>cmd({type:'playerActive',id,active:false}),/lista é fixa/);
});
