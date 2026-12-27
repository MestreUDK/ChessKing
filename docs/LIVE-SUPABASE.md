# ChessKing v3.6.0 — Fundação Live

## Objetivo desta versão
Implantar e verificar a estrutura inicial, sem habilitar colaboração remota na interface. A PWA, o Desktop e o Android continuam com seus modos Local/Host e não dependem do Supabase. A migração não importa nem transfere nenhum torneio automaticamente.

### Arquitetura e decisões
- Um projeto Supabase dedicado ao ChessKing; ambiente inicial de desenvolvimento.
- PostgreSQL, schema privado `chessking_live`, sem expor o schema na Data API. RLS ativa e nenhum acesso direto para os papéis de cliente. A API usa somente funções RPC específicas no schema public.
- Organizador: conta permanente de Supabase Auth (email/senha como solução inicial proposta). Local e Host não precisam de conta. Árbitros poderão usar identidade técnica anônima com convite; não habilitar essa opção nesta fase. A estrutura atual bloqueia usuários anônimos como organizadores. Espectador e convite ainda não existem na nuvem.
- O cliente não envia estado de competição para persistir. O futuro backend autentica o usuário, aplica o motor compartilhado, valida o resultado e só então usa RPC de serviço. A identidade vem de autenticação verificada, nunca do corpo do pedido.
- Revisão global estrita; cada comando gera recibo e trilha de auditoria. Operações simultâneas com revisão antiga são rejeitadas. Revisão fina por mesa, fila, SSE/Realtime, gestão de membros, quotas, rate limiting e retenção serão implementados antes da disponibilização pública.
- Limite inicial por snapshot: 2 MiB (representação JSONB em texto); comandos de até 64 KiB; pedido de criação de até 32 KiB. Esses limites são de proteção inicial, não uma garantia de capacidade do plano Free.
- Não há chave, URL real, Edge Function publicada nem chamada automática ao Supabase. O módulo de servidor é a base testável para a próxima etapa, não um serviço acessível pela internet.

## 1. Preparar o projeto
1. Abra https://supabase.com/dashboard e selecione o projeto reservado para o ChessKing. Prefira um projeto de desenvolvimento vazio. Se já houver tabelas com nomes ChessKing, não apague nem substitua nada: confira primeiro as migrações aplicadas.
2. Deixe a Data API e o schema public disponíveis para as RPC. **Não adicione chessking_live aos schemas expostos.**
3. Em Authentication → Providers (ou Sign In / Providers), mantenha Email habilitado; contas de teste do organizador podem ser criadas posteriormente. Deixe Anonymous Sign-Ins desabilitado nesta etapa, assim como qualquer acesso público a torneios. Não altere configurações de outras aplicações.
4. Não é necessário habilitar Realtime, criar buckets, contas de árbitro, agendar pings nem configurar Edge Functions agora.

## 2. Aplicar a migração (uma única vez)
1. Abra SQL Editor → New query.
2. Abra o arquivo `supabase/migrations/202612260001_live_foundation.sql` no repositório e copie todo o conteúdo.
3. Cole no SQL Editor do projeto dedicado e pressione Run. A migração usa BEGIN/COMMIT. Se houver erro, envie a mensagem de erro (sem credenciais). Não use a opção de apagar tabelas nem execute novamente uma migração já aplicada.
4. Abra outra consulta e execute o conteúdo de `supabase/tests/verify-foundation.sql` (somente leitura). O resultado esperado é **OK — fundação ChessKing Live, RLS e privilégios**, com protocolo 1, schema 1, phase foundation e collaboration false.

Não execute `tests/live/bootstrap.sql` ou `tests/live/transactions.sql` no Supabase real. São exclusivos do PostgreSQL descartável do CI. Eles criam papéis e usuários fictícios de teste.

## 3. Testar a API pública (opcional, não precisa login)
1. Na área de API Keys/Connect, localize Project URL (formato `https://<project-ref>.supabase.co`) e a chave **Publishable** (ou anon legada). Nunca compartilhe Secret, service_role, senha do banco ou token de acesso.
2. Em um terminal PowerShell, na raiz do repositório (Node 22+):
   ```powershell
   $env:CK_LIVE_URL = "https://SEU-PROJETO.supabase.co"
   $env:CK_LIVE_PUBLISHABLE_KEY = "SUA_CHAVE_PUBLICA"
   npm run check:live
   Remove-Item Env:CK_LIVE_URL, Env:CK_LIVE_PUBLISHABLE_KEY
   ```
   A sonda consulta somente `ck_live_status` via HTTPS e rejeita chaves privilegiadas. Resultado esperado: OK — ChessKing Live: fundação v1 acessível (colaboração ainda desativada).
3. Se o terminal não estiver disponível, o teste SQL da etapa anterior é suficiente para esta primeira homologação; o teste da Data API pode ser feito na etapa seguinte.

## 4. Validar código e CI
- Atualize o GitHub com o ZIP de atualização. Aguarde os testes normais e o novo job **Fundação Live — PostgreSQL isolado**. O job roda uma instância PostgreSQL 16 temporária com papéis Auth simulados, verifica RLS, privilégios, isolamento entre organizadores, conta anônima, conflitos de revisão e recibos. Não usa o Supabase real, secrets, assinatura ou builds.
- Os testes Node exercitam a orquestração com transporte simulado, regras do motor, revisões e sonda. O teste real de Auth/Data API depende do projeto Supabase e não se confunde com o PostgreSQL mockado do CI.
- Não precisa gerar APK ou Setup nesta versão, pois os modos existentes não foram alterados além da versão e do rótulo de auditoria compartilhado (Host permanece com o rótulo Host).

## 5. Próxima etapa
Após confirmar os testes e a migração: v3.6.1, backend autenticado e interface Live experimental, com criação de sessões, autenticação do organizador, convites e acesso de árbitros. Antes de qualquer exposição pública, testar autorização de ponta a ponta, impedir abusos e definir retenção/quotas. Não adicione service_role ao GitHub Pages, APK, Desktop, chat ou repositório.

Referências oficiais:
- https://supabase.com/docs/guides/database/postgres/row-level-security
- https://supabase.com/docs/guides/database/functions
- https://supabase.com/docs/guides/auth/auth-anonymous
