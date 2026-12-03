# ♞ ChessKing — Gerenciador de Torneios de Xadrez

https://mestreudk.github.io/ChessKing/

**Versão 2.3.0 · PWA estática · Desenvolvido por Prof.º Vinícius de Moraes © 2026**

Organizador de torneios escolares, amistosos e de clubes, com sistema suíço, todos contra todos e eliminatórias. Funciona em celular e computador, sem backend, sem dependências externas e sem conta.

## Versão 2.3.0 — Apresentação e compartilhamento local

- **Modo Telão:** botão na barra superior, disponível nos dois modos quando há um torneio selecionado. Abre `display.html` em outra aba ou janela, fixada no ID desse torneio, sem controles de edição. Escolha confrontos/resultados, classificação, premiações ou quadro visual (até quatro rodadas geradas, terminando na rodada escolhida). A opção Mais recente acompanha a última rodada; a escolha histórica permanece até a rodada ser removida. Premiações antes do encerramento são identificadas como prévia. Nomes homônimos são diferenciados pelo número de inscrição.
- **Atualização local:** a página lê `chessking-v1` e observa eventos `storage`, sem escrever no banco local. Uma gravação bem-sucedida no gerenciamento é refletida na apresentação do mesmo navegador/perfil/origem. Também há botão Atualizar e releitura ao voltar à janela. Use somente uma janela de edição; se a gravação falhar, o telão não recebe os dados não salvos. A apresentação permanece no torneio escolhido, mesmo que o editor abra outro. Não é isolamento de segurança entre pessoas que compartilham o perfil do navegador.
- **Projeção:** conecte o notebook à TV/projetor no modo estender tela (Windows: Win+P → Estender). Arraste a janela do telão para a segunda tela e use Tela cheia. Se o navegador abrir uma aba, destaque-a em uma nova janela. Em celular, é possível consultar em tela cheia quando suportada pelo navegador; espelhamento comum mostra a tela do celular, não uma apresentação remota independente. Temas claro/escuro locais à janela; controles de visualização não alteram o torneio.
- **Compartilhamento estático:** Baixar HTML gera um arquivo autossuficiente, sem scripts, dependências remotas ou backup JSON, com a visualização selecionada e horário da exportação. Abre no navegador sem internet; não recebe atualizações. Imprimir / PDF usa o diálogo do navegador; imagens PNG/SVG e CSV já existentes continuam disponíveis no gerenciamento. Nomes e resultados continuam sendo dados pessoais: confira antes de divulgar, especialmente em eventos escolares. A exportação não inclui idades, escolas/turmas, cadastro permanente ou auditoria (nomes de torneios/grupos podem conter informações inseridas pelo organizador).
- **Compatibilidade:** JSON v8, chave local, regras e modos de competição inalterados. Cache v2.3.0 inclui a página e seus recursos; a navegação com parâmetro de torneio busca a página em cache ignorando a query. O primeiro acesso/atualização da PWA exige conexão. Nenhuma transmissão para outros aparelhos, conta, API ou servidor; conectividade permanece apenas no banco de ideias futuro.
- **Verificação:** `node --test tests/*.cjs` (11 arquivos, 30 casos reportados, 0 falhas); testes novos cobrem cinco formatos, quatro visualizações, folgas/W.O., homônimos, escapes, dados privados não exportados, seleção de rodada e campeão. Chromium com viewport 390 px e HTML/JS/CSS injetados, armazenamento e evento `storage` simulados: lançamento no editor, atualização da apresentação, seleção das quatro vistas e download HTML. Navegações HTTP/HTTPS foram bloqueadas (`ERR_BLOCKED_BY_ADMINISTRATOR`); não foi possível validar eventos reais entre janelas, tela cheia física, impressão em PDF, instalação ou cache offline real da PWA. Faça o teste prático descrito acima antes do evento.

## Versão 2.2.2 — Gestão local de dados e backups

- **Dados e backups**: botão acessível nos dois modos, inclusive sem torneio. Exibe quantidade de torneios/cadastros, tamanho UTF-8 aproximado dos dados em memória, estado da gravação e data da última solicitação de download completo. Os arquivos JSON recebem data/hora no nome. O navegador não confirma se o download foi efetivamente salvo.
- **Prévia e validação**: abrir JSON (v1–v8, até 32 MiB) não altera os dados. Mostra torneios, formato, jogadores, rodadas, origens repetidas e cadastros novos/existentes. Valida a estrutura, IDs, vínculos e confrontos conforme o motor atual; não é certificação FIDE.
- **Três opções de importação**: adicionar sem duplicar (padrão, ignora origem já existente ou repetida no arquivo), adicionar como cópias (novo ID, preserva a origem para não duplicar Elo), restaurar todos os dados (substitui torneios e cadastro permanente mediante confirmação). Na importação aditiva, cadastros com mesmo ID são preservados; não há fusão por nome ou de resultados. Backups individuais novos não permitem restauração completa; antigos sem escopo exigem atenção extra. Exporte e confira uma cópia antes de substituir. Cancelar não altera os dados.
- **Segurança de gravação**: a importação grava a nova cópia antes de substituir os dados em memória. Falhas de leitura impedem gravações normais e permitem baixar dados brutos, quando acessíveis. Falhas de quota/gravação mostram aviso persistente e permitem exportar os dados em memória. A comparação com a última leitura reduz o risco de sobrescrever dados modificados em outra janela; não é bloqueio transacional entre abas. Use um único editor de cada vez.
- **Lembretes locais**: configuráveis; sem backup completo registrado, após 10 gravações com mudanças ou 7 dias desde o último download completo solicitado. Não há tarefa em segundo plano, cópia automática em arquivo ou sincronização.
- **Compatibilidade**: base oficial v2.1.0, JSON v8 com metadados opcionais `scope` e `exportedAt`, chave `chessking-v1` preservada, cache atualizado para v2.2.2. Preferências de interface e lembretes permanecem no navegador, fora do backup. Sem Supabase, Discloud, API, contas ou dependências remotas. As propostas experimentais v2.2.0/v2.2.1 não integram a base oficial.
- **Testes**: `node --test tests/*.cjs` (10 arquivos, 23 casos reportados, 0 falhas), incluindo validação v1–v8 com fixtures, duplicidades, cópias, restauração, falhas de gravação e lembretes. Chromium 390 px com HTML/JS/CSS injetados e armazenamento simulado: exportação, prévia, cancelamento, importação sem duplicar, cópias, confirmação de restauração e recuperação de dados ilegíveis. Navegação HTTPS de teste bloqueada pelo ambiente; instalação e cache PWA reais e quota física não revalidados.

## Versão 2.1.0 — Interface modular e quadro visual

- **Modo Simples (padrão):** Jogadores, Rodadas e Classificação. Ajustes ficam no botão de engrenagem; Tabela cruzada e Quadro visual ficam na Classificação. Inscrições, emparceiramento, lançamento de resultados, critérios de desempate, conferência de rodadas e backups continuam disponíveis.
- **Modo Avançado:** todos os módulos existentes (cadastro permanente, tabela cruzada, premiações, arbitragem, intercâmbio e ajustes), sem login ou conexão obrigatórios. Toque no seletor de modo para alternar e escolher as abas opcionais do Simples, inclusive o acesso ao cadastro permanente. Restaurar padrão volta ao Simples com três abas. A preferência é local, independente do torneio e do backup; mudar de modo não apaga dados nem muda regras.
- **Quadro visual:** abra Classificação → Quadro visual (também disponível na Tabela cruzada). Mostra as rodadas geradas, mesas, nomes, cores, resultados, pendências, W.O. e folgas. Nos mata-matas, conecta as aparições reais dos participantes, destaca classificados e identifica repescagem, etapas saltadas e campeão quando definido. Não é uma chave fixa pré-sorteada; não prevê rodadas futuras. Nos demais formatos, mostra colunas por rodada sem sugerir eliminação.
- Selecione um intervalo de rodadas ou use Anterior/Próximo/Todas. A visualização abre com até quatro rodadas; deslize na horizontal e vertical para explorar. Baixar PNG ou Baixar SVG exporta o intervalo completo selecionado, não apenas a parte visível da tela. SVG é vetorial; a imagem tem fundo claro para legibilidade e compartilhamento. Para quadros grandes, divida o intervalo (até 50 rodadas e 1.800 mesas/folgas por visualização; PNG limitado a 12.000 px por dimensão e 24 milhões de pixels, sujeito à memória do dispositivo). Nenhuma biblioteca externa.
- **Compatibilidade:** chave `chessking-v1`, JSON v8, motor e regras preservados. A preferência usa `chessking-interface-v1`. Cache PWA v2.1.0 inclui `interface.js`. Não há nuvem, login, cronômetro ou novos módulos das versões seguintes.
- **Verificação:** oito arquivos de testes anteriores e sete casos novos em `tests/interface.test.cjs` passaram. Chromium 390 px com arquivos injetados e armazenamento simulado: criação de torneio, inscrição em lote, geração de rodada, quadro, downloads SVG/PNG, tabela cruzada, ajustes, alternância de modos, personalização e restauração do padrão, preservação dos dados. O acesso direto ao arquivo local foi bloqueado; instalação e cache offline reais não foram revalidados.

## Correção v2.0.1 — Diagnóstico do emparceiramento manual

- Lista em tempo real de jogadores duplicados, ausentes e eventualmente indisponíveis, com contagem e localização por mesa/cor ou folga de emparceiramento. Campos duplicados destacados; jogadores homônimos são distinguidos pela inscrição e validados por ID.
- Folgas solicitadas não são tratadas como jogadores ausentes. A validação do motor continua obrigatória ao salvar; regras de confrontos repetidos, cores e folgas são preservadas. Nenhuma mudança nos dados armazenados ou formato de backup.
- Verificação: oito arquivos de testes Node aprovados e Chromium com largura de 390 px e armazenamento simulado, incluindo geração e edição manual, folga, duplicados, bloqueio de gravação e correção em tempo real. Instalação PWA e cache real não revalidados.
- Atualização incremental; cache PWA v2.0.1.

## Versão 2.0.0 — Consolidação do primeiro roadmap

- Motor suíço independente inspirado no Dutch 2026: grupos de pontos, preferência de cor absoluta/forte/leve, prioridade de folga por menor pontuação e menos rodadas não jogadas, penalização de transferências repetidas nas duas rodadas anteriores e emparceiramento determinístico. Utiliza algoritmo de Edmonds (blossom) para encontrar um emparelhamento máximo no grafo de compatibilidade, seguido de até oito passagens de trocas locais para melhorar a qualidade dos pares. Bloqueia repetição de partidas jogadas e confrontos entre dois não líderes com a mesma preferência absoluta. Não flexibiliza tais restrições automaticamente; se não existir solução, o organizador recebe aviso e pode revisar a disponibilidade ou registrar uma decisão manual. Na última rodada, a exceção para jogadores acima de 50% é considerada; eventuais violações de equilíbrio de cor são avisadas.
- Partidas não disputadas por W.O. não impedem novo confronto entre os mesmos jogadores. Validação de backup e TRF atualizadas. Elo zero é tratado como sem rating no cálculo de variação.
- Modelo de desempate avançado (referência C.07 arts. 6, 15 e 16): BH, BH-1, BH-2, BH-M e SB com pontuações ajustadas, adversários virtuais, limites e cortes de rodadas voluntariamente não disputadas; ausências em rodadas concluídas entram como zero ponto. No todos contra todos, W.O. conta para BH/SB/DE, mas não ARO, e folga de calendário não é adversário. DE calcula médias por adversário, reavalia subgrupos completos e identifica líderes garantidos em grupos incompletos. Acrescentados WIN (rodadas com ponto inteiro, incluindo folga e W.O.) e WON (vitórias jogadas); V continua com a definição local anterior.
- **Compatibilidade:** novos torneios e importações TRF usam o modelo 2026 por padrão. Torneios e backups antigos sem campo `tieModel` mantêm o modelo legado; em Ajustes, o organizador pode selecionar o modelo avançado mediante confirmação se o torneio já começou. Alterações são registradas na auditoria. O novo motor de emparceiramento é usado nas próximas rodadas, sem reescrever rodadas existentes. Eliminatórias mantêm o cálculo local. Backup JSON v8 aceita v1–v8, chave de armazenamento inalterada, cache PWA v2.0.0.
- **Verificação:** 7 suítes Node; 243 rodadas suíças de regressão, 205 rodadas suíças adicionais com resultados pseudoaleatórios (até 200 jogadores), 720 grafos pequenos comparados com força bruta, 2.058 rodadas todos contra todos e 428 etapas eliminatórias. Casos manuais dos artigos 16 e critérios de cores, W.O./novo confronto, TRF, ausência de Elo e compatibilidade. Chromium com viewport 390 px e armazenamento simulado: modelo legado, troca confirmada, geração da rodada, backup v8, importação e novo torneio. Acesso ao servidor local bloqueado (`ERR_BLOCKED_BY_ADMINISTRATOR`); cache real e instalação PWA não validados.
- **Limite técnico:** não é implementação integral do Dutch (não enumera toda a sequência de candidatos, critérios C6–C21 e TPN oficiais). A otimização é local, não uma garantia de emparceiramento idêntico ao Swiss-Manager. Não houve validação cruzada com motor homologado, certificação FIDE ou testes em aparelho físico. Recomenda-se testar antes de campeonatos reais. Os critérios locais de desempate absoluto por Elo/inscrição são apenas ordem de exibição; a decisão oficial cabe à arbitragem. Segundo roadmap fica reservado para depois da estabilização; sem cronômetro ou nuvem nesta versão.

Referências: [Dutch vigente desde 01/02/2026](https://handbook.fide.com/chapter/C0403202602) · [desempates vigentes desde 01/03/2026](https://handbook.fide.com/chapter/TieBreakRegulations032026).

## Novidades da versão 1.7.0 — Interoperabilidade

- Aba **Intercâmbio**: informações opcionais do evento (cidade, federação, datas, árbitro, controle de tempo), exportação TRF16 e exportação dos registros individuais básicos do TRF26, além de CSV de jogadores. Os campos não são exigidos para consultar ou administrar o torneio.
- Exportação disponível nos cinco formatos, inclusive antes da conclusão do evento, desde que todas as rodadas geradas estejam completas. Registros `001` de largura fixa, UTF-8 e finais CRLF, nomes, numeração inicial, adversários, cores, resultados, W.O., folgas e classificação local. Nomes maiores que 33 caracteres são truncados; pontuação acima de 99,5 é rejeitada por não caber no campo. Numeração de exportação segue Elo inicial e ordem de inscrição, podendo mudar após inscrição tardia. O Elo local só é incluído mediante opção explícita; não representa rating FIDE verificado. Não se inventam IDs FIDE, dados pessoais ou datas de rodadas.
- TRF26 inclui informações básicas de total de rodadas, cor inicial e tipo customizado do torneio. Não implementa o padrão integral: extensões de equipes, aceleração, critérios oficiais, controle de tempo codificado, dados FIDE individuais e outras extensões não são geradas. Folgas de emparceiramento que valem menos de um ponto são representadas pelo valor (H/Z), sem preservar o tipo. Eliminatórias não conservam a chave nem a decisão de avanço. O TRF não é apropriado como relatório oficial de rating nesta versão.
- Importação TRF: disponível inclusive antes da criação do primeiro torneio. Prévia dos jogadores e escolha de importar apenas participantes (de qualquer formato individual legível) ou participantes e histórico de um Suíço compatível. Sempre cria um novo torneio suíço, sem substituir existentes nem vincular automaticamente ao cadastro permanente. Importação histórica verifica reciprocidade de confrontos, cores, resultados, repetições e pontos declarados; rejeita rodadas pendentes, jogos sem classificação W/D/L, extensões não interpretadas, pontuação incompatível e formatos não suíços identificados. Nestes casos, pode importar apenas os participantes. O status de disponibilidade futura, desempates externos e identificadores oficiais não são reconstruídos. Confira os ajustes antes de avançar; o motor local não reproduz necessariamente os emparceiramentos externos.
- CSV da lista de jogadores inclui nome, Elo, turma/clube, categoria, escola e idade. Backup JSON v7 continua sendo o formato sem perda para ChessKing; informações adicionais do evento são preservadas como campo opcional. Chave de armazenamento local preservada. Cache PWA atualizado e `exchange.js` incluído.
- Referências: [TRF16 — FIDE](https://www.fide.com/FIDE/handbook/C04Annex2_TRF16.pdf); [FIDE Handbook C.02](https://handbook.fide.com/chapter/ChessEquipmentWithElectronicComponenets032026); [transcrição técnica TRF26](https://github.com/echecsjs/trf/blob/main/SPEC.md). O PDF oficial TRF26 não pôde ser carregado durante a consulta. Não foi testada a importação no Swiss-Manager real, nem a instalação/cache offline da PWA. Não há homologação FIDE.
- Testes: seis suítes Node (`node --test tests/*.cjs`) aprovadas; Chromium 390 px com armazenamento simulado verificou edição de metadados, download TRF26, importação histórica de 19 jogadores como novo torneio e CSV. Atualização incremental: `app.js`, `index.html`, `style.css`, `sw.js`, `README.md`, `exchange.js` e `tests/exchange.test.cjs`.

## Correção v1.6.1 — Conferência simplificada

- Consulta das mesas e resultados sem identificação, preenchimento ou confirmação obrigatória. Fechar a consulta não altera o torneio.
- Removido o campo de responsável da conferência. O nome opcional dos ajustes de arbitragem é aproveitado automaticamente, se informado; caso contrário, a conferência fica sem responsável identificado. Data, histórico e invalidação continuam funcionando.
- Observação opcional recolhida; tabela compacta com rolagem e cabeçalho visível. A confirmação ainda exige a marcação do checklist e resultados completos. O bloqueio opcional de avanço permanece inalterado.
- Backup JSON v7 e chave local preservados; conferências antigas com nome continuam válidas. Cache PWA atualizado para v1.6.1.
- Verificação da v1.6.1: cinco suítes Node aprovadas; Chromium em 390 px com arquivos injetados e armazenamento simulado confirmou consulta sem gravação, confirmação sem nome e reabertura da janela. Cache offline e instalação PWA não testados.
- Atualização incremental: substitua `app.js`, `arbitration.js`, `style.css`, `index.html`, `sw.js`, `README.md` e `tests/arbitration.test.cjs`. Preserve os demais arquivos.

## Novidades da versão 1.6.0

- **Cadastro em lote flexível:** marque as colunas desejadas (Nome obrigatório; Elo, Turma/Clube, Categoria, Escola e Idade opcionais, nessa ordem). Atalhos para todos os campos, somente nomes e nome/idade. A prévia mostra o formato, um exemplo e a contagem ou erro por linha. O formato legado continua sendo o padrão. Campos selecionados podem ficar vazios; os não selecionados são omitidos. Ex.: selecione Nome e Idade e cole `Arthur;13` e `Pedro;15` em linhas separadas. Linhas com campos demais ou números inválidos são rejeitadas antes de inserir qualquer jogador.
- **Central de arbitragem:** nome do responsável local, confirmação de rodada com checklist e observação, consulta de mesas e anulação manual da conferência. Uma rodada só pode ser confirmada quando todos os resultados e decisões eliminatórias estiverem registrados. Alterar um resultado, folga, confronto ou desfazer a rodada invalida sua conferência; uma correção histórica no Round Robin exige nova conferência da rodada afetada.
- Opção de exigir conferência de todas as rodadas anteriores antes de gerar a próxima (automática ou manual); desativada por padrão para manter a compatibilidade. A conferência não modifica pontos nem bloqueia a classificação final; confira também a última rodada antes da publicação oficial.
- Ocorrências por tipo (resultado, conduta, ausência/W.O., emparceiramento, recurso, outra), rodada opcional e descrição. É possível encerrar com decisão e reabrir com motivo. O registro não altera automaticamente os resultados. Até 1.000 ocorrências por torneio.
- Histórico por torneio com data, responsável informado, tipo, rodada e descrição: inscrições, mudanças de participantes, configurações, emparceiramentos, resultados, folgas, rodadas desfeitas, conferências e ocorrências. Registra alterações a partir desta versão, não reconstrói ações anteriores. Até 5.000 registros; ao atingir o limite, os mais antigos são descartados e a contagem é exibida. Exportação CSV completa do histórico retido e CSV das ocorrências. Imprimir/PDF usa os registros exibidos (carregue mais entradas se necessário).
- Backup JSON v7 inclui a arbitragem e aceita versões v1–v7. A mesma chave de armazenamento foi preservada. Cache PWA v1.6.0 inclui `arbitration.js`. Auditoria local não é inviolável, não tem autenticação nem assinatura digital, e excluir um torneio exclui seus registros; exporte os dados antes de excluir ou limpar o navegador.
- Motor, critérios de desempate, formatos, ranking Elo e premiações mantidos. Não há homologação FIDE, cronômetro ou novos recursos do roadmap pós-2.0.

### Atualização incremental v1.5.0 → v1.6.0

Substitua `index.html`, `app.js`, `style.css`, `sw.js` e `README.md`; adicione `arbitration.js` e `tests/arbitration.test.cjs`. Preserve os demais arquivos. Exporte um backup antes de atualizar.

### Verificação v1.6.0

`node --test tests/*.test.cjs`: cinco suites aprovadas, incluindo os testes anteriores de 243 rodadas suíças, 2.058 de turno/returno e 428 etapas eliminatórias; testes novos de inscrição flexível, validação, auditoria, conferência, invalidação, ocorrências e backup. Chromium com viewport 390 px e armazenamento simulado: cadastro por idade, bloqueio de avanço, confirmação, correção histórica, ocorrência, CSV e backup/importação v7. Instalação real PWA e cache offline não foram revalidados.

## Novidades da versão 1.5.0

- Aba **Premiações**: grupos personalizados por categoria informada, escola, turma/clube, faixa etária inclusiva ou todos os participantes. O grupo geral começa com três prêmios. Cada grupo pode ter 0–200 premiados e ser reordenado; até 100 grupos. As posições são a classificação geral filtrada, sem recalcular desempates dentro do grupo. Em caso de empate absoluto, o organizador deve aplicar o regulamento antes de homologar a premiação; a ordem de exibição do motor não é um desempate oficial. Jogadores inativos aparecem mas não são premiados.
- Categoria, escola e idade na data de referência do evento são opcionais, editáveis na ficha de inscrição ou em lote pela aba Premiações. Inscrição em lote aceita `Nome;Elo;Turma;Categoria;Escola;Idade`, inclusive o formato antigo de três campos. A idade é específica do torneio, não inferida de uma data de nascimento. Valores ausentes não satisfazem filtros específicos. O cadastro permanente continua independente; esses novos dados são preenchidos por torneio.
- Premiação acumulável ou exclusiva (uma por jogador, seguindo a ordem configurada dos grupos); quando exclusiva, o próximo elegível recebe o prêmio sem mudar a posição no grupo. Relatórios com colunas opcionais, CSV e impressão/PDF pelo navegador. Indicação de prévia durante a competição.
- Em Ajustes, formato e cor inicial podem ser alterados antes da primeira rodada, com recalculação do calendário. O formato, a cor inicial e a lista dos formatos fixos ficam bloqueados após o início. A duração do Round Robin é determinada pelo calendário; a dos eliminatórios depende da chave. As opções já existentes de mudança de regras após o início têm avisos de confirmação: em torneios oficiais, respeite o regulamento previamente divulgado.
- Round Robin e turno/returno permitem corrigir resultados de rodadas anteriores, sem apagar as rodadas seguintes nem trocar os confrontos. Não é permitido limpar um resultado histórico, apenas substituí-lo por outro resultado válido. Suíço e eliminatórias continuam exigindo desfazer etapas posteriores antes de corrigir resultados históricos, pois os resultados podem influenciar os confrontos seguintes. Inscrições tardias continuam exclusivas do suíço; nos demais formatos registre ausências por W.O. Esta é uma decisão conservadora de implementação, não uma proibição universal da FIDE.
- Backup JSON v6 com grupos, dados dos inscritos e opções do relatório, importação v1–v6. Chave local preservada. Cache PWA v1.5.0. Nenhum backend ou sincronização em nuvem foi adicionado.
- Referências: [regras suíças FIDE (2026)](https://handbook.fide.com/chapter/GeneralHandlingRulesForSwissTournaments202602), [regulamento de competições](https://handbook.fide.com/chapter/C05GeneralRegulations), [desempates FIDE](https://handbook.fide.com/chapter/TieBreakRegulations032026). O motor permanece simplificado e não homologado.

### Atualização incremental v1.4.0 → v1.5.0

Substitua `index.html`, `app.js`, `style.css`, `sw.js`, `README.md` e adicione `categories.js` e `tests/categories.test.cjs` na raiz do repositório, mantendo os outros arquivos. Exporte um backup antes da atualização.

### Verificação v1.5.0

Testes Node anteriores aprovados (243 rodadas suíças, 2.058 rodadas de turno/returno, 428 etapas eliminatórias, ranking permanente); novo teste `node tests/categories.test.cjs` para filtros, premiação exclusiva, posição, validação e compatibilidade. Chromium 390 px com armazenamento simulado: cadastro em lote, categorias, configurações de relatório, troca de formato antes do início, correção de resultado histórico Round Robin, bloqueios, CSV e backup/importação v6. Instalação real da PWA e cache offline não revalidados.

## Novidades da versão 1.4.0

- Na criação do torneio, o painel expansível **Como funciona este sistema?** muda automaticamente ao selecionar um dos cinco formatos. Exibe regras, exemplos, duração relativa e finalidade. As opções de quantidade de rodadas aparecem somente no suíço; a cor inicial continua configurável em todos os formatos.
- Botão **Cadastro permanente**, acessível mesmo sem torneios. Cadastre nome, turma/clube e Elo base opcional; pesquise, edite, arquive ou reative jogadores. Arquivar não altera o histórico e impede novas inscrições diretas pelo cadastro.
- Na aba Jogadores do torneio, use **Do cadastro permanente** para selecionar vários jogadores de uma vez. O nome, clube e Elo local atual são copiados como dados iniciais da inscrição. Não permite repetir o mesmo cadastro no torneio; continuam valendo os limites e regras de inscrição de cada formato.
- Use **Vincular/Vínculo** para associar um participante avulso a um cadastro permanente existente ou criar um novo a partir dele. Também é possível desvincular. Não há associação automática por nome, evitando confundir homônimos; os dados históricos da inscrição não mudam.
- Ranking local, ficha individual, histórico de torneios, posição, pontos, Elo inicial, variação e estatísticas de partidas efetivamente disputadas. CSV do ranking e busca por nome/clube. Torneios em andamento são visíveis na ficha, mas não contam no Elo e estatísticas acumuladas.
- Elo local = Elo base + soma das variações dos torneios concluídos vinculados, calculadas com o fator K e Elos iniciais positivos de cada torneio. Usa valores não arredondados durante a soma, arredonda e limita a 1–4000 na exibição/inscrição. Não atribui Elo oficial, não inclui W.O., folga, adversário sem Elo ou partida de desempate adicional das eliminatórias. Sem Elo base, o ranking mostra traço. Alterar o Elo base, resultados, fator K ou vínculos recalcula o total; apagar um torneio remove a contribuição (salvo cópia concluída remanescente). As inscrições anteriores conservam seus Elos iniciais. Não é um sistema de rating FIDE, nem recalcula os Elos iniciais retroativamente.
- Backup JSON v5: backup completo inclui todos os cadastros e torneios, inclusive quando não há torneios; backup individual inclui apenas os cadastros vinculados àquele torneio. Importação aceita v1–v5. Cadastros são mesclados por ID, preservando os existentes; torneios são importados como cópias. Para o ranking, conta somente a primeira cópia concluída de cada identidade original, na ordem de armazenamento. Vincule/corrija a cópia original para refletir a alteração no ranking. Para transferir todo o histórico para outro dispositivo, use o backup completo. A chave local permanece `chessking-v1`.
- Rodapé: Desenvolvido por Prof.º Vinícius de Moraes. Cache PWA atualizado para v1.4.0.

### Atualização incremental v1.3.0 → v1.4.0

O ZIP de atualização contém apenas `index.html`, `app.js`, `style.css`, `sw.js`, `README.md` (alterados) e `registry.js`, `tests/registry.test.cjs` (novos). Extraia na raiz do repositório existente e preserve todos os demais arquivos, especialmente `engine.js`, manifest, ícones e testes anteriores. Não é uma distribuição independente.

## Novidades da versão 1.3.0

- Na criação do torneio, escolha o sistema: suíço, todos contra todos (turno único), todos contra todos (turno e returno), eliminatória simples ou eliminatória dupla.
- Todos contra todos: calendário circular determinístico por ordem de Elo/inscrição. Com N jogadores, são N−1 rodadas se N for par ou N rodadas se N for ímpar. No returno, a mesma sequência é repetida com as cores invertidas. A folga do calendário não soma pontos.
- Eliminatória simples: uma derrota elimina; a próxima etapa é formada pelos classificados, com avanço sem partida quando necessário (zero ponto). O emparceiramento é dinâmico, por ordem inicial, não uma chave gráfica fixa.
- Eliminatória dupla: os participantes são agrupados por zero ou uma derrota; duas derrotas eliminam. Os grupos são emparceirados separadamente, com avanços quando necessário. Quando resta um jogador de cada grupo, ocorre a grande final; se o invicto perder, há uma final de reinício. É um modelo de chaves dinâmicas, não um modelo específico de chave fixa padronizada.
- Nas eliminatórias, registre o resultado normal ou W.O. simples. Se a partida empatar, a rodada fica pendente até que o organizador registre o classificado após o desempate definido no regulamento. A partida original continua valendo 0,5 ponto para cada jogador nas estatísticas; o desempate adicional não é computado no Elo. W.O. duplo não é aceito nesses formatos.
- Classificação das eliminatórias: campeão, vice, demais por ordem de eliminação; os critérios estatísticos ordenam os eliminados na mesma etapa. As posições parciais são informativas. CSV de mesas inclui etapa e classificado; CSV da classificação inclui situação. A folga de avanço não conta como vitória.
- O sistema é definido na criação. Nos quatro novos formatos, a lista de participantes fica fixa após a primeira rodada; ausências são registradas por W.O. Não há inscrições tardias, folgas solicitadas, edição manual de confrontos ou inversão manual de cores nesses formatos. Essas funções permanecem no suíço. Para mudar o formato, crie outro torneio.
- Backups JSON v4; importação aceita v1, v2, v3 e v4. Torneios anteriores sem campo `format` continuam suíços. A chave local permanece `chessking-v1`.

## Novidades da versão 1.2.0

- Em Rodadas, escolha geração automática, montagem manual ou edição de uma rodada existente. Cada participante disponível deve aparecer exatamente uma vez. Repetições são bloqueadas; exceções de cor ou folga são sinalizadas e exigem confirmação. A edição de confrontos é bloqueada enquanto houver resultados de mesas registrados (limpe-os explicitamente antes de editar).
- Inscrição tardia individual ou em lote entre rodadas, com zero ponto nas rodadas anteriores. Elo de inscritos anteriores continua bloqueado. As inscrições não alteram o histórico.
- Folgas solicitadas: em Jogadores ou Rodadas, use **Folgas da próxima rodada** para configurar vários participantes (0, 0,5 ou 1 ponto). A solicitação vale para uma rodada e é consumida ao gerar os confrontos. Uma folga solicitada de 0 ou 0,5 não impede a futura folga automática; uma de 1 ponto impede. Desfazer uma rodada restaura solicitações consumidas, salvo se já houver uma nova solicitação para o jogador.
- Folga de emparceiramento pode ser atribuída manualmente em caso de número ímpar. A pontuação de cada folga da última rodada pode ser editada; ajustes globais afetam somente futuras rodadas.
- Backups JSON agora usam formato v3; importação aceita v1, v2 e v3. Chave de armazenamento local inalterada.

## Novidades da versão 1.1.0

- Dez critérios de desempate: BH-1, BH, SB, V, DE, BH-2, BH-M, PS, BW e ARO. Em Ajustes, selecione um dos quatro modelos ou adicione, remova e reordene livremente os critérios; clique em Salvar ajustes. Os torneios iniciados pedem confirmação antes de alterar a ordem.
- Classificação e CSV apresentam os critérios selecionados na ordem definida. A pontuação é sempre a primeira chave.
- Ajuda integrada para todas as siglas; toque no nome de um jogador para ver sua ficha, histórico e desempates.
- Busca por nome/turma, busca por mesa e filtro de pendências, preservado ao lançar resultados; CSV de mesas por rodada e inversão manual de cores em partidas ainda sem resultado (com aviso).
- Navegação em duas linhas no celular e indicadores mais claros de rodadas e partidas concluídas.
- Compatibilidade com armazenamento local da versão 1.0.0 e backups JSON v1. Na versão 1.1.0, os backups passaram a usar formato v2; o app v1.0.0 não importa v2.

## Atualizar uma instalação existente

Exporte um backup JSON antes de atualizar. Substitua os arquivos do repositório pelos deste pacote, mantendo o mesmo endereço. A chave de armazenamento local é a mesma (`chessking-v1`), e os modelos antigos de desempate são preservados. Não limpe os dados do navegador; se a PWA mostrar a versão anterior, feche todas as abas/janelas do ChessKing, abra novamente com internet e confira a versão no rodapé. Não há sincronização entre dispositivos.

## Publicação no GitHub Pages

1. Crie um repositório público, por exemplo `ChessKing`.
2. Extraia o ZIP e envie os arquivos da raiz (incluindo `index.html`, JS, CSS, manifest, ícones, `sw.js` e `.nojekyll`) para a branch `main`.
3. No GitHub, abra **Settings → Pages → Build and deployment → Deploy from a branch**.
4. Selecione `main` e `/ (root)` e clique em Save.
5. O endereço típico, caso use o repositório ChessKing, será `https://mestreudk.github.io/ChessKing/` (não publicado automaticamente).

Pode testar abrindo `index.html` localmente; para PWA/offline, use HTTPS ou um servidor local (`python -m http.server 8000`, depois `http://localhost:8000`). No Android, abra o site no Chrome e selecione Instalar aplicativo ou Adicionar à tela inicial. O primeiro acesso precisa de conexão; aguarde o carregamento completo.

## Uso

- Crie um torneio, selecione quantidade de rodadas automática ou manual.
- Cadastre nome, Elo inicial opcional e turma/clube. Inscrição em lote aceita `Nome;Elo;Turma`, um jogador por linha.
- Gere a primeira rodada. A ordem inicial usa Elo decrescente; empates e jogadores sem Elo seguem a inscrição. A cor inicial pode ser sorteada.
- Lance 1–0, ½–½, 0–1 ou W.O.; folgas recebem os pontos definidos nos ajustes. Só gere a próxima rodada após concluir a atual.
- Consulte classificação, tabela cruzada e histórico. Exporte CSV ou imprima/salve em PDF usando o diálogo do navegador.
- Corrija a última rodada diretamente; para corrigir rodadas anteriores, desfaça as posteriores (seus resultados serão apagados). Pause/reative participantes entre rodadas. Inscrições tardias são permitidas entre rodadas, sem pontos retroativos; alterações de Elo inicial dos inscritos anteriores ficam bloqueadas.
- Exporte backups JSON periodicamente. A importação cria cópias como novos torneios, sem sobrescrever existentes. Os dados ficam no armazenamento local do navegador; não há sincronização entre aparelhos.

## Motor e limitações

O motor da v2.0.0 é independente, inspirado no Dutch, mas não homologado. Consulte a seção de novidades da v2.0.0 para detalhes. Sugestão de rodadas: ceil(log2(N)), limitada pela quantidade de oponentes possíveis; até 200 inscritos e 50 rodadas suíças configuradas. O modo manual continua disponível para decisões da arbitragem.

No modelo legado, BH, BH-1, BH-2, BH-M e SB usam somente adversários de partidas efetivamente jogadas. No modelo avançado, aplicam-se os ajustes descritos na seção v2.0.0. PS soma a pontuação acumulada por rodada, provisória em rodada aberta. BW conta vitórias jogadas com pretas; ARO é média dos Elos positivos dos adversários jogados e fica indisponível quando faltam ratings. V inclui W.O. mas não BYE; WIN e WON distinguem as duas definições FIDE. DE é conservador no modelo legado e ampliado no modelo 2026. O ranking Elo permanece local, não oficial. A ordem de exibição por Elo inicial e inscrição não substitui a decisão de um empate absoluto.
Referências: [Regras suíças básicas FIDE](https://handbook.fide.com/chapter/C0401202507), [sistema Dutch](https://handbook.fide.com/chapter/C0403202602), [desempates](https://handbook.fide.com/chapter/TieBreakRegulations032026).

## Arquivos

`index.html` (interface), `style.css` (layout), `engine.js` (motor), `app.js` (gerenciamento), `registry.js` (cadastro permanente e Elo local), `manifest.webmanifest` e `sw.js` (PWA), ícones e `tests/engine.test.cjs` (testes locais com Node.js).

Executar testes: `node tests/engine.test.cjs` `node tests/formats.test.cjs` `node tests/registry.test.cjs` e `node tests/categories.test.cjs` e `node tests/arbitration.test.cjs`.

## Verificação histórica da versão 1.1.0

Testes Node: 243 rodadas simuladas com 2 a 200 jogadores e casos específicos dos novos critérios, W.O., BYE, Elo ausente e compatibilidade dos modelos antigos. A interface foi exercitada em Chromium com viewport móvel de 390 px, HTML/JS/CSS carregados diretamente e armazenamento simulado (cadastro, desempates, busca, perfil, resultados, filtros, CSV e importação JSON). O servidor local foi bloqueado pelo ambiente, portanto instalação/offline e atualização real do service worker não foram validadas no navegador.

## Verificação da versão 1.2.0

Testes automatizados do motor: 243 rodadas simuladas (2 a 200 jogadores), os dez critérios de desempate e novos casos de folgas solicitadas, edição manual, inscrição tardia, restauração de solicitações, duplicatas e confrontos repetidos. Interface exercitada em Chromium com viewport móvel de 390 px e armazenamento simulado: cadastro, edição de confrontos, rejeição de duplicatas, folgas, inscrição tardia, geração da rodada seguinte, CSV e backup/importação JSON v3. A instalação e o cache offline reais não foram revalidados.

## Direção do projeto

O ChessKing é uma ferramenta de organização e arbitragem de torneios, não um aplicativo para jogar xadrez. Não está previsto cronômetro integrado.

### Primeiro roadmap — concluído

| Versão | Planejamento |
|---|---|
| 1.2.0 | Emparceiramento manual, inscrições tardias e folgas |
| 1.3.0 | Concluída — turno, returno e eliminatórias simples/dupla |
| 1.4.0 | Concluída — cadastro permanente, histórico e Elo local entre torneios |
| 1.5.0 | Concluída — categorias, premiações e relatórios personalizados |
| 1.6.0 | Concluída — central de arbitragem, conferência, ocorrências, auditoria e cadastro em lote flexível |
| 1.7.0 | Concluída — TRF16, base individual TRF26, importação suíça compatível e CSV |
| 2.0.0 | Implementado — motor suíço avançado independente, revisão de desempates e validação algorítmica; homologação e comparação com Swiss-Manager pendentes |

### Fase atual — estabilização

| Linha | Objetivo |
|---|---|
| 2.0.x | Testes práticos, correções de bugs, melhorias de usabilidade e atualização pontual da documentação/manual |

### Segundo roadmap — iniciado na v2.1.0

A aplicação disponibiliza dois modos de interface dentro da mesma aplicação:

- **Modo Simples**: interface padrão, focada em inscrições de participantes, rodadas, classificação, tabela cruzada e exportações essenciais; pensada para o uso mais comum, inclusive offline.
- **Modo Avançado**: módulos adicionais e recursos mais complexos, como cadastro permanente expandido, premiações, arbitragem, intercâmbio, documentos, equipes e estatísticas avançadas locais.

A v2.1.0 inclui o **quadro visual do torneio**: uma visão geral gráfica com rodadas, competidores e evolução do evento. Em eliminatórias, ele se comporta como chave; no suíço e no todos contra todos, como panorama visual das rodadas/confrontos.

| Versão | Planejamento |
|---|---|
| 2.1.0 | Implementada — seletor de Modo Simples/Modo Avançado, personalização básica da navegação e quadro visual do torneio (chave/panorama de rodadas) |
| 2.2.2 | Implementada — gestão local de dados, backups, prévia, duplicidades e recuperação |
| 2.3.0 | Implementada — modo telão local, quatro visualizações, exportação HTML e impressão/PDF |
| 2.4.0 | Fichas, relatórios e certificados em PDF |
| 2.5.0 | Torneios por equipes |
| 2.6.0 | Eventos com múltiplas categorias independentes |
| 2.7.0 | Estatísticas avançadas, histórico de confrontos e comparações |
| 2.8.0 | Arbitragem local avançada, conferência e auditoria |
| 3.0.0 | Consolidação do segundo roadmap, revisão geral de arquitetura, desempenho e documentação |

O roadmap é planejamento, não garantia de implementação ou homologação. As etapas 2.1.0, 2.2.2 e 2.3.0 foram implementadas; as demais continuam planejadas. Recursos que exigem internet, contas, servidor ou sincronização entre dispositivos ficam no banco de ideias futuro (após v3.0.0), sem compromisso de implementação. Consulte [ROADMAP-II.md](ROADMAP-II.md).

## Verificação da versão 1.3.0

Testes Node: 243 rodadas suíças legadas, critérios de desempate, 2.058 rodadas de turno/returno (todos os pares, cores, folgas e resultados, até 200 participantes) e 428 etapas eliminatórias (uma/duas derrotas, empate com decisão, final de reinício). Teste de interface em Chromium de 390 px com armazenamento simulado: criação dos formatos, conclusão de turno/returno e eliminatórias, classificação, ajustes e exportação/importação v4. A instalação PWA e o cache offline reais não foram revalidados. O motor suíço permanece simplificado; a homologação FIDE não foi realizada.

## Verificação da versão 1.4.0

Testes Node: suíço (243 rodadas), turno/returno (2.058 rodadas), eliminatórias (428 etapas), novo ranking local (Elo, histórico, correções, importações duplicadas, W.O., Elo ausente, vínculos e migração). Chromium com viewport de 390 px, HTML/JS/CSS injetados diretamente e armazenamento simulado: cadastro, ajuda dos cinco formatos, inscrição, lançamento de resultado, ficha e backup/importação sem duplicar Elo. A navegação por arquivo foi bloqueada pelo ambiente; instalação real, atualização de cache e offline PWA não foram validados.
