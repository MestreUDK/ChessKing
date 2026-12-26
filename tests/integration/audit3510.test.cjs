'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {randomUUID}=require('node:crypto');
const {openStore}=require('../../server/host/database');
const {N,T,B}=require('../../server/host/core');
const Providers=require('../../modules/connectivity/providers');
const {buildAndroidAssets}=require('../../scripts/build-android-assets.cjs');
const command=(s,x,c)=>s.command(x.id,x.revision,c,randomUUID().replaceAll('-',''));
async function collective(s,format){
 let x=await s.createNative({creationId:randomUUID(),kind:'team',settings:{name:'Equipes',format,boards:2,limit:3}});
 for(let i=0;i<4;i++)x=command(s,x,{type:'addTeam',team:{name:'Equipe '+i,captain:'',members:['A'+i,'B'+i,'Reserva '+i]}});
 return command(s,x,{type:'generate'});
}
const complete=(s,x)=>{for(const g of x.games.filter(g=>g.black))x=command(s,x,{type:'result',round:x.round,game:g.game,board:g.board,result:'1-0'});return x;};
test('classificação por equipe, jogador e tabuleiro usa os mesmos dados do Core, incluindo W.O. e reservas',async t=>{
 const s=openStore(':memory:');t.after(()=>s.stop());let x=await collective(s,'rr');x=complete(s,x);const g=x.games[0];x=command(s,x,{type:'result',round:1,game:g.game,board:g.board,result:'1F-0F',confirm:true});
 const data=B.parse(s.exportData(x.id,'backup')).teamEvents[0],a=T.individualRows(data),r=T.rankingRows(data);
 assert.equal(a[0].length,6);assert.equal(r[0].length,9);assert.equal(a.filter(row=>row[2]==='Geral').length,12);assert.equal(a.filter(row=>String(row[0]).startsWith('Reserva')&&row[2]!=='Geral').length,0);
 assert.match(s.exportData(x.id,'standings'),/"Folgas"/);assert.match(s.exportData(x.id,'standings'),/"PC";"PT";"V";"E";"D"/);
 assert.equal(T.individuals(data).reduce((n,p)=>n+p.wins,0),3);
});
test('correção coletiva preserva calendário, valida confirmação, revisão, registro e fila de partida',async t=>{
 const s=openStore(':memory:');t.after(()=>s.stop());let x=await collective(s,'rr');x=complete(s,x);const first=x.games[0];
 x=command(s,x,{type:'generate'});const prev=x;
 const correction={type:'teamCorrection',round:1,game:first.game,board:first.board,result:'0-1',confirm:true};
 assert.throws(()=>command(s,x,{...correction,result:null}),/histórica/);assert.throws(()=>command(s,x,{...correction,confirm:false}),/Confirme/);
 x=command(s,x,correction);assert.throws(()=>command(s,prev,correction),/Revisão/);assert.equal(s.get(x.id).history[0].matches[first.game].games[first.board].result,'0-1');
 let g=x.games[0];x=command(s,x,{type:'result',round:2,game:g.game,board:g.board,result:'1-0'});const before=x;g=x.games[0];x=command(s,x,{type:'teamCorrection',round:2,game:g.game,board:g.board,result:null,confirm:true});
 assert.equal(x.games[0].result,null);assert.throws(()=>s.command(x.id,before.revision,{type:'result',round:2,game:g.game,board:g.board,result:'0-1',gameRevision:g.gameRevision}),/mudou|Revisão/);
 assert.match(s.get(x.id).audit.find(a=>a.action==='teamCorrection').detail,/"after":null/);
 const invitation=s.invite(x.id,x.revision),member=s.join(invitation.token,'Árbitro');x=s.get(x.id);for(const c of [{type:'teamCorrection',round:2,game:0,board:0,result:null,confirm:true},{type:'teamUndo',round:2,confirm:true}])assert.throws(()=>s.arbiterCommand(member.token,x.revision,c,randomUUID().replaceAll('-','')),/não autorizada/);
 x=command(s,x,{type:'teamUndo',round:2,confirm:true});assert.equal(x.round,1);assert.equal(s.get(x.id).history.length,1);
});
test('suíço coletivo impede correções históricas e aceita desfazer a rodada atual',async t=>{
 const s=openStore(':memory:');t.after(()=>s.stop());let x=complete(s,await collective(s,'swiss'));x=command(s,x,{type:'generate'});
 assert.throws(()=>command(s,x,{type:'teamCorrection',round:1,game:0,board:0,result:'0-1',confirm:true}),/histórica/);
 assert.throws(()=>command(s,x,{type:'teamUndo',round:1,confirm:true}),/Confirme/);
 x=command(s,x,{type:'teamUndo',round:2,confirm:true});assert.equal(x.round,1);
});
test('provedor autoriza novas operações apenas no painel administrativo',async()=>{
 const id=randomUUID(),operationId=randomUUID().replaceAll('-',''),base={id,kind:'team',games:[],standings:[],revision:1,operation:{id:operationId,appliedRevision:1,replayed:false}};
 const admin=Providers.host({role:'admin',sessionId:id,query:async()=>base,send:async()=>base});
 const arbiter=Providers.host({role:'arbiter',query:async()=>base,send:async()=>{throw Error('não deve enviar');}});
 for(const type of ['teamCorrection','teamUndo']){const input={revision:0,operationId,command:{type}};await admin.execute(input);await assert.rejects(arbiter.execute(input),/inválido/);}
});
test('APK recebe o mesmo Host e os módulos compartilhados da PWA, sem cópia divergente',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ck3510-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));const out=buildAndroidAssets(path.join(dir,'chesskingAssets')),root=path.resolve(__dirname,'../..');
 for(const f of ['core/tournament.js','core/interface.js','modules/teams/teams.js','modules/connectivity/providers.js','assets/css/theme.css'])for(const sub of ['www','host'])assert.deepEqual(fs.readFileSync(path.join(out,sub,f)),fs.readFileSync(path.join(root,f)));
 for(const f of ['index.html','style.css','common.js','app.js','advanced.js','tournaments.js'])assert.deepEqual(fs.readFileSync(path.join(out,'host/server/host/frontend',f)),fs.readFileSync(path.join(root,'server/host/frontend',f)));
});
test('métricas e CSV individual compartilham a mesma fonte, rodadas escolhidas incluem Elo, folga e pontos anteriores',async t=>{
 const s=openStore(':memory:');t.after(()=>s.stop());let x=await s.createNative({creationId:randomUUID(),settings:{name:'Individual',format:'swiss',mode:'manual',color:'white',limit:2}});
 x=command(s,x,{type:'enroll',list:'Ana\nBia\nCaio',columns:[]});x=command(s,x,{type:'generate'});
 const g=x.games.find(g=>g.black);x=command(s,x,{type:'result',round:1,game:g.game,result:'1-0'});x=command(s,x,{type:'generate'});
 const data=B.parse(s.exportData(x.id,'backup')).events[0];assert.deepEqual(x.metrics,N.metrics(data));assert.equal(N.rosterRows(data).length,4);
 const rows=N.roundRows(data,1);assert.equal(rows[0].length,12);assert(rows.some(r=>r[0]==='BYE'));assert(rows.some(r=>r[7]==='1-0'));assert.throws(()=>N.roundRows(data,99),/indisponível/);
});
