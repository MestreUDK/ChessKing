# ChessKing Live v3.6.1 — implantação experimental (histórico)

Para v3.6.2, siga [LIVE-SYNC.md](LIVE-SYNC.md) após concluir esta implantação.

A migração 001 da v3.6.0 já foi verificada pelo mantenedor. Não execute novamente. A versão 3.6.1 adiciona as primeiras operações remotas na PWA HTTPS. Não é uma abertura pública de produção: a sincronização automática, limites/retenção, CAPTCHA, QR/código curto, Display e integração nativa ainda precisam ser homologados. Local e Host não dependem do Supabase.

## 1. Atualizar GitHub e banco
1. Extraia o ZIP de atualização na raiz do repositório, preservando os demais arquivos. Aguarde os testes integrados e o job Fundação Live — PostgreSQL isolado.
2. No Supabase, no MESMO projeto em que aplicou 001, abra SQL Editor → New query. Execute o arquivo inteiro `supabase/migrations/202612260002_live_experimental.sql` (somente uma vez).
3. Em nova consulta execute `supabase/tests/verify-experimental.sql`. Esperado: OK — Live experimental, convites e isolamento; schema 2, protocol 1, phase experimental, collaboration true. Esse marcador indica schema instalado, não que a Edge Function esteja publicada.
4. Não execute os arquivos de `tests/live/` no projeto real. São testes de PostgreSQL isolado, com usuários fictícios.

## 2. Publicar a Edge Function (via GitHub Actions)
A função está em `supabase/functions/chessking-live/`. O bundle engine.mjs é produzido a partir dos mesmos módulos locais, sem dependências externas no código. O workflow é manual, não compila aplicativo, não altera o banco e não cria release.

1. No Supabase, acesse sua conta → Access Tokens (https://supabase.com/dashboard/account/tokens) e crie um token de acesso pessoal para implantação. Não é a chave do banco ou da API. Trate como segredo com acesso à conta, não envie por chat.
2. No repositório GitHub: Settings → Secrets and variables → Actions → Secrets → New repository secret. Nome: `SUPABASE_ACCESS_TOKEN`. Valor: token de acesso pessoal. Não coloque no código.
3. Na aba Variables, New repository variable. Nome: `SUPABASE_PROJECT_REF`. Valor: referência do projeto (a parte antes de .supabase.co na Project URL; normalmente 20 letras/números). Não é a URL completa.
4. Actions → Publicar ChessKing Live (manual) → Run workflow → main. Aguarde sucesso. O deploy publica somente a função chessking-live. Se o projeto tiver sido configurado com chaves legadas desativadas, a função necessita das variáveis automáticas SUPABASE_ANON_KEY e SUPABASE_SERVICE_ROLE_KEY habilitadas no ambiente da Edge Function; não copie estas chaves para GitHub/PWA.
5. No Supabase, veja Edge Functions → chessking-live. A verificação JWT legada do gateway fica desativada para suportar chaves atuais; a função valida toda ação privada via Auth /user antes de executar RPC. O diagnóstico health é público e só retorna a versão.
6. Alternativa para quem tem CLI: `supabase login`, `supabase functions deploy chessking-live --remote=SEU_REF --no-verify-jwt --yes`. Execute da raiz, sem colar tokens no código. O token de implantação pode ser revogado após a homologação, se não for mais necessário.

## 3. Authentication
- Habilite Email/Password. Authentication → Users → Add user → Create new user, crie um organizador de TESTE com e-mail e senha próprios e confirme-o conforme as opções do painel. A PWA não cadastra organizadores.
- Habilite Anonymous Sign-Ins somente para testes controlados, conforme as configurações Auth e os limites do seu projeto. Isso cria identidades técnicas sem e-mail. Mantenha os limites de Auth conservadores; não divulgue a instância publicamente até implementarmos CAPTCHA e controle de abusos. Antes de habilitar autenticação anônima pública, a própria documentação Supabase recomenda CAPTCHA/Turnstile.
- Não exponha o schema chessking_live na Data API. Não altere RLS, grants ou chaves privadas. Não utilize service_role no cliente, repositório ou chat.

## 4. Testar na PWA
1. Aguarde atualização do GitHub Pages. Abra a PWA HTTPS, clique Live (cabeçalho). Também é possível abrir diretamente `live.html`.
2. Informe Project URL no formato https://SEU_REF.supabase.co e a chave pública Publishable (ou anon legada). O app recusa secret/service_role. Estes parâmetros públicos ficam no navegador; os tokens de autenticação ficam somente no sessionStorage da aba, nunca a senha.
3. Conecte, entre com o organizador de teste. Crie torneio individual, adicione dois ou quatro jogadores, gere rodada e lance um resultado. Verifique classificação. Pode também criar equipes com integrantes separados por vírgula.
4. Em Árbitros, crie convite com nome. O link fica oculto por padrão e só pode ser recuperado na criação. Copie/abra em outro aparelho ou janela privada. O link usa fragmento, contém referência e chave pública, além do token de 192 bits. Confira projeto antes de fazer login. Não publique o link: qualquer pessoa que o possuir poderá consumi-lo antes do destinatário.
5. No outro aparelho, entre como árbitro pelo token preenchido, sem cadastro; lance resultado de uma mesa pendente. No organizador, clique Atualizar. Confirme os dados; no modo experimental não há Realtime ainda.
6. Tente usar o mesmo convite em um terceiro navegador (deve falhar), editar uma mesa já preenchida como árbitro (não permitido), revogar convite e atualizar no navegador do árbitro (acesso recusado). O organizador continua com controle.
7. Teste conflito: dois dispositivos com a mesma revisão tentam salvar mesmo em mesas diferentes. Apenas uma operação é confirmada; a outra precisa atualizar e conferir. O botão de reenvio utiliza exatamente o mesmo identificador para verificar o recibo, sem duplicação. Para novo comando, descarte a tentativa local e atualize. Não troque de página com operação sem confirmação.
8. O convite expira em 24h antes do primeiro uso; vínculo aceito permanece até revogação. Ao sair ou fechar aba, a identidade técnica pode ser perdida; nesse caso o organizador revoga o convite anterior e cria outro. Não use dados reais nesta fase.

## Limites explícitos
A primeira interface Live cobre o fluxo essencial e utiliza o motor de regras comum, mas não tem toda a paridade de controles do Local/Host. Não há edição pública, espectadores, código curto, QR, Realtime, revisão por mesa, fila durável, transferências de torneios Local/Host nem publicação nativa nesta etapa. O backup completo é acessível apenas à conta organizadora pelo backend; tela de exportação e recuperação serão implementadas no roadmap. Os testes Node simulam a API, e o CI valida SQL em PostgreSQL isolado; autenticação, Edge Function e PWA real dependem da implantação do mantenedor.

Referências oficiais: https://supabase.com/docs/guides/functions/deploy · https://supabase.com/docs/guides/functions/auth · https://supabase.com/docs/guides/auth/auth-anonymous
