# ChessKing — Contratos de conectividade v1

## Provedor local implementado

`modules/connectivity/local.js` exporta `ChessConnectivityLocal` (UMD/CommonJS). `create(storage?)` devolve `{kind:'local', key, readRaw(), writeRaw(raw, expected), matches(event)}`. `readRaw()` devolve string ou `null`; `writeRaw` compara a revisão bruta persistida, grava somente quando diferente e devolve a string. `matches` identifica alterações externas do armazenamento. A comparação não é uma transação multiaba; use um editor por vez. Preferências de interface e tema continuam locais. Não há provedor remoto simulado, seleção de endpoint ou requisições externas na v3.1.0.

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

## Contrato remoto proposto para o provedor integrado

A API do Host incorporado já existe; consulte [HOST-API.md](HOST-API.md). O contrato abaixo orienta a adaptação da interface completa e não representa uma nova API disponível.

Separar consultas de comandos: o cliente obtém um snapshot autorizado e a revisão da sessão, envia operações tipadas e recebe confirmações ou rejeições. O provedor futuro será assíncrono, independente da leitura síncrona local existente; não substituir `localStorage` diretamente por uma chamada HTTP. A interface deverá distinguir estado local, remoto confirmado e pendente. Endpoints, transporte e schemas finais serão versionados com o Host.

- Sessão: ID, competição, estado (`active`, `paused`, `readonly`, `closed`), revisão, timestamps e proprietário.
- Convite: ID, papel, escopo de mesas/competição, permissões, expiração e estado de consumo/revogação. Segredo aleatório não é o ID público; armazenar de forma segura, nunca em logs ou backups.
- Colaborador: ID de sessão, nome/apelido, papel, escopo e credencial revogável. Nome não autentica identidade. O servidor deve validar o acesso em todas as consultas, comandos e notificações.
- Operação: ID idempotente, sessão, tipo, rodada/ID da partida estável, revisão esperada, dados específicos do comando; identidade do autor e timestamp obtidos pelo servidor. Exemplos futuros: `setResult`, `addIncident`, `correctResult`, `confirmRound`, `generateRound` (somente autorizado). Revisões de rodada/partida precisam evitar reutilização de identificadores após desfazer uma rodada.
- Resultado: confirmação após transação persistida, nova revisão e evento de atualização, ou rejeição explícita (`forbidden`, `conflict`, `invalid`, `closed`). Reconexão consulta snapshot/deltas; pendências locais não sobrescrevem dados confirmados sem revisão.
- HTTP para comandos e WebSocket ou SSE para atualizações; o Host serve as páginas no mesmo endereço local. SQLite e motor compartilhado validam operações. Live poderá mapear o mesmo contrato para Supabase Auth/RLS/RPC/Realtime. Limitar dados de espectadores, registrar auditoria e testar concorrência, revogação, recuperação e falha de conexão antes de liberar edição colaborativa.

Nenhuma operação remota, sessão, convite, token ou conexão real é implementada na v3.1.0. O protocolo remoto é uma especificação de planejamento, sujeita aos testes da v3.2.0 em diante.
