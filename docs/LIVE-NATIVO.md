# ChessKing 3.9.0 — Live no Desktop e Android Host

Pré-requisito: schema 008 e Edge Function da v3.8.3 já implantados. Esta etapa não altera o banco Supabase, a Edge Function, as permissões ou o protocolo.

## Instalação e uso
1. Aplique o ZIP de atualização, aguarde Testes integrados e PostgreSQL. O Windows e Android não compilam automaticamente.
2. Execute manualmente o build Windows e/ou Android (marcar incluir_host). Instale o Setup Windows ou APK Host release assinado usando a mesma chave anterior. Não desinstale a versão anterior sem backup. A edição Android sem runtime continua cliente Local/Host legado e não recebe o botão Live nesta etapa.
3. Abra o Gerenciador, pressione Live no cabeçalho (ou menu ChessKing > Live no Windows / Rede e ferramentas no Android). Não é necessário ativar a rede LAN. Informe a URL e a chave pública do mesmo projeto Supabase e entre com sua conta. O perfil nativo é separado do navegador; não sincroniza credenciais com a PWA.
4. Teste criação, leitura dos torneios já existentes, cadastro permanente, árbitros, revisão, resultados simultâneos na PWA e app, Realtime e fallback. Para árbitro, use código CK com projeto configurado ou cole o link completo na tela Live. Não é associação automática de links do Android/Windows.
5. Gere link e QR para árbitro e Display: ao compartilhar devem começar por https://mestreudk.github.io/ChessKing/ (endereço documentado no README do projeto). O botão Abrir Display no app nativo usa a página embarcada com o fragmento do link; o link copiado é público. O destinatário abre no navegador ou cola convite no app.
6. Teste download JSON, CSV, TRF, arquivos HTML, impressão/PDF e importação por cópia. Arquivos de até 8 MiB são transferidos ao seletor nativo por ticket temporário no loopback, sem gravar no banco Host. Relatórios compartilham a sessão Live da mesma janela. Volte ao Gerenciador pelo cabeçalho. Se houver seleção ou fila pendente, salve/descarte antes de alternar.
7. Desative internet: Local/Host continuam disponíveis; Live mantém as regras da fila e reconciliação do servidor, sem promover automaticamente cópias locais a autoridade online. Verifique se os torneios locais e LAN permanecem intactos.

## Arquitetura e limites
- Os binários nativos carregam a mesma UI Live em /live/ no servidor loopback administrativo (não pela LAN). Não se abre um site remoto em WebView privilegiada. As páginas Live e relatórios têm CSP específica; Electron limita requisições remotas a HTTPS de endpoints Supabase usados pelo app e WSS Realtime, a partir de uma tela Live. Android WebView restringe requisições HTTPS a esses endpoints em Live, CSP limita WebSockets. TLS permanece obrigatório; nenhum secret de servidor na distribuição.
- O app Android Host não recebe ponte JavaScript nativa para o Live; arquivos passam pela API administrativa existente, com CSRF e ticket. Windows mantém sandbox e sem Node no renderer.
- Configuração pública local; organizador precisa autenticar-se a cada perfil/sessão, sem sincronizar tokens entre instalações. Não há migração automática de torneios nem publicação silenciosa. A cópia JSON cria uma nova autoridade, como antes.
- O editor Local/Host e a UI Live ainda têm diferenças de fluxo/layout, e recursos de agrupamento de eventos, quadro visual, importação TRF e outros pontos de paridade exigem auditoria posterior. O lançamento v4.0.0 não é declarado nesta etapa. O acesso por browser e os clientes anteriores permanecem; suporte ao APK sem runtime e deep links ficam para avaliação.
