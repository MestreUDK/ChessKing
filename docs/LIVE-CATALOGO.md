# ChessKing 3.9.2 — Central de torneios e configuração pública

> A v3.9.3 torna a Central a entrada do aplicativo e junta os registros em uma lista. Consulte [gerenciador único](GERENCIADOR-UNICO-v3.9.3.md).

## Vínculo automático nos executáveis

No GitHub, abra Settings → Secrets and variables → Actions → Variables.
Mantenha `SUPABASE_PROJECT_REF` (apenas o identificador de 20 caracteres,
sem HTTPS) e crie `SUPABASE_PUBLISHABLE_KEY` (chave pública publishable ou
anon legada do mesmo projeto). Não use service_role, sb_secret, token pessoal
ou senhas. Esses valores públicos serão incluídos no APK e no instalador.

Os workflows manuais Windows e Android Host executam o validador
`scripts/configure-live.cjs`, gerando o arquivo de configuração **apenas no
checkout temporário do runner**. Sem valores válidos, a compilação oficial que
inclui Live falha de forma explícita. O Android verifica isso antes da longa
compilação do runtime. Os testes normais e o Android sem Host não exigem
configuração. Não alteramos as chaves de assinatura nem os Secrets existentes.

Para a PWA servida diretamente da branch, preencha os mesmos dados públicos
em `modules/live/project-config.js` uma vez. As Variables não alteram os
arquivos do GitHub Pages automaticamente; não mudamos o método de publicação.
Também é possível usar somente esse arquivo, a partir do qual os builds
validam a configuração. Preserve-o em atualizações futuras. Não é necessário
preencher URL/chave no aplicativo depois de instalar a build configurada.
A autenticação ou convite continua necessária.

## Central de torneios

Na barra do gerenciador, abra Central de torneios. As duas modalidades de
armazenamento aparecem no mesmo catálogo com busca, seleção de modalidade e
filtro de arquivados. No Desktop e Android Host, Local/Host lê somente metadados
do SQLite pelo servidor administrativo em loopback. Na PWA, Local lê os
torneios do navegador. A seção Live lista apenas competições autorizadas após
login ou convite; não recebe dados locais. O catálogo local não depende do
Supabase. Ao entrar por convite, a seção local fica oculta.

A abertura de uma competição direciona ao editor responsável por seus dados,
preservando sua identidade e evitando cópias ou sincronização silenciosa.
No Android/Windows a rede local continua um recurso opcional do gerenciador
SQLite. A PWA continua sem capacidade de hospedar LAN diretamente.
O editor individual/coletivo Local/Host e o editor Live ainda são distintos:
a próxima etapa unificará esses controles, não apenas a navegação.

## Atualização e testes

Não há uma nova migração SQL nem mudança no bundle Edge em relação à v3.9.1.
Mantenha o schema 009 aplicado e a função correspondente publicada.
Use a Central sem internet, entre no Live, busque torneios e abra competições
de ambas as origens. Confirme que as novas competições são criadas na modalidade
indicada, que arquivados são filtrados, que a fila e rascunhos impedem saída
indevida e que um convite não expõe o catálogo local.
