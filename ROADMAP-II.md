# ♞ ChessKing — Segundo Roadmap Oficial

**Estado atual:** Roadmap II concluído na v3.0.0. A consolidação mantém a aplicação exclusivamente local; a validação prática no dispositivo continua recomendada.

## Objetivo geral

O segundo roadmap tem como foco expandir o ChessKing sem sacrificar a praticidade do uso diário no celular.

A diretriz principal passa a ser:

> **Simples para quem precisa de pouco. Completo para quem precisa de muito.**

## Princípios do Roadmap II

- **Mobile first:** priorizar uso em celular.
- **Offline first:** o organizador deve continuar podendo trabalhar localmente e sem internet após o carregamento inicial. Nenhum serviço externo, conta, API ou banco remoto será necessário.
- **Dois modos de interface:**
  - **Modo Simples:** foco em Jogadores, Rodadas, Classificação/Tabela cruzada e exportações essenciais.
  - **Modo Avançado:** acesso aos módulos e ferramentas adicionais.
- **Mesmos dados, mesma aplicação:** não haverá duas versões separadas do ChessKing; os modos alternam a interface, não o banco.
- **Compatibilidade:** preservar backups e torneios anteriores.
- **Privacidade:** atenção especial a dados de menores em torneios escolares.

## Estrutura pretendida dos modos

### Modo Simples

Indicado para o uso cotidiano e rápido do organizador.

**Navegação principal implementada:**

- Jogadores
- Rodadas
- Classificação

**Acesso secundário:**

- Tabela cruzada e quadro visual (na Classificação)
- Ajustes (engrenagem)
- Dados e backups (em Ajustes; acesso direto quando não há competições ou eventos cadastrados)

As abas opcionais, o cadastro permanente e os atalhos podem ser ativados pelo seletor de modo. A preferência é local e independente do armazenamento dos torneios.

### Modo Avançado

Indicado para eventos maiores, torneios formais ou gestão local mais detalhada.

**Módulos implementados:**

- Cadastro permanente
- Premiações
- Arbitragem
- Intercâmbio
- Central de documentos e certificados (v2.4.0)
- Apresentação no mesmo dispositivo e exportação de arquivos (v2.3.0; rotação v2.5.0)
- Torneios por equipes (v2.5.0)
- Eventos multicategorias (v2.6.0)
- Estatísticas (v2.7.0)
- Arbitragem local avançada (v2.8.0)

## Recurso implementado na v2.1.0 — Quadro visual do torneio

A visão gráfica está disponível em **Classificação → Quadro visual** e na Tabela cruzada. Funciona nos cinco formatos, com seleção de intervalo e exportação PNG/SVG, sem depender de internet. Só mostra rodadas geradas, e as chaves eliminatórias são dinâmicas. Para imagens grandes, use intervalos menores.

### Comportamento por formato

- **Eliminatória simples/dupla:** exibição em forma de chave.
- **Sistema Suíço:** panorama por rodadas, mostrando confrontos, BYE/folgas e progresso dos jogadores.
- **Todos contra todos:** visão geral das rodadas e dos confrontos já realizados.

### Objetivos do quadro visual

- oferecer um panorama geral dos competidores;
- facilitar a leitura da progressão do torneio;
- servir como opção de visualização/exportação;
- complementar a classificação e a tabela cruzada;
- poder ser usada no modo telão local; painel remoto é apenas ideia futura.

## Modo Telão (v2.3.0)

A apresentação abre uma janela de leitura do torneio selecionado, disponível no Avançado e opcional no Simples a partir da v2.6.0. Acompanha gravações locais no mesmo navegador/perfil/origem por eventos `storage`; não sincroniza aparelhos. Confrontos, classificação, premiações (prévia se o torneio estiver em andamento) e quadro visual de até quatro rodadas. Exporta HTML estático independente e impressão/PDF via navegador. Use duas janelas no mesmo computador com monitor/projetor em modo estendido. Validação real em equipamento e cache PWA pendentes.

## Central de documentos (v2.4.0)

Disponível na aba Documentos do Avançado ou como aba opcional do Simples. Listas de inscrição e presença, fichas por mesa, relatórios de rodada, classificação e individuais, certificados de participação e premiação após a conclusão. Seleção de participantes e grupos; instituição, data, local, logotipo local e responsáveis opcionais. A prévia é de leitura; exporta HTML estático e PDF pelo diálogo de impressão do navegador. Não exige bibliotecas externas, contas ou conexão.

## Torneios por equipes e rotação automática (v2.5.0)

Área coletiva independente no Avançado (opcional no Simples), cadastro de equipes e escalações, suíço automático/manual e turno/returno, pontuação 2/1/0 por confronto e pontos de tabuleiro, classificação coletiva e individual. Telão local com rotação configurável de 5–300 segundos, seleção de telas, pausa e avanço manual. Backup completo JSON v9 inclui torneios coletivos; importação v1–v9. Integração coletiva com certificados, TRF e Elo permanente não incluída nesta etapa. Nenhum servidor.

## Estatísticas avançadas (v2.7.0)

Central local de somente leitura, disponível no Avançado e opcional no Simples. Histórico de torneios individuais concluídos deduplicado por origem; análise de uma competição individual ou coletiva, incluindo parciais. Visão geral, perfil por jogador, aproveitamento por cor, séries, adversários, confronto direto, histórico de premiações, gráfico de Elo acumulado e desempenho por grupos históricos de inscrição. CSV e impressão/PDF. O Elo e as séries seguem a ordem de armazenamento, não datas; não há mesclagem por nome nem integração de equipes ao Elo. JSON v10 permanece inalterado.

## Eventos multicategorias e navegação (v2.6.0)

O painel Eventos agrupa competições individuais e coletivas já cadastradas, mantendo seus motores e dados independentes. Oferece andamento, abertura das competições, distribuição de intervalos de mesas físicas com alertas de sobreposição, CSV da última rodada de cada competição, identificação de inscritos compartilhados (cadastro vinculado ou nomes potencialmente iguais), consolidado de premiações individuais e referência das três primeiras posições coletivas. Não altera as mesas internas, não agenda horários e não mescla classificações. O backup JSON v10 preserva os vínculos; o backup parcial de evento não permite restauração completa. Importa versões anteriores v1–v9.

Todos os módulos avançados, inclusive Eventos e o atalho do Modo Telão individual, aparecem no Modo Avançado e são opcionais no Simples. A Central de Dados e Backups fica nos Ajustes após criar uma competição ou evento; sem nenhum deles aparece na barra superior. Removidos os atalhos redundantes da área de cadastro permanente e da tela inicial. Os backups coletivos continuam incluídos no completo ou no backup de evento vinculado.

## Arbitragem local avançada (v2.8.0)

Central existente aprimorada para torneios individuais: diagnóstico de inconsistências, avisos e pendências, validação de integridade sem alterar dados, filtros por rodada, tipo, situação e busca, CSV do diagnóstico e dos registros filtrados ou completos. Rodadas conferidas são protegidas até reabertura com motivo na auditoria; correções de resultados já registrados exigem confirmação. O nome do responsável permanece opcional, e o bloqueio de avanço por conferência continua configurável. Não há autenticação nem auditoria inviolável. Proteção disponível também em Rodadas no Simples; o módulo completo permanece no Avançado. JSON v10 inalterado. A gestão coletiva conserva suas verificações anteriores.

## Consolidação (v3.0.0)

A versão conserva os formatos e regras competitivas existentes, a chave `chessking-v1`, o backup JSON v10 (importação v1–v10), os modos de interface e a Central de Dados nos Ajustes. A atualização do cache não força a troca do service worker enquanto páginas antigas estão abertas. A aplicação avisa sobre mudanças do armazenamento em outra janela; continua não havendo sincronização nem edição colaborativa. As exportações CSV compartilham a mesma proteção para textos com prefixos interpretáveis como fórmulas. O calendário fixo gera as mesmas mesas e cores com menos operações. Ajustes de layout em telas pequenas e um [guia de utilização](GUIA.md) complementam a consolidação. A homologação FIDE e a conectividade externa não fazem parte desta entrega.

## Histórico por versão

| Versão | Planejamento |
|---|---|
| **2.0.x** | Estabilização, correções e melhorias pontuais |
| **2.1.0** | Implementada — seletor de Modo Simples/Modo Avançado; personalização básica da navegação; quadro visual do torneio (chave/panorama) |
| **2.2.2** | Implementada — gestão local de dados: prévia JSON, validação, duplicidades, restauração completa e lembretes |
| **2.3.0** | Implementada — modo telão no mesmo dispositivo, quatro vistas, HTML estático e impressão/PDF (sem sincronização entre dispositivos) |
| **2.4.0** | Implementada — oito tipos de documentos, seleção individual/em lote, personalização, HTML estático e impressão/Salvar PDF pelo navegador |
| **2.5.0** | Implementada — suíço coletivo e calendário turno/returno, escalações, reservas, resultados por tabuleiro, classificação, CSV, telão coletivo e rotação automática; backups completos v9 |
| **2.6.0** | Implementada — eventos multicategorias, distribuição de mesas, alertas, consolidado de premiações, backups JSON v10 e Central nos Ajustes |
| **2.7.0** | Implementada — estatísticas avançadas, perfil, confronto direto, Elo local, grupos e exportações |
| **2.8.0** | Implementada — diagnóstico, validação de integridade, filtros, CSV e proteção de rodadas conferidas com reabertura motivada |
| **3.0.0** | Implementada — consolidação do Roadmap II: cache por versão/escopo, alerta antecipado de alteração externa, gravação idêntica sem escrita redundante, exportações CSV protegidas, calendário otimizado e guia de utilização |

## Observações

- A distribuição das funcionalidades por versão é uma proposta inicial e pode ser ajustada.
- O segundo roadmap foi iniciado na v2.1.0 e concluído na v3.0.0. As propostas experimentais v2.2.0/v2.2.1 foram descartadas; a v2.2.2 parte da v2.1.0.
- Nenhum item deste documento substitui a necessidade de testes práticos em eventos reais.
- Não implementar recursos que dependam de contas, internet durante o evento, servidor próprio ou sincronização entre dispositivos neste roadmap.

## Banco de ideias futuras (após v3.0.0)

Sem versões definidas ou compromisso de execução: ChessKing Display entre dispositivos (WebRTC ou rede local), ChessKing Live, publicação online, QR Code de acompanhamento, contas opcionais, sincronização, arbitragem colaborativa e backups remotos. A Discloud poderá ser avaliada futuramente, sem comprometer a independência do ChessKing.


A continuidade da conectividade opcional foi formalizada separadamente no [Roadmap III](ROADMAP-III.md). O Roadmap II permanece concluído na v3.0.0.
