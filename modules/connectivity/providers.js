/* ChessKing — contrato de acesso v1. Sem DOM, credenciais ou transporte global. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ChessProviders = factory();
})(globalThis, function () {
  'use strict';
  const VERSION = 1;
  const revision = n => Number.isSafeInteger(n) && n >= 0;
  const session = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
  const commands = Object.freeze(['generate', 'review', 'reopen', 'result', 'advance', 'incident', 'resolveIncident']);
  const administrative = Object.freeze(['enroll','addPlayer','editPlayer','playerActive','removePlayer','enrollRegistry','addTeam','editTeam','removeTeam','lineup','awardSettings','availability','manualPairing','editBye','tournamentSettings','arbitrationSettings','exchangeSettings','reportSettings','undoRound','clearResult','historicalResult','teamCorrection','teamUndo','playerMetadata','swapColors','linkRegistry']);

  function commandEnvelope(input,role){
    const request=typeof input==='string'?JSON.parse(input):input;
    if(!revision(request?.revision)||typeof request.operationId!=='string'||!/^[a-f0-9]{32}$/.test(request.operationId)||!(commands.includes(request.command?.type)||(role==='admin'&&administrative.includes(request.command?.type)))||!['admin','arbiter'].includes(role))throw Error('Comando do Host inválido.');
    return request;
  }
  // Live must bind a future queue to an authenticated project and principal.
  // Never use a token as the identity or share the old LAN scope.
  function queueNamespace(kind,authority){
    if(kind==='host'&&authority===undefined)return 'chessking-host-outbox-v1:';
    if(kind!=='live'||typeof authority!=='string'||!/^[-a-zA-Z0-9_.]{1,160}$/.test(authority))throw Error('Autoridade da fila inválida.');
    return 'chessking-live-outbox-v1:'+authority+':';
  }
  function local(adapter) {
    if (adapter?.kind !== 'local') throw Error('Armazenamento local inválido.');
    let confirmed = null;
    function accept(raw) {
      confirmed = Object.freeze({revision: raw, data: raw});
      return raw;
    }
    function readRaw() { return accept(adapter.readRaw()); }
    function writeRaw(raw, expected) { return accept(adapter.writeRaw(raw, expected)); }
    // O editor ainda depende do término da escrita antes de redesenhar a tela.
    return Object.freeze({
      ...adapter, version: VERSION, readRaw, writeRaw,
      state: () => ({confirmed, pending: 0}),
      async read() { readRaw(); return confirmed; },
      async execute(input) {
        if (input?.command?.type !== 'saveLocal') throw Error('Comando local inválido.');
        writeRaw(input.command.raw, input.revision);
        return confirmed;
      }
    });
  }

  function freezeData(value) {
    if (value && typeof value === 'object') {
      for (const child of Object.values(value)) freezeData(child);
      Object.freeze(value);
    }
    return value;
  }

  // Uma instância por sessão administrativa ou credencial LAN.
  // O transporte recebe caminhos relativos a /api/v1. A fila mantém o corpo original.
  function host({role, sessionId, query, send}) {
    if (!['admin', 'arbiter', 'viewer'].includes(role) ||
        (role === 'admin' && (typeof sessionId !== 'string' || !session.test(sessionId)))) {
      throw Error('Identidade do Host inválida.');
    }
    const path = role === 'admin' ? '/sessions/' + sessionId : role === 'arbiter' ? '/arbiter' : '/view';
    let confirmed = null, pending = 0, sequence = 0, accepted = 0;
    function accept(response, order, request) {
      const r = response?.revision;
      if (!revision(r) || !['individual', 'team'].includes(response.kind) ||
          !Array.isArray(response.games) || !Array.isArray(response.standings) ||
          (role === 'admin' && response.id !== sessionId) ||
          (role === 'arbiter' && (!session.test(response.member?.id) ||
            (confirmed && response.member.id !== confirmed.data.member.id)))) {
        throw Error('Resposta da sessão inválida. Atualize os dados.');
      }
      const {operation, ...projection} = response;
      if (request && (operation?.id !== request.operationId ||
          typeof operation.replayed !== 'boolean' || !revision(operation.appliedRevision) ||
          operation.appliedRevision <= request.revision || operation.appliedRevision > r)) {
        throw Error('Resposta sem comprovante válido.');
      }
      // Um recibo anterior ainda confirma a tentativa. Nunca retroceda o placar.
      // Em empate, prefira a consulta completa (o POST administrativo omite o histórico).
      if (!confirmed || r > confirmed.revision ||
          (r === confirmed.revision && !request && order > accepted)) {
        confirmed = Object.freeze({revision: r, data: freezeData(projection)});
        accepted = order;
      }
      return request ? {...confirmed, operation} : confirmed;
    }
    async function read() {
      const order = ++sequence;
      return accept(await query(path), order);
    }
    async function execute(input) {
      if (role === 'viewer') throw Error('Acesso somente para leitura.');
      const body = typeof input === 'string' ? input : JSON.stringify(input);
      const request = commandEnvelope(body,role);
      const order = ++sequence;
      pending++;
      try {
        return accept(await send(path + '/command', body), order, request);
      } finally {
        pending--;
      }
    }
    return Object.freeze({
      kind: 'host', version: VERSION, role, sessionId: role === 'admin' ? sessionId : undefined,
      read, execute, state: () => ({confirmed, pending})
    });
  }

  return Object.freeze({VERSION, local, host, commandEnvelope, queueNamespace});
});
