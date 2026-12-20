'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const Local = require('../modules/connectivity/local');
const Providers = require('../modules/connectivity/providers');
const sessionId = '12345678-1234-1234-1234-123456789abc';
const operationId = 'b'.repeat(32);
const request = {revision: 4, command: {type: 'generate'}, operationId};
const snapshot = revision => ({revision, id: sessionId, kind: 'individual', games: [], standings: []});
const receipt = {id: operationId, appliedRevision: 5, replayed: false};
const admin = (query, send) => Providers.host({role:'admin', sessionId, query, send});

test('Local usa a mesma revisão nas chamadas imediatas e assíncronas, inclusive quando vazio', async () => {
  let saved = null;
  const p = Providers.local(Local.create({
    getItem: () => saved,
    setItem: (k, v) => { assert.equal(k, 'chessking-v1'); saved = v; }
  }));
  assert.equal(p.state().confirmed, null);
  const empty = await p.read();
  assert.deepEqual(empty, {revision:null, data:null});
  const command = {type:'saveLocal', raw:'{"events":[]}'};
  await p.execute({revision:empty.revision, command});
  assert.equal(p.readRaw(), command.raw);
  const prior = p.state().confirmed;
  saved = 'outra janela';
  await assert.rejects(p.execute({revision:prior.revision, command}), /outra janela/);
  assert.equal(p.state().confirmed, prior);
  assert.equal(saved, 'outra janela');
  assert.equal((await p.read()).data, saved);
  await assert.rejects(p.execute(request), /local/);
});

test('Local preserva o último estado confirmado se o armazenamento falhar', async () => {
  const p = Providers.local(Local.create({getItem: ()=>'{}', setItem: ()=>{throw Error('quota');}}));
  const original = await p.read();
  await assert.rejects(p.execute({revision:'{}',command:{type:'saveLocal',raw:'[]'}}), /quota/);
  assert.equal(p.state().confirmed, original);
});

test('Host só publica após confirmação, preserva o corpo exato e impede mutação pelo editor', async () => {
  const reply = Promise.withResolvers();
  const body = JSON.stringify(request, null, 2);
  const p = admin(async () => snapshot(4), (path, raw) => {
    assert.equal(path, '/sessions/'+sessionId+'/command');
    assert.equal(raw, body);
    return reply.promise;
  });
  const before = await p.read();
  const pending = p.execute(body);
  assert.deepEqual(p.state(), {confirmed:before, pending:1});
  reply.resolve({...snapshot(5), games:[{result:'1-0'}], operation:receipt});
  const result = await pending;
  assert.equal(result.revision, 5);
  assert.equal(result.operation.id, operationId);
  assert.equal(p.state().pending, 0);
  assert.equal(p.state().confirmed.data.operation, undefined);
  assert.throws(()=>{result.data.games[0].result='0-1';}, TypeError);
});

test('Host mantém a revisão oficial em falha, conflito, resposta incompleta ou recibo incompatível', async () => {
  const conflict = Object.assign(Error('Conflito'), {status:409});
  let reply;
  const p = admin(async () => snapshot(4), async () => reply());
  const before = await p.read();
  for (const operation of [null, {...receipt,id:'0'.repeat(32)}, {...receipt,appliedRevision:6},
    {...receipt,appliedRevision:4}, {...receipt,replayed:'false'}]) {
    reply = () => ({...snapshot(5),operation});
    await assert.rejects(p.execute(request), /comprovante/);
  }
  reply = () => ({...snapshot(5), id:'outra', operation:receipt});
  await assert.rejects(p.execute(request), /sessão/);
  reply = () => ({revision:5, operation:receipt});
  await assert.rejects(p.execute(request), /sessão/);
  reply = () => {throw conflict;};
  await assert.rejects(p.execute(request), e=>e === conflict);
  reply = () => {throw Error('offline');};
  await assert.rejects(p.execute(request), /offline/);
  assert.deepEqual(p.state(), {confirmed:before, pending:0});
});

test('Consultas fora de ordem e recibo tardio não fazem regredir o placar ou a lista de árbitros', async () => {
  const first = Promise.withResolvers(), late = Promise.withResolvers();
  let n = 0;
  const p = admin(() => ++n === 1 ? first.promise : {...snapshot(7),members:['Ana']}, ()=>late.promise);
  const a = p.read(), b = p.execute(request);
  const updated = await p.read();
  first.resolve({...snapshot(7),members:[]});
  assert.equal(await a, updated);
  late.resolve({...snapshot(5),operation:{...receipt,replayed:true}});
  const retry = await b;
  assert.equal(retry.operation.appliedRevision, 5);
  assert.equal(retry.revision, 7);
  assert.deepEqual(retry.data.members, ['Ana']);
  assert.equal(p.state().confirmed, updated);
});

test('Provedor por identidade, sem escrita do espectador, troca de membro ou transferência integral', async () => {
  const send = () => assert.fail('nenhum envio');
  const viewer = Providers.host({role:'viewer',query:path=>{assert.equal(path,'/view');return snapshot(4);},send});
  await viewer.read();
  await assert.rejects(viewer.execute(request), /leitura/);
  let member = {id:sessionId};
  const arb = Providers.host({role:'arbiter',query:()=>({...snapshot(4),member}),send});
  await arb.read();
  member = {id:'f'.repeat(8)+sessionId.slice(8)};
  await assert.rejects(arb.read(), /sessão/);
  await assert.rejects(arb.execute({...request,command:{type:'saveLocal',raw:'{}'}}), /inválido/);
  await assert.rejects(arb.execute({...request,operationId:null}), /inválido/);
  assert.throws(()=>Providers.host({role:'live'}), /inválida/);
  assert.throws(()=>Providers.host({role:'admin',sessionId:'../config'}), /inválida/);
});
