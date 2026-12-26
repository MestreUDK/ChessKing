# ChessKing — Paridade funcional e identidade visual (pré-Live)

Base auditada: código entregue pelo mantenedor em ChessKing v3.5.3. A hospedagem móvel, SQLite e a alternância Local/LAN foram aprovadas em aparelho pelo mantenedor. A aprovação não implica paridade das interfaces. A PWA é a referência funcional e visual; as funções adicionais do Host não podem ser perdidas.

## Progresso da v3.5.9

O mantenedor testou a v3.5.8 e confirmou funcionamento. As capturas de PWA, Windows e Android evidenciaram os atalhos redundantes, métricas diferentes e a barra nativa Android destoante. A revisão v3.5.9 concentra as ferramentas em Ajustes, aproxima as abas, métricas e cartões da referência PWA e introduz a exclusão justificada anteriormente ausente. O procedimento é protegido por confirmação, revisão, vínculos, acessos e fila; o arquivo reversível continua oferecido. Não há alteração de autoridade dos provedores, nem implementação Live. Aceite visual/físico da revisão ainda pendente.

## Progresso da v3.5.8 — candidata a homologação

O mantenedor autorizou seguir e reservou os testes físicos para depois. A coluna SQLite `archived_at` é aditiva; o arquivo é reversível e exclusivo de sessões encerradas. As operações incrementam revisão, são auditadas e não restauram acessos. Torneios arquivados permanecem nas agregações, histórico, rating, eventos e backups de competição/catálogo. O marcador é interno ao Host, não faz parte do formato JSON portátil. Na importação, cópias novas recebem sessão própria; o JSON não restaura credenciais, trilha operacional nem estado de arquivo. Excluir permanentemente ou substituir o banco não foi implementado; a PWA conserva seu fluxo de exclusão local, uma diferença deliberada a validar pelo mantenedor.

O histórico do Host agora pode ser exportado conforme os filtros de ação e texto, com limite explícito de 10 mil registros/8 MiB, somente via administração local. Diagnóstico e ocorrências ganharam CSV pelo organizador. Ações de encerramento/arquivo não descartam seleção pendente nem ignoram a fila do dispositivo.

A matriz histórica continua útil como referência; o [roteiro v3.5.8](HOMOLOGACAO-v3.5.8.md) consolida as verificações atuais. Não há aceite visual/físico nem declaração de equivalência integral. O Live continua condicionado à homologação.

## Progresso da v3.5.7

O mantenedor autorizou seguir após a v3.5.6. Foram acrescentados histórico coletivo (incluindo folga, tabuleiros e PC/PT), classificação coletiva detalhada, filtro do cadastro permanente, CSVs do cadastro e premiação com colunas de desempate, mapa e premiação de eventos e backup JSON por evento. Documentos, telão e estatísticas continuam usando os modelos da PWA; exportações geradas pelo navegador agora passam por um canal HTTP administrativo temporário com validação de nome, extensão, MIME e tamanho (8 MiB), limite de quatro arquivos/16 MiB, expiração de 60 segundos e até três leituras para o handoff. O Android consome o ticket ao solicitar o download nativo. Nenhum arquivo temporário é persistido no SQLite; HTML/SVG são anexos com CSP sandbox. Origem, CSRF, cookie privado e isolamento LAN permanecem exigidos. O código de impressão Android utiliza a navegação local interceptada somente no WebView administrativo, sem ponte JavaScript de dados.

A exclusão definitiva dos torneios não foi introduzida. Encerrar sessão continua distinto de excluir dados. A restauração integral da pasta do Host no desktop permanece administrativa; a importação mesclada não sobrescreve o acervo. Na v3.5.8, comparar toda a matriz e decidir política de arquivamento, restaurar/cancelar arquivos e impressões reais, validar em aparelho e Windows. Sem homologação, não promover a paridade como completa. O Live permanece fora deste incremento.

## Progresso da v3.5.6

O mantenedor aprovou a v3.5.5 no Android e decidiu concentrar a homologação Windows no final da paridade. Nesta etapa, o gerenciador passou a oferecer seleção de rodadas individuais anteriores sem desmontar o editor atual, consulta da tabela cruzada com modelo comum, quadro visual com intervalos, pesquisa na classificação, diagnóstico administrativo com filtros e melhorias nos grupos de premiação (ordem, filtros e indicação de resultado final/prévia). O servidor continua sendo autoridade de resultados, revisões, permissões e SQLite. O diagnóstico não é exposto aos espectadores/árbitros.

Pendências explícitas: navegação histórica coletiva, exportação visual PNG/SVG e impressão no gerenciador instalado, equivalência detalhada de colunas de premiação e demais módulos/exportações/backup na v3.5.7; validação visual e física em Android e Windows. O teste de navegador local não foi executado por ausência do binário Chromium. Não considerar a paridade concluída.

## Progresso da v3.5.5

A v3.5.4 foi testada e aprovada pelo mantenedor. A v3.5.5 acrescenta a base visual: paleta CSS única (assets/css/theme.css), seletor de torneio, métricas, três abas principais e linha de utilidades, mantendo avisos e fila. A preferência de modos reutiliza ChessInterface, com personalização de módulos já suportados. Perfil do participante usa ChessTournament.playerProfile, compartilhado com a PWA, e perfil permanente consulta as mesmas estatísticas de ChessRegistry. A edição após início mantém Elo original, ID, vínculo e partidas; a folga individual usa o comando transacional de disponibilidade. Os testes Node/HTTP foram executados; renderização no navegador local não foi possível por ausência do executável Chromium. O aceite visual/físico permanece obrigatório. A tabela abaixo é o inventário histórico da base v3.5.3, não o status atual de todas as funcionalidades.

## Diagnóstico de arquitetura

- PWA: `index.html`, `assets/css/style.css`, `core/app.js`, `core/interface.js` e módulos de UI em `modules/`. A UI muta o objeto local e grava snapshot pelo adaptador (`modules/connectivity/local.js`); não é seguro apontar esse editor diretamente para SQLite ou Supabase.
- Desktop e Android Host: ambos servem `server/host/frontend/index.html`, `style.css`, `app.js`, `tournaments.js`, `advanced.js`, `common.js`. Relatórios aproveitam páginas e módulos do Core. Comandos são validados no servidor (`server/host/core.js`), persistidos com revisões e recibos (`database.js`), com fila e SSE. SQLite é autoridade nos dois instalados.
- `modules/connectivity/providers.js` é a camada inicial comum, mas o provedor Local aceita saveLocal de snapshot; o remoto aceita comandos específicos. A consolidação exige ampliar o contrato e adaptar a interface por partes, não simplesmente copiar a PWA ou o CSS. A UI deve consultar capacidades do provedor, não distinguir Windows de Android por regras de competição.
- PWA hospedada em HTTPS não deve assumir que pode abrir um servidor LAN ou contornar restrições de navegador. O Live será um provedor remoto autorizado via HTTPS, independente de LAN; offline continua disponível. Não expor o servidor Host administrativo à internet.

## Inventário funcional inicial, auditado estaticamente no código

Legenda: **Parcial** = funcionalidade existe, mas falta fluxo, detalhe ou equivalência demonstrada; **Lacuna** = ausência identificada do fluxo no painel do organizador; **Preservar** = operação existente que deve ser retestada. A matriz não é homologação nem substitui teste visual/físico. Itens não verificados ficam explicitamente pendentes.

| Área | Referência PWA | Gerenciador v3.5.3 | Pendência / aceite |
|---|---|---|---|
| Situação individual | Botões Pausar/Ativar na linha (`players`, ação toggle) | Parcial: disponibilidade em modal para suíço | v3.5.4: botão por jogador, regra comum, folgas e histórico preservados; bloqueio em rodada aberta e formatos fixos após início |
| Edição individual | Nome, campos auxiliares e Elo bloqueado após início (`playerModal`) | Parcial: edição integral só antes da 1ª rodada; depois apenas categoria/metadados | Permitir alteração de nome como no Core, proteger Elo, ID, resultados e registro permanente |
| Folgas | Ação por jogador e editor coletivo | Parcial: editor coletivo | Atalho individual de folga com os mesmos limites e mensagens |
| Perfil na competição | Nome clicável, pontos, Elo, histórico, desempenho (`playerProfile`) | Lacuna: tabela sem fluxo de perfil | Exibir perfil completo usando os dados autorizados e motor comum |
| Cadastro permanente | Perfil e histórico (`registryProfile`), busca, edição, arquivamento, vínculo | Parcial: tabela, busca, CRUD/vínculo | Perfil, histórico/rating, filtros e vínculos; comparar homônimos e dados importados |
| Criação e inscrição | Formatos, ajuda contextual, campos em lote, tardia | Preservar; comparar sugestões e mensagens | Aceite dos cinco formatos individuais e dos coletivos; mesmas opções, limites documentados |
| Rodadas | Seleção de rodada, W.O., folgas, manual, cores, revisão | Parcial: atual + diálogo histórico, ações existentes | Navegação equivalente, histórico legível, validação, edição somente nos casos permitidos; conservar seleções e fila |
| Classificação | Perfis, classificação, tabela cruzada em tela, quadro visual das rodadas/chaves (`rankView`, `cross`, `visualBoard`) | Parcial: tabela detalhada, CSV cruzado e relatórios; ausência do fluxo de quadro visual na área de classificação | Reaproveitar `ChessInterface.board` e tabela cruzada; PNG/SVG, impressão e links para perfil |
| Premiação | Grupos, regras, colunas, exportação | Parcial: editor integrado à classificação | Validar todos os critérios, desempates, acúmulo, exportação |
| Arbitragem | Diagnóstico, filtros de avisos, inconsistências, conferência, ocorrências e auditoria (`arbitrationView`) | Parcial: ocorrências, histórico e revisão disponíveis; diagnóstico/fluxo não equivalente | Diagnóstico e filtros equivalentes; preservar restrições, trilha e permissões |
| Ajustes | Configuração do torneio, pontuação, desempate, backup | Parcial: regras e preferências de relatório | Comparar todos os campos, ajuda, modelos e bloqueios |
| Equipes | Área independente, composição, escalação e resultados | Parcial: edição antes da primeira rodada e escalação | Revisar formulários, classificação, histórico, chaves, relatórios e comandos de cada formato coletivo |
| Eventos multicategorias | Área de eventos, seleção e relatórios | Parcial: agrupamento, mesas, exportação | Verificar todos os campos, relatórios, filtros, backup por evento e vínculos |
| Documentos, estatísticas e telão | Páginas compartilhadas, exportações, impressão | Preservar páginas; parcial no fluxo de abertura/exportação e atualização | Comparar todos os tipos de documento, dados confirmados, gráficos, histórico, rotação e PDF; testar janela no PC e navegação Android |
| Exportações | JSON, CSV, TRF, PNG/SVG, HTML; download via browser | Parcial: downloads HTTP de JSON/CSV; TRF e eventos usam blob; HostPanel Android recusa blob | Implementar canal de exportação nativo com allowlist, MIME, limite e seletor de destino; testar sucesso/cancelamento de todos os formatos, inclusive QR |
| Backup/restauração | Completo, individual, evento; merge, cópias e restauração | Parcial: importação assistida/recibos e backup geral; diferenças de escopo/política | Equivalência de escopos; nunca apagar automaticamente o acervo Host; definir restauração e credenciais |
| Exclusão / arquivamento | Excluir competição | Encerramento protegido sem exclusão definitiva | Diferença deliberada de segurança: definir fluxo de arquivo/lixeira e exclusão confirmada sem comprometer vínculos e auditoria; não confundir encerrar sessão com excluir torneio |
| Simples/Avançado | Personalização por módulo (`ChessInterface.OPTIONAL`, `applyInterface`) | Parcial: switch e leitura de preferência, menos opções e abas diferentes | Mesma configuração de módulos e comportamento, três abas essenciais no Simples e recursos separáveis no Avançado |
| Colaboração | Conectividade por transferência; PWA não hospeda LAN | Host: convites, QR, árbitros, fila, SSE, revisões, espectador e telão | Preservar tudo; reorganizar em Conectividade sem ocultar pendências ou bloquear edição |
| Persistência | Snapshot JSON, CAS | Relacional SQLite, autoridade transacional | Manter os provedores e IDs; migração assistida; não reintroduzir dois bancos editáveis no app instalado |

## Identidade visual

Referência oficial: a PWA existente, tanto tema claro quanto escuro. O CSS do Gerenciador tem tokens, espaçamentos, tipografia, largura e componentes próprios; embora use a mesma marca e família de cores, a estrutura tem 14 abas em vez da navegação focal da PWA. O modo claro/escuro existente no Host não resolve essa divergência.

Critérios para o novo shell compartilhado:

- Mesma marca (peça, cabeçalho, cores, tipografia e rodapé), cartões, botões primários/secundários, tabelas, status Ativo/Inativo, formulários e diálogos; extrair tokens de `assets/css/style.css`, componentes e estilos responsivos comuns, evitando copiar CSS divergente.
- Hierarquia PWA: torneio selecionado, nome/status, seletor de competição, métricas e abas Jogadores, Rodadas e Classificação em Simples. Ajustes e Dados/backups no local habitual; módulos avançados configuráveis.
- Conectividade concentra Local/Host e futuramente Live, sem trocar o torneio; controles nativos de rede apenas nas plataformas que os suportam. Indicar autoridade de gravação, rede e fila; avisos persistentes, discretos e não bloqueantes.
- Desktop deve aproveitar a largura, Android/PWA usar layout responsivo com tabelas roláveis e controles operáveis ao toque. Não esconder ações essenciais atrás de largura insuficiente.
- Testar claro/escuro, teclado, leitores de tela, foco, zoom, orientação e larguras 360/390/768/1366 px. Comparar capturas reais das mesmas telas/dados; validar no APK e no Setup. Este levantamento não inclui capturas renderizadas.

## Subetapas e portão de aceite

| Marco | Escopo | Aceite |
|---|---|---|
| 3.5.4 | Inventário e início da paridade de participantes: Pausar/Ativar com regra compartilhada | Teste no PWA, APK e Desktop; alteração entre rodadas, bloqueio e persistência |
| 3.5.5 | Contrato comum para operações de participantes e estrutura visual baseada na PWA | Edição após início protegida, perfis, folga individual, tema, métricas, navegação e preferências |
| 3.5.6 | Paridade de rodadas, classificação, quadro, premiações, arbitragem e ajustes | Casos equivalentes em cinco formatos; regressão de integridade, fila e permissões |
| 3.5.7 | Cadastro, equipes, eventos, documentos, estatísticas, telão, exportação e backups | Testes de relatórios e recuperação nas três plataformas; política de arquivo aprovada |
| 3.5.8 (candidata) | Consolidação e homologação interna da paridade | Auditoria de todas as linhas, capturas e testes manuais lado a lado; nenhum desvio funcional não aprovado |
| 3.6.0 | Somente após aceite: fundação Live/Supabase | Contrato de provedor compartilhado e autorização explícita |

A numeração intermediária é proposta, ajustável conforme o tamanho das mudanças. Não marcar a paridade concluída por contagem de testes isolada. Só avançar para Live após aceite do mantenedor do inventário, do layout e dos fluxos em PWA, Windows e Android; exceções de plataforma precisam estar explícitas.

Não modificar receita do runtime Android, assinatura, workflow manual ou banco existente sem motivo técnico. Ao atualizar, preservar instalação e fazer backup. Cada incremento deve acrescentar testes de equivalência dos comandos, persistência e segurança, não somente testes de texto da UI.

## Auditoria v3.5.10

Consulte [o inventário atualizado de paridade e seus limites](AUDITORIA-PARIDADE-v3.5.10.md). Mantemos o portão de homologação antes do Live; a identidade de código entre os gerenciadores nativos não implica identidade com a PWA.

## Final Pré-Live v3.5.11

Aceites relatados: Android 3.5.10 e Windows 3.5.9. Nesta candidata, eventos, exportações, impressão e avisos recebem revisão final. O gerenciador Windows/Android continua compartilhando a interface Host; PWA mantém seu editor offline existente. Os módulos comuns e contrato de operações reduzem duplicação, mas não equivalem a um único editor universal no código. A migração de apresentação e a adoção do provedor Live serão incrementais. Consulte [homologação final](HOMOLOGACAO-v3.5.11.md).
