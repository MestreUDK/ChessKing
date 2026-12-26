# ChessKing Desktop — Windows x64 (v3.4.4)

A edição Windows aprovada é a v3.4.4. O código compartilhado indica 3.5.10 e avança na paridade com a PWA. O Windows v3.4.4 continua sendo a distribuição estável; para testar a atualização, compile manualmente o Windows x64 e use o instalador v3.5.10 com backup prévio. Não é necessário publicar uma Release a cada incremento. Consulte PARIDADE-UNIFICACAO.md.

## Escolher a edição

- **Instalada (recomendada)**: baixe o artifact ChessKing-v3.4.4-Setup-x64, extraia o instalador EXE e execute. Escolha se deseja atalho na área de trabalho. O menu Iniciar recebe ChessKing. Não é necessário administrador; a instalação é por usuário. O instalador também atualiza a mesma edição.
- **Portátil**: baixe o artifact ChessKing-v3.4.4-Windows-x64, extraia todos os arquivos e inicie ChessKing.exe, como na v3.4.0. Inclui o antigo ChessKing-Host.exe.

O aplicativo e instalador têm ícone e metadados próprios. Ainda não são assinados digitalmente; o Windows pode exibir aviso de editor desconhecido. Confira a origem e o checksum antes de executar.

## Dados da edição instalada

O programa ocupa %LOCALAPPDATA%/Programs/ChessKing. O armazenamento persistente é **%LOCALAPPDATA%/ChessKing/data**, incluindo chessking-host.db e desktop-profile. Reinstalar, atualizar ou desinstalar não remove esse armazenamento. Não execute duas edições ao mesmo tempo. Elas mantêm dados separados e não sincronizam automaticamente.

### Migrar da edição portátil

Se já usa a v3.4.0 portátil, faça a migração apenas uma vez:

1. Encerre todas as janelas do ChessKing, inclusive o lançador Host, e faça backup da pasta data da edição portátil.
2. Instale a v3.4.4 sem abrir o programa ao terminar. Se já abriu, feche-o completamente.
3. Abra %LOCALAPPDATA%/ChessKing pelo Explorador de Arquivos. Se a pasta data já contém torneios ou perfil que você deseja manter, não sobrescreva; use exportação/importação JSON para combinar competições. Se for uma instalação vazia, renomeie a pasta data existente para data-antes-da-migracao (se houver) e copie a pasta data inteira da edição portátil.
4. Abra o ChessKing instalado e confira o modo Local e o Host. Preserve a cópia original até validar. Para atualizar a edição instalada depois disso, basta executar o novo instalador com o ChessKing fechado; não repita a migração.

## Iniciar (edição portátil)

1. Na aba Actions do GitHub, abra **Compilar ChessKing para Windows**, aguarde sucesso e baixe o artifact ChessKing-v3.4.4-Windows-x64.
2. Extraia todo o arquivo para uma pasta em que possa gravar (por exemplo, Documentos/ChessKing). Não execute de dentro do ZIP nem mova apenas o EXE.
3. Feche quaisquer instâncias antigas do Host e abra **ChessKing.exe**. O servidor interno inicia na porta 8080 (somente neste computador); a janela própria abre o Gerenciador SQLite. Não é necessário navegador, Node ou internet.
4. No menu ChessKing: Ctrl+1 abre o Gerenciador; Ctrl+2 abre o Local clássico. No Gerenciador, selecione **Ativar rede local…** para aceitar convites e espectadores na rede privada. A confirmação reinicia o servidor, fecha janelas auxiliares e reabre o Gerenciador com o torneio/aba anterior; salve alterações e resolva a fila antes. A rede começa desligada sempre que abrir o aplicativo.
5. Feche a janela principal para encerrar o servidor. Se o aplicativo informar que o servidor não encerrou normalmente, preserve e confira os dados antes de continuar.

O pacote também inclui ChessKing-Host.exe, alternativa antiga que abre o navegador externo. Não execute ambos simultaneamente. Não mude a porta administrativa do Desktop: 8080 é fixa para que o armazenamento do Local permaneça no mesmo endereço. A porta 8081 é usada na LAN; se estiver ocupada, o Desktop volta a iniciar somente neste computador, quando possível.

## Dados, atualizações e migração da edição portátil

- **Host**: SQLite em data/chessking-host.db, conservando o formato da v3.3.2. Copie toda a pasta data do pacote anterior com o Host e o Desktop desligados; não sobrescreva uma base nova que já contém dados.
- **Local**: o perfil Chromium próprio fica em data/desktop-profile. O Local no navegador anterior, no GitHub Pages ou instalado como PWA não é lido automaticamente. Exporte o backup JSON no navegador anterior e importe no Gerenciador (Dados e relatórios → Importar competições). Para o Local clássico do mesmo perfil Desktop, escolha a origem Local clássico deste navegador, sem arquivo intermediário. Os dados antigos são preservados e não sincronizados; continue a edição no Gerenciador após validar a importação.
- **Atualização**: feche todos os processos e faça cópia integral da pasta data. Extraia a versão nova em outra pasta e copie a pasta de dados para ela, preservando inclusive desktop-profile. Verifique seus torneios antes de descartar o pacote anterior. Para transporte de competições individuais, use os backups JSON.
- Não envie data, perfil, banco ou credenciais para GitHub. O aplicativo não exige conta nem utiliza Supabase nesta etapa.

## Janelas, impressão, exportações

Documentos, estatísticas e Display Local abrem em janelas auxiliares do próprio aplicativo. Use os formulários e botões existentes. No menu Documento, Imprimir usa a caixa de impressão do sistema e Salvar página em PDF usa a página da janela ativa; para documentos, prepare o modelo na Central antes. Downloads mantêm a caixa de diálogo de gravação. Convites LAN são destinados ao navegador do aparelho convidado; não são abertos no painel administrativo.

## Segurança e limites

O Desktop carrega apenas a origem administrativa local. Não concede Node ao renderer, não usa preload privilegiado e bloqueia navegação externa e permissões não necessárias. O servidor LAN usa HTTP, portanto ative somente em rede privada confiável; não encaminhe portas para internet. O Windows pode solicitar autorização de firewall; não permita acesso em redes públicas. O pacote portátil é maior por incluir Chromium e Node. O instalador inclui o mesmo runtime; ambos não são assinados. A compatibilidade da interface com Windows real é validada pelo workflow e pelos testes do mantenedor; Android e Live permanecem no roadmap.

## Teste de aceitação

- Abrir ChessKing.exe e alternar entre Local e Host; verificar que nenhuma janela do navegador padrão é necessária.
- Importar um backup Local da versão anterior e cadastrar um torneio; fechar e reabrir para verificar a persistência.
- Abrir uma sessão existente do Host após migração da pasta data; gerar rodada e lançar resultados.
- Ativar rede; convidar um árbitro e abrir Display em outro dispositivo; desativar rede e confirmar que convidados perdem acesso.
- Abrir documentos/estatísticas, salvar PDF, exportar CSV/JSON e conferir os arquivos.
- Fechar a janela principal e confirmar que as portas 8080 e 8081 não permanecem ocupadas. Reabrir e verificar que a rede começa desativada.
- Conferir o artifact e o número 3.4.4 no rodapé.


## Distribuição e Releases

O workflow Compilar ChessKing para Windows publica os dois artifacts após os respectivos testes. A opção preparar_release (desmarcada por padrão) em Run workflow cria **um rascunho**, apenas depois de ambos os pacotes passarem nos testes. Confira o rascunho em Releases e publique manualmente. A Release reúne instalador EXE, ZIP portátil e SHA256SUMS.txt. A tag é derivada da versão em package.json (nesta versão, v3.4.4), vinculada ao commit compilado; uma Release existente não é substituída. Para publicar uma revisão de uma versão já lançada, incremente a versão antes de iniciar um novo workflow.

Teste adicional: instale, feche, reinstale a mesma versão e confirme a persistência de torneios. Desinstale pelo Windows, confirme que a pasta de dados continua no lugar, reinstale e confira os torneios. Antes de qualquer teste, faça backup. O CI usa dados descartáveis e verifica reinstalação/desinstalação sem remover o banco de teste. Uma atualização real entre versões dependerá da próxima distribuição.
