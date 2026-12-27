# v3.6.3 — desempenho e convites

## Implantar
1. Atualize o repositório com o ZIP de atualização. Aguarde todos os testes, inclusive PostgreSQL isolado.
2. No Supabase existente, execute apenas `supabase/migrations/202612270004_live_invites.sql`, depois `supabase/tests/verify-invites.sql`. Esperado: OK — Live recuperação de convites; schema 4, protocol 1, phase sync, collaboration true. Não repita 001/002/003.
3. Execute manualmente Publicar ChessKing Live. Aguarde GitHub Pages e feche/reabra abas antigas até v3.6.3. Não limpe armazenamento ou fila. Nenhum build nativo é necessário.

## Testar
- Gere novo convite, entre no celular, volte aos torneios e abra o mesmo link em nova aba do mesmo navegador. Se o navegador suporta Web Locks e armazenamento persistente, a identidade é mantida; não precisa outro convite.
- Atualize/reabra a PWA. Teste novo convite para o mesmo árbitro: o vínculo anterior é substituído e seu token revogado. Revogar o convite anterior não afeta o novo. Teste em navegador diferente: o token já consumido deve ser recusado.
- Se o convite foi consumido em outra identidade, perfil ou navegador, ou a sessão v3.6.2 já foi perdida após sair, gere **uma vez** novo convite. Não reabilite tokens antigos. Use Voltar aos torneios para manter a identidade. Desconectar árbitro encerra a identidade local nesse navegador e requer novo convite.
- Abra o torneio em redes distintas. Observe “Realtime conectado” ou “Consultas automáticas”. Cronometre confirmação e atualização automática no outro dispositivo; compare com 3.6.2. Se houver atraso, informe o estado mostrado e os tempos aproximados.
- Abra seletor de uma mesa, altere outra mesa no outro aparelho: o resultado confirmado da outra mesa deve aparecer sem fechar o seletor ativo. Teste conflito na mesma mesa, perda de rede, retorno, fila e revogação.

## Decisões e limites
A leitura continua autenticada e o resultado só é confirmado após o recibo transacional. Realtime não recebe placares, apenas sinal de revisão. A latência de rede, Edge Function e banco permanece; não se promete instantaneidade. Fallback consulta a cada 2,5s mais o tempo da requisição, enquanto torneio aberto. Realtime ativo verifica periodicamente acesso/revisão.

A identidade anônima após ingresso pode ser armazenada localmente no navegador (tokens, não senha); use somente em dispositivo confiável. Web Locks coordena a renovação; navegadores sem suporte mantêm a identidade por aba. Dados do organizador permanecem por aba. Não compartilhe navegador/perfil com pessoas não autorizadas; use Desconectar árbitro quando terminar em dispositivo compartilhado. A revogação no servidor continua válida independentemente de credenciais locais. Não há recuperação de identidade perdida a partir de um token anteriormente consumido.

A alteração SQL revoga somente o convite anterior associado ao mesmo ator/torneio quando um novo convite válido é usado. Não transfere acesso entre identidades. Testes Node simulam rede e Auth; SQL é testado pelo CI e homologação física continua necessária.
