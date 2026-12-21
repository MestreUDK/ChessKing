# ChessKing Desktop — Windows x64 (v3.4.0)

## Iniciar

1. Na aba Actions do GitHub, abra **Compilar ChessKing para Windows**, aguarde sucesso e baixe o artifact ChessKing-v3.4.0-Windows-x64.
2. Extraia todo o arquivo para uma pasta em que possa gravar (por exemplo, Documentos/ChessKing). Não execute de dentro do ZIP nem mova apenas o EXE.
3. Feche quaisquer instâncias antigas do Host e abra **ChessKing.exe**. O servidor interno inicia na porta 8080 (somente neste computador); a janela própria abre o modo Local. Não é necessário navegador, Node ou internet.
4. No menu ChessKing: Ctrl+1 abre Local; Ctrl+2 abre Host. Em Host, selecione **Ativar rede local…** para aceitar convites e espectadores na rede privada. A confirmação reinicia o servidor, fecha janelas auxiliares e abre o painel Host; salve alterações antes. A rede começa desligada sempre que abrir o aplicativo.
5. Feche a janela principal para encerrar o servidor. Se o aplicativo informar que o servidor não encerrou normalmente, preserve e confira os dados antes de continuar.

O pacote também inclui ChessKing-Host.exe, alternativa antiga que abre o navegador externo. Não execute ambos simultaneamente. Não mude a porta administrativa do Desktop: 8080 é fixa para que o armazenamento do Local permaneça no mesmo endereço. A porta 8081 é usada na LAN; se estiver ocupada, o Desktop volta a iniciar somente neste computador, quando possível.

## Dados, atualizações e migração

- **Host**: SQLite em data/chessking-host.db, conservando o formato da v3.3.2. Copie toda a pasta data do pacote anterior com o Host e o Desktop desligados; não sobrescreva uma base nova que já contém dados.
- **Local**: o perfil Chromium próprio fica em data/desktop-profile. O Local no navegador anterior, no GitHub Pages ou instalado como PWA não é lido automaticamente. Exporte o backup JSON no navegador anterior e importe pela Central de Dados do modo Local no Desktop. Local e Host são autoridades independentes; não sincronizam automaticamente.
- **Atualização**: feche todos os processos e faça cópia integral da pasta data. Extraia a versão nova em outra pasta e copie a pasta de dados para ela, preservando inclusive desktop-profile. Verifique seus torneios antes de descartar o pacote anterior. Para transporte de competições individuais, use os backups JSON.
- Não envie data, perfil, banco ou credenciais para GitHub. O aplicativo não exige conta nem utiliza Supabase nesta etapa.

## Janelas, impressão, exportações

Documentos, estatísticas e Display Local abrem em janelas auxiliares do próprio aplicativo. Use os formulários e botões existentes. No menu Documento, Imprimir usa a caixa de impressão do sistema e Salvar página em PDF usa a página da janela ativa; para documentos, prepare o modelo na Central antes. Downloads mantêm a caixa de diálogo de gravação. Convites LAN são destinados ao navegador do aparelho convidado; não são abertos no painel administrativo.

## Segurança e limites

O Desktop carrega apenas a origem administrativa local. Não concede Node ao renderer, não usa preload privilegiado e bloqueia navegação externa e permissões não necessárias. O servidor LAN usa HTTP, portanto ative somente em rede privada confiável; não encaminhe portas para internet. O Windows pode solicitar autorização de firewall; não permita acesso em redes públicas. O pacote portátil é maior por incluir Chromium e Node, não assinado e não é um instalador. A compatibilidade da interface com Windows real é validada pelo workflow e pelos testes do mantenedor; Android e Live permanecem no roadmap.

## Teste de aceitação

- Abrir ChessKing.exe e alternar entre Local e Host; verificar que nenhuma janela do navegador padrão é necessária.
- Importar um backup Local da versão anterior e cadastrar um torneio; fechar e reabrir para verificar a persistência.
- Abrir uma sessão existente do Host após migração da pasta data; gerar rodada e lançar resultados.
- Ativar rede; convidar um árbitro e abrir Display em outro dispositivo; desativar rede e confirmar que convidados perdem acesso.
- Abrir documentos/estatísticas, salvar PDF, exportar CSV/JSON e conferir os arquivos.
- Fechar a janela principal e confirmar que as portas 8080 e 8081 não permanecem ocupadas. Reabrir e verificar que a rede começa desativada.
- Conferir o artifact e o número 3.4.0 no rodapé.
