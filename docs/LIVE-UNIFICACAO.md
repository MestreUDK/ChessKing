# ChessKing — 3.9.1 e unificação do gerenciador

> Desde 3.9.2, os builds oficiais também aceitam Actions Variables. Consulte [Central de torneios e distribuição](LIVE-CATALOGO.md).

## Vincular o projeto uma única vez

No arquivo `modules/live/project-config.js` do repositório, substitua os dois
campos vazios pela URL raiz HTTPS do projeto Supabase e pela chave pública
publishable (ou anon legada). Obtenha esses valores no painel do seu projeto.
Exemplo (valores fictícios):

```js
globalThis.ChessLiveProject = {
  url: "https://seuprojeto.supabase.co",
  key: "sb_publishable_SUA_CHAVE_PUBLICA"
};
```

Não inclua chave service_role, chave sb_secret, token pessoal, senha ou chave
de assinatura Android. A configuração pública é entregue aos clientes; a
proteção dos dados depende de autenticação e autorização do servidor.
Com o arquivo preenchido, o Live abre diretamente para login ou convite,
e não permite troca de projeto. Atualize a PWA e recompile manualmente os
aplicativos quando desejar distribuir essa configuração. Sem os valores,
a instalação de desenvolvimento mantém a configuração manual.

## Migração e exclusão

1. Aplique `supabase/migrations/202612290009_live_deletion.sql` no SQL Editor.
2. Execute `supabase/tests/verify-deletion.sql`.
3. Publique a Edge Function pelo workflow manual Publicar ChessKing Live.
4. Abra o torneio e exporte um backup na área Dados e backups.
5. Volte à lista, arquive o torneio, clique Mostrar arquivados e use Excluir
   definitivamente. Confirme e digite o nome exato. O banco verifica proprietário,
   estado arquivado e revisão. Convites, acessos e dados da sessão são removidos;
   cadastro permanente e outros torneios permanecem intactos.

A exclusão é de torneios completos, não de uma mesa isolada. Para limpar
resultados, utilize as operações de arbitragem existentes. Arquivar é reversível;
excluir não. Um backup importado cria uma nova cópia, sem restaurar convites.

## Limites do suíço

A situação é calculada pelo motor compartilhado. Se todos os jogadores
registrados já se enfrentaram em partidas efetivamente jogadas, e todas as
rodadas registradas estão completas, o torneio termina mesmo com limite
configurado maior. Não se impõe um teto artificial baseado só no número de
inscritos: folgas solicitadas, W.O., inscrições tardias e indisponibilidades
podem mudar as possibilidades. Restrições de cor ou folga que bloquearem
um pareamento antes disso ainda exigem revisão pela arbitragem.

## Próximo marco: um gerenciador, três conexões

O motor, contratos e operações já são comuns entre as modalidades. Persistência
e autorização diferem por necessidade: JSON no navegador local, SQLite no
Host/desktop e Android Host, Supabase no Live. A interface Live ainda tem seu
próprio catálogo e editor; não se considera unificação visual concluída.

- Inventariar ações e telas equivalentes no Local/Host e Live, incluindo
  relatórios, eventos multicategorias, ajustes, arbitragem e backups.
- Extrair apresentação e fluxo de criação/edição para componentes comuns;
  adaptar o provedor de dados em vez de duplicar telas.
- Manter rede local como opção de colaboração e Live como opção internet,
  com indicação explícita de autoridade de gravação; nenhuma sincronização
  bidirecional automática ou duplicação silenciosa de torneios.
- Homologar a abertura, edição, exclusão, recuperação, convidado, permissões,
  interrupções e resultados de todos os formatos em PWA, Android e Windows.
- Somente então consolidar a v4.0.0.
