# ChessKing v3.6.2 — sincronização Live

Pré-requisito: v3.6.1 aprovada, migrações 001/002 já executadas, Auth e Edge Function configurados. Não recrie usuários, secrets ou variáveis. **Não execute novamente 001/002.** Use somente torneios fictícios.

## Atualização em ordem
1. Extraia o pacote de atualização na raiz do repositório, preservando .github e arquivos existentes. Faça commit na main. Aguarde Testes do ChessKing (Linux, Windows e PostgreSQL isolado). Se falhar, não prossiga.
2. No mesmo Supabase, SQL Editor → New query, execute integralmente `supabase/migrations/202612270003_live_sync.sql` uma única vez. A transação cria uma tabela pública de sinal (somente ID/revisão), restringe SELECT por RLS, registra a publicação supabase_realtime, inclui os torneios existentes e cria RPC privada para concorrência. Não exponha chessking_live na Data API. Não habilite outras tabelas no Realtime.
3. Em nova consulta, execute integralmente `supabase/tests/verify-sync.sql`. Esperado: OK — Live sincronização, Realtime e isolamento; schema 3, protocol 1, phase sync, collaboration true. Os arquivos tests/live são exclusivos do CI descartável.
4. GitHub Actions → Publicar ChessKing Live (manual) → Run workflow na main. O comando mantém --remote e --yes da correção aprovada. Confira sucesso. Não é necessário gerar APK/Setup.
5. Aguarde GitHub Pages, feche todas as abas antigas do ChessKing e reabra com internet até ver v3.6.2. Não limpe os dados do navegador. A configuração e torneios anteriores continuam válidos.
6. Entre no Live e abra um torneio. Observe Realtime conectado; se a conexão de eventos falhar, verá consultas de recuperação, que continuam a sincronizar aproximadamente a cada quatro segundos (mais o tempo da rede).

## Homologação
- Abra o mesmo torneio no notebook e no celular em redes diferentes, com convite de árbitro. Use ao menos quatro jogadores.
- Salve uma mesa no notebook; confira atualização automática no telefone. Abra o seletor de resultado do telefone, altere uma mesa diferente no notebook e confira que a seleção não é perdida; salve no telefone.
- Salve mesas distintas quase simultaneamente. Ambas devem ser confirmadas. Salve a mesma mesa em dois dispositivos; a segunda alteração deve exigir conferência. Mudança estrutural (gerar/conferir/reabrir) também bloqueia uma intenção antiga.
- Desligue a internet, selecione e salve resultado pendente. Deve permanecer na fila local, sem fingir confirmação. Recarregue na mesma aba após restabelecer conexão, reabra o torneio, confirme que a fila é recuperada e que o resultado não duplica. Se não houver cache local da página, aguarde a rede para recarregar. Conflitos exigem descarte explícito e nova conferência; reenviar a mesma operação não muda a sua base.
- Revogue o árbitro, espere a consulta de recuperação (até cerca de 15 segundos mais rede): o torneio deve desaparecer da área ativa, e nenhuma operação privada poderá ser executada. Verifique o funcionamento com novo convite.
- Verifique que Local e Host não dependem do Supabase.

## Decisões e limites
A revisão global permanece como CAS; a unidade de conflito para resultados é a mesa/tabuleiro e rodada. O histórico de recibos permite rebase somente se as operações intervenientes forem resultados de outras partidas, até 500 revisões. Alterações estruturais exigem revisão manual. A API conserva o motor compartilhado e valida identidade/membro em cada chamada. O Realtime não transporta placares, dados pessoais, credenciais ou snapshots. Polling autenticado serve como recuperação; não há promessa de entrega instantânea.

A fila conserva uma tentativa ativa por torneio por vez, recuperável na mesma identidade; a sessão técnica anônima pode ser perdida ao fechar a aba. Não apague dados do navegador se houver operações pendentes. O recibo evita duplicação, inclusive após perda da resposta. A fila não é um backup e não é uma edição offline integral. A auditoria de comandos permanece no servidor; tela de consulta/exportação completa será tratada adiante. A v3.6.1 continua compatível com as rotas antigas, mas recomende fechar abas antigas.

A interface Live ainda não tem a paridade completa do Host, permissões refinadas, espectadores, QR/código curto, exportação ou integração Desktop/Android. CAPTCHA, quotas, retenção e homologação real continuam obrigatórios antes de exposição pública.

Referências: https://supabase.com/docs/guides/realtime/protocol e https://supabase.com/docs/guides/realtime/postgres-changes
