# ChessKing — Contratos de conectividade v1

## Provedor local implementado

`modules/connectivity/local.js` exporta `ChessConnectivityLocal` (UMD/CommonJS). `create(storage?)` devolve `{kind:'local', key, readRaw(), writeRaw(raw, expected), matches(event)}`. `readRaw()` devolve string ou `null`; `writeRaw` compara a revisão bruta persistida, grava somente quando diferente e devolve a string. `matches` identifica alterações externas do armazenamento. A comparação não é uma transação multiaba; use um editor por vez. Preferências de interface e tema continuam locais. A API síncrona continua disponível. A partir da v3.2.1 o editor usa o adaptador de contrato comum descrito abaixo.

## Arquivo de transferência manual implementado

`modules/connectivity/transfer.js` (UMD/CommonJS) depende de `modules/backup/backup.js` e `modules/arbitration/arbitration.js`. O wrapper é **ChessKingTransfer**, versão 1, não aceito pela importação normal de backups. Exemplo esquemático (valores ilustrativos, não um arquivo válido):

```json
{
  "format": "ChessKingTransfer",
  "version": 1,
  "phase": "request",
  "transferId": "UUID gerado pelo Core",
  "kind": "individual",
  "tournamentId": "ID original",
  "originId": "ID de origem para deduplicação",
  "baseline": "SHA-256 hexadecimal da carga original normalizada",
  "createdAt": "2026-12-03T15:00:00.000Z",
  "payload": {
    "format": "ChessKing", "version": 10, "scope": "event",
    "events": [], "registry": [], "teamEvents": [], "meetings": []
  }
}
```

A carga deve conter exatamente uma competição: `individual` usa `scope:event`, `events` com um item e somente cadastros vinculados; `team` usa `scope:full` **dentro do wrapper**, `teamEvents` com um item, demais listas vazias. Nunca importe o conteúdo interno coletivo como restauração completa do Core. `meetings` é sempre vazio; as referências já existentes no Core permanecem intactas. O limite total é 32 MiB. `parse(raw)` valida wrapper, identidade, origem e estrutura da carga com o validador de backup v10. A canonização ordena chaves de objetos e cadastros por ID, preserva ordem de arrays e aplica as normalizações do validador. SHA-256 usa Web Crypto (HTTPS/localhost no navegador, Node.js 22+ no servidor).

Fluxo: `createRequest(db,kind,id)` cria o envio; `putReceipt(storage,p)` registra localmente os metadados da revisão; `serialize(p)` gera JSON. O Host chama `verifyRequest(p)` antes de importar, preserva o pedido original, trabalha em cópia separada e usa `createReturn(request,updatedDb)` ao encerrar. O retorno conserva os mesmos metadados e usa `phase:return` com a carga atualizada; não pode criar ou alterar cadastros permanentes. O Core usa `getReceipt`, `planReturn(db,p,receipt)` e confirmação explícita antes de gravar a nova cópia, mantendo os demais dados. O registro é consumido após gravação bem-sucedida; um novo envio invalida o anterior. A alteração local do torneio ou de cadastros vinculados impede retorno. Outros torneios podem mudar normalmente. Não há mesclagem automática nem substituição por nome.

O hash identifica a revisão original, **não autentica a origem nem assina o retorno**. Utilize arquivos somente de origem confiável. A validação estrutural não certifica regras FIDE. O registro local de envio fica em `chessking-transfer-v1:<kind>:<id codificado>`; não faz parte do backup JSON v10. O retorno só é aceito no navegador onde o envio foi registrado, enquanto o registro existir. Em caso de perda do registro, preserve os arquivos e não force a substituição do original.

## Contrato dos provedores v1 (implementado na v3.2.1)

`modules/connectivity/providers.js` exporta `ChessProviders` (UMD/CommonJS). Ambos os provedores têm `kind`, `version=1`, `read()` e `execute(input)` assíncronos e `state()`, consulta síncrona do último estado conhecido.

- A leitura retorna `{revision,data}` após obter o estado da autoridade de gravação. Antes da primeira leitura ou confirmação, `state().confirmed` é nulo.
- O estado confirmado não inclui rascunhos, tentativas locais nem alterações ainda sem confirmação. `state().pending` conta apenas comandos em execução no provedor; a fila persistente do Host continua responsável pelas tentativas duráveis e pendências bloqueadas.
- Local: `ChessProviders.local(ChessConnectivityLocal.create())` conserva `readRaw(), writeRaw(raw, expected), matches(event), key`. A revisão é a própria string persistida ou null. A API assíncrona recebe `{revision, command:{type:'saveLocal', raw}}`. Falha de armazenamento ou divergência não altera a última confirmação. A interface existente usa a API imediata: não há rede nem nova chave.
- Host: `ChessProviders.host({role,sessionId,query,send})` usa o transporte injetado, com uma instância por sessão administrativa ou credencial LAN. O mesmo arquivo é servido pelos painéis em `/providers.js` e fica no cache da PWA para uso offline do Local. As rotas da API são as descritas em [HOST-API.md](HOST-API.md).
- O Host recebe o corpo da operação já serializado pela fila, ou o objeto `{revision,command,operationId}`. Tipos aceitos: generate, result, advance, review, reopen, incident, resolveIncident. Na v3.3.0 o organizador também pode executar addPlayer, enroll, editPlayer e removePlayer. O corpo é reenviado exatamente como registrado; o servidor valida as permissões e revisões. O provedor não autoriza comandos por si só.
- A confirmação contém `{revision,data,operation}` com o recibo da tentativa. Valida o identificador e os limites da revisão aplicada. Uma resposta atrasada pode confirmar a operação sem retroceder o estado oficial. Em uma mesma revisão, consultas posteriores podem atualizar metadados, como o ingresso de um árbitro.
- O espectador possui somente leitura. Os provedores não persistem credenciais, não selecionam endpoints externos e não fazem transferência automática nem gravação de snapshot remoto.

O Host ainda usa a fila v1 do navegador e os recibos transacionais do SQLite. SSE notifica mudanças e desencadeia consultas. O painel Host utiliza o provedor para inscrições e rodadas. O editor Local continua usando o armazenamento do navegador. Se o organizador restaurar manualmente um banco anterior, reinicie o Host e recarregue os painéis para estabelecer novo estado confirmado. O SQLite recebe a coluna aditiva `creation_hash` na v3.3.0. O backup JSON v10 e a transferência v1 não mudaram.

## Próximos passos

A v3.3.0 adapta a área administrativa com criação direta de torneios individuais, inscrições e acesso ao modo Local. A autoridade remota deve continuar confirmando cada comando antes de refletir o resultado oficial. A expansão para cadastros, equipes, eventos e documentos seguirá nas versões seguintes.

O Live futuro poderá usar o mesmo padrão de consultas e comandos com Supabase Auth, RLS, funções transacionais e Realtime. Ainda não há integração, credenciais ou chamadas de rede ao Supabase. Cada campeonato deve possuir uma única autoridade de gravação. Não há troca automática de autoridade em caso de falha de rede.

Na v3.3.1 o catálogo administrativo utiliza revisão independente e recibos transacionais. A escalação altera a revisão de proteção da rodada inteira. Backups gerais usam JSON v10 e não contêm credenciais ou filas.

A v3.3.2 inclui prévia de backup vinculada às revisões das sessões e catálogo, confirmação atômica e recibo próprio. Comandos manuais de emparceiramento invalidam revisões da rodada. Credenciais e autorização continuam excluídas de backups JSON.

## Consolidação 3.5.11

O motor de operações do Host reside em `modules/connectivity/operations.js` (Node e navegador); o antigo módulo do servidor reexporta o mesmo objeto. Regras, validação e projeção são reutilizáveis; autorização, transações, revisões e recibos continuam sob responsabilidade do servidor. Não executar comandos de um árbitro apenas com base na validação do cliente. A PWA local ainda usa persistência síncrona por snapshot.

`commandEnvelope` valida formato/revisão/identificador/tipo e perfil declarado; não substitui autorização confiável. A fila LAN mantém seu prefixo existente; `queueNamespace('live', authority)` reserva prefixo distinto por projeto e identidade autenticada. Não usar tokens no identificador. Nenhum adaptador Live é ativado. A próxima fase deve validar isolamento, autorização, operação idempotente e consistência em transação no servidor.

## Fundação 3.6.0 — Live

Contrato SQL v1: `ck_live_status` é diagnóstico público; `ck_live_list` e `ck_live_read` retornam somente sessões do organizador autenticado permanente. As funções `ck_live_create`, `ck_live_read_for_owner`, `ck_live_receipt` e `ck_live_commit` exigem o papel servidor `service_role`, que nunca pertence ao cliente. O módulo de orquestração `server/live/foundation.cjs` aceita identidade já verificada na fronteira de autenticação e executa o motor compartilhado. Nenhuma rota HTTP, Edge Function ou UI Live é publicada nesta versão.

Uma operação por sessão é serializada em transação com trava de linha, revisão inteira exata e recibo único. Reenvio idêntico retorna o estado mais recente e a revisão originalmente aplicada; um identificador reaproveitado com outro conteúdo falha. A revisão por partida, permissões de árbitros, convites e Realtime virão nas próximas etapas. A fila Live não é ativada.

## Live experimental 3.6.1

A Edge Function chessking-live aceita POST com action e Authorization Bearer do usuário. Cada ação privada verifica o usuário em Auth; o papel de serviço permanece no servidor. O identificador e perfil fornecidos pelo cliente não autorizam nada. Criar, ler e escrever como organizador exige propriedade. A migração 002 introduz convites armazenados por SHA-256 e associação individual de árbitros. A revogação, o ingresso e o commit de árbitro usam trava da sessão. O árbitro recebe projeção, nunca o backup, e só lança resultado pendente. A revisão é global e estrita; reenvio conserva operationId. Sem Realtime, fila durável ou mesclagem por partida nesta versão.

## Live 3.6.2 — sinais e recibos

A publicação supabase_realtime contém apenas public.ck_live_signal (ID/revisão);
RLS autoriza organizador ou árbitro ativo. O navegador recebe avisos, consulta
o sinal autenticado e lê o estado pela Edge Function. Consulta periódica e
reconexão recuperam eventos perdidos. Não há escrita direta pelo cliente.

A ação result3 usa baseRevision original e operationId persistidos. A RPC
ck_live_v3_result verifica o histórico de recibos desde a base: resultados
em outras partidas/tabuleiros podem ser reaplicados no estado atual; conflito
na mesma partida ou mudança estrutural exige conferência. A revisão global
continua sendo o CAS transacional. O recibo registra a revisão real de aplicação
e a base original no comando. Demais comandos continuam estritos. A fila
persistente não contém JWT, senha ou snapshot e é isolada por projeto/ator/sessão.
