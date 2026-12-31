# ChessKing v3.9.8 — quarta fase do editor único

A apresentação de classificação, tabela cruzada, premiações, classificação individual por tabuleiro e quadro visual usa agora `modules/connectivity/manager-reports.js` e o CSS correspondente. As classificações e premiações continuam derivadas dos motores estabelecidos, sem reordenar o resultado ou recalcular desempates dentro de grupos. Host consome a projeção autorizada; Local e Live consomem o torneio confirmado. Espectadores e árbitros não recebem os dados administrativos. Os filtros não alteram a classificação nem a base de dados.

Premiação: mantenha a ordem dos grupos, selecione exclusividade, personalize colunas e filtre por grupo ou vencedores. O CSV da tela respeita o filtro; exportação completa do Live também está em Dados e backups. Dados cadastrais continuam acessíveis pela lista de jogadores; a edição em lote de metadados permanece no Local clássico. O posicionamento da premiação no Host permanece associado à classificação; PWA e Live usam sua aba de premiações.

O quadro visual mantém os limites de 50 rodadas e 1800 confrontos/folgas; PNG continua limitado pelo tamanho da imagem. O Live usa a ponte de exportação e impressão já existente. Os documentos, certificados, estatísticas, TRF e backups permanecem com suas implementações anteriores.

## Homologação
1. Faça backup antes de instalar. Atualize todos os arquivos do pacote. Não é necessário executar SQL ou republicar a Edge Function.
2. Rode os testes integrados, depois gere manualmente o APK. Compile Windows apenas se desejar testar esta versão no computador.
3. Em torneio individual, gere rodadas, lance resultados, busque jogador com acento, abra perfil, tabela cruzada, quadro visual e salve CSV/SVG/PNG.
4. Habilite Premiações no modo Avançado. Configure grupos, ordem, exclusividade e colunas; compare a prévia, filtro de premiados, CSV e impressão.
5. Em torneio por equipes, confira classificação coletiva e individual, selecione tabuleiros e exporte CSV.
6. Confira que resultados e filtro Somente pendentes continuam funcionando. Teste as mesmas operações no Local, Host e Live.
7. Verifique acesso restrito como árbitro e espectador (sem configuração de premiação privada).

Validação automatizada: 316 testes, incluindo cinco testes da fase de relatórios. O navegador Chromium da execução não estava disponível (binário ausente); homologação visual e das exportações nativas em Android/Windows permanece pendente.

Próxima etapa: auditoria transversal de funcionalidades e navegação, incluindo documentos, eventos, cadastro, impressão/exportações, interface dos convidados, paridade residual e validação física. A v4.0.0 depende da homologação.
