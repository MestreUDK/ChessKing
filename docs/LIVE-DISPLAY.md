# v3.7.0 — ChessKing Display online

## Implantação
1. Atualize a raiz do repositório com o pacote de atualização. Aguarde o GitHub Actions (Linux, Windows e PostgreSQL isolado). Não compile Android ou Windows nesta etapa.
2. No projeto Supabase já configurado, execute somente `supabase/migrations/202612270005_live_display.sql`, seguido de `supabase/tests/verify-display.sql` no SQL Editor. Esperado: OK — Live Display, acesso somente leitura e isolamento; schema 5, protocol 1, phase display, collaboration true, display true. Não repita 001–004.
3. Execute manualmente **Publicar ChessKing Live (manual)**. Após a implantação da Edge Function e do site, feche/reabra as abas antigas até a v3.7.0. Não limpe o armazenamento do árbitro ou a fila.
4. Não altere secrets, RLS ou Authentication. Nenhum usuário anônimo adicional é criado pelos espectadores.

## Homologação
- Entre como organizador e abra um torneio. Abra a aba Display: por padrão o compartilhamento está desativado.
- Gere link e QR; copie, revele o QR e escaneie com um celular em outra rede ou janela anônima. Não deve pedir login nem apresentar controles de edição.
- Gere uma rodada ou salve um resultado em outro dispositivo. O Display atualiza a rodada e classificação automaticamente. Teste tela cheia, alternância de 15 s e tema.
- Em torneio por equipes, confira os pontos e pontos de tabuleiro na classificação.
- Gere novo link: o anterior deve se tornar indisponível após a próxima consulta. Revogue o novo link: nenhum espectador deve continuar a receber dados. Faça nova publicação para voltar a compartilhar.
- Teste perda/retorno de internet, mudança de aba e retorno. A tela sinaliza dados antigos; ao voltar consulta novamente. Teste árbitro e resultados concorrentes para confirmar que não houve regressões.

## Privacidade e limites
- Publicar é opcional; a pessoa que possui o link pode acompanhar nomes, mesas, placares e classificação. Não publique dados de menores sem autorização adequada. O link não é uma página indexada nem garante impedir redistribuição/capturas.
- Um link reutilizável por torneio, válido por sete dias. Novo link invalida o anterior; apenas hash no banco. O token não pode ser recuperado depois de sair da aba. A revogação é verificada em cada consulta, inclusive sem mudança de revisão. O que já foi visto não pode ser apagado de aparelhos externos.
- O Display recebe somente uma projeção permitida, sem credenciais, IDs internos de jogadores, backups, auditoria ou permissões. A URL usa fragmento para não enviar o token no caminho HTTP. A chave pública do projeto não autoriza escrita.
- Consultas a cada 5 segundos enquanto visível, 10 segundos após falha, sem inscrição pública no Realtime nem Auth anônimo. O organizador e árbitros mantêm Realtime anterior. Latência de rede soma-se ao intervalo. Muitas telas abertas elevam consumo de requisições; acompanhar uso no projeto antes de eventos grandes.
- Código curto público será avaliado separadamente, com proteção contra tentativas de adivinhação. Não é nesta etapa.
- Testes Node usam simulações; PostgreSQL real será verificado no CI e no projeto do mantenedor. Homologação física de Android e Desktop fica para consolidação Live.
