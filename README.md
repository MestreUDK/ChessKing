# ♞ ChessKing — Gerenciador de Torneios de Xadrez

[**Acessar o ChessKing**](https://mestreudk.github.io/ChessKing/)

**Versão 3.9.10 · Live experimental · Android Host experimental, PWA offline, Desktop e Host opcional · Desenvolvido por Prof.º Vinícius de Moraes © 2026**

O ChessKing é um gerenciador de torneios escolares, amistosos e de clubes, pensado para o organizador que precisa inscrever participantes, gerar confrontos, registrar resultados e acompanhar a classificação pelo celular ou computador. O modo Local funciona diretamente no navegador, sem contas, backend, banco remoto ou dependências externas. O Host opcional usa Node.js e SQLite na rede local. Após o primeiro carregamento e armazenamento dos recursos da PWA, pode funcionar offline.

## Ambientes de trabalho

- **Local:** abra o site ou `index.html`; armazenamento e recursos offline preservados.
- **Host:** servidor opcional do mesmo repositório, com criação direta de torneios individuais e coletivos, cadastro, eventos, documentos, estatísticas, inscrições e colaboração. Distribuição portátil `ChessKing-v3.9.9-Windows-x64`, com Node.js e SQLite incorporados, acessível pela janela Desktop ou pelo navegador. Crie diretamente no Host ou importe uma competição preparada na Central de Conectividade. Consulte [Guia do Host](docs/HOST.md) e [migração](docs/HOST-INTEGRACAO.md).
- **Live:** modo experimental na PWA HTTPS, Desktop e Android Host, com autenticação do organizador, torneios online, árbitro por convite, Realtime e concorrência protegida por partida. Requer migrações 001 a 010 e Edge Function atualizada; não contém credenciais.

A v3.2.1 introduz o contrato de provedores compartilhado, já usado pelo editor Local e pelos painéis Host, árbitro e Display. Veja [protocolo](docs/PROTOCOLO.md).

O modo Simples/Avançado é independente do ambiente de trabalho. A criação direta de torneios individuais e por equipes e os primeiros módulos avançados estão disponíveis. O Desktop e a edição Android Host oferecem o Gerenciador único para operação individual e colaboração; a PWA e a edição Android Cliente permanecem independentes. Não exponha o Host à internet; use rede privada confiável, pois o HTTP da LAN não é criptografado.

## Novidades da v3.9.10 — Eventos multicategorias no ChessKing Live

- Eventos privados persistidos no Supabase, com edição de nome, vínculos e numeração geral, incluindo competições individuais e coletivas da própria conta.
- Mapa das últimas rodadas, distribuição de mesas, detecção de sobreposições, alertas de jogadores repetidos e CSV de mesas/premiações com o motor comum.
- Controle de versão e isolamento por conta. Excluir um agrupamento preserva torneios; para excluir um torneio arquivado, desvincule-o primeiro.
- Requer migração SQL 010 e nova publicação manual da Edge Function. [Instruções e homologação](docs/LIVE-MEETINGS.md).

## Novidades da v3.9.9 — Auditoria de paridade e cadastro permanente

- Cadastro permanente com editor, busca sem acentos, filtros, perfil e CSV compartilhados.
- Histórico e Elo local estimado no Live consultados sob demanda, sem alterar o Elo base nem a autoridade do servidor.
- Premiações em seção própria do Host; classificação coletiva dos árbitros Live inclui PC e PT.
- Documentos e estatísticas respeitam o projeto vinculado; abertura de estatísticas pode selecionar a competição atual.
- Sem novos SQL, Edge Functions ou workflows. [Matriz de auditoria e roteiro de homologação](docs/AUDITORIA-v3.9.9.md).

## Novidades da v3.9.8 — Classificação e premiações compartilhadas

- Classificação individual e coletiva, busca sem acentos e perfil do jogador com o mesmo componente.
- Tabela cruzada, classificação por tabuleiro e quadro visual com navegação por rodadas e exportação SVG/PNG em Local, Host e Live.
- Editor de grupos de premiação, prioridade exclusiva, colunas, filtro de premiados e CSV padronizados.
- Sem mudança de esquema SQLite/Supabase, protocolo, permissões ou workflows de compilação. Consulte [detalhes e homologação](docs/EDITOR-UNICO-v3.9.8.md).

## Novidades da v3.9.7 — Correção dos controles de resultados

- Corrige seletor DOM inválido no Host que interrompia a renderização da rodada e impedia a habilitação de Salvar.
- Filtro Somente pendentes e busca com contagem de partidas; preserva seleções não salvas e operações na fila.
- Atualiza o estado do controle antes da notificação de apresentação; revisão só é marcada como renderizada após completar o painel.
- Mantém regras de permissões, conferência, fila persistente e armazenamento. Não requer SQL ou publicação da Edge Function.
- Sem avanço de escopo: classificação, premiações e relatórios permanecem como próxima fase.

## Novidades da v3.9.6 — Criação, ajustes e equipes compartilhados

- Formulário único de criação individual ou coletiva, com sistemas válidos para a modalidade e campos condicionais.
- Ajustes comuns de regras e desempates, incluindo predefinições, ordenação, validação e proteção após o início.
- Cadastro e pesquisa de equipes, titulares e reservas, e escalação compartilhados; nomes são separados por linhas, não vírgulas.
- As regras coletivas continuam definidas na criação. Os dados e permissões continuam pertencendo ao provedor de cada torneio.
- Sem migração SQL, alteração da Edge Function ou configuração pública. [Roteiro de homologação](docs/EDITOR-UNICO-v3.9.6.md).

## Novidades da v3.9.5 — Rodadas e conferência compartilhadas

- Mesa, cores, resultado, seletor e botão Salvar usam o mesmo componente no Core, Host e Live (inclusive nos painéis convidados). O modo Local agora também exige salvamento explícito do resultado; outras seleções ficam em memória enquanto a mesma mesa e placar-base não mudarem.
- Busca por mesa/jogador sem diferença de acentos; filtros preservam seleções ainda não salvas. W.O. duplo é excluído em eliminatórias, e empate com decisão pendente não é considerado concluído.
- Limpar resultado, inverter cores e ajustar folga ficam na própria mesa, quando o organizador possui essa opção. As correções remotas continuam sujeitas às permissões, à revisão, à fila e aos comandos já existentes.
- Conferir e reabrir mostram uma prévia compartilhada das mesas, com confirmação explícita ou motivo obrigatório. Árbitro com intervalo restrito recebe indicação de que a conferência protege toda a rodada.
- Sem migração SQL, sem alteração de Edge Function ou configuração pública. [Roteiro de homologação](docs/EDITOR-UNICO-v3.9.5.md).

## Novidades da v3.9.4 — Editor comum: jogadores e inscrições

- O editor individual Local, Host e Live usa a mesma tabela de participantes, formulários de inclusão/edição, inscrição em lote e perfil do jogador, a partir do componente comum de interface.
- Pesquisa por nome, clube, categoria ou escola sem distinção de acentos, ordem por Elo/inscrição, situação e folgas identificadas; as ações respeitam a autoridade do torneio.
- Inscrições em lote com campos selecionáveis e predefinições Todos os campos, Só nomes e Nome e idade. Validação e proteção do Elo inicial preservadas.
- Live: folgas na aba de jogadores, perfil com histórico e desempates, busca de mesas e filtro de resultados pendentes. Seleções ainda não salvas permanecem visíveis e não há resultado preselecionado em mesas pendentes.
- Live: Modo Simples/Avançado usa a mesma preferência de interface dos outros editores, com módulos opcionais e acesso a ajustes, histórico, árbitros e backups.
- Sem migração SQL nem alteração na Edge Function. [Homologação do editor comum](docs/EDITOR-UNICO-v3.9.4.md).

## Novidades da v3.9.3 — Um catálogo, três modalidades de conexão

- Página inicial única na PWA HTTPS, Desktop e Android Host: todos os torneios autorizados na mesma lista, ordenados por nome, com busca e filtros comuns.
- Etiquetas Local, Host e Live: no SQLite, Host indica que a sessão está ativa e a rede local está habilitada; não cria outro torneio. Na PWA, Local permanece offline; Live usa o projeto configurado.
- Um botão + Torneio direciona para a criação individual/coletiva local ou online, preservando as validações de cada armazenamento. Live ganha seleção de rodadas automáticas/manuais e cor inicial.
- Indicadores do organizador compartilhados entre o editor local e o Live; classificação online completa com o mesmo motor de cálculo e critérios. A visão restrita de árbitro permanece protegida.
- A conta online é necessária apenas para listar/criar torneios Live; falha de rede não esconde a lista local. Convidados não recebem dados locais.
- Acesso aos módulos e dados locais por Ferramentas locais. Os editores ainda são distintos internamente; não há transferência ou sincronização automática entre autoridades.
- Sem alteração de schema nem Edge Function; mantenha migração 009 e configuração pública existente. [Roteiro de homologação](docs/GERENCIADOR-UNICO-v3.9.3.md).

## Novidades da v3.9.2 — Central de torneios e configuração da distribuição

- Central de torneios com busca, filtro Local/Host e Live, e visualização dos arquivados. Abertura direta da competição no editor apropriado, sem copiar seus dados.
- O catálogo local continua disponível sem autenticação online. O Live exige a conta ou convite habituais.
- Builds oficiais Windows e Android Host incorporam a configuração pública por Actions Variables, ou aceitam configuração pública válida já gravada no repositório. A falta de configuração interrompe a compilação antes do runtime Android.
- Sem alteração de schema Live: migração 009 e Edge Function da v3.9.1 continuam válidas.
- Consulte [configuração da distribuição e catálogo](docs/LIVE-CATALOGO.md).

## Novidades da v3.9.1 — Live e consistência do suíço

- Configuração pública única do Live em `modules/live/project-config.js` (PWA, Android e Desktop).
- Exclusão definitiva de torneios online arquivados, exclusiva do organizador, com confirmação e revisão protegida. Requer migração 009.
- Motor suíço compartilhado conclui torneios quando todos os confrontos possíveis foram disputados, mesmo antes do limite configurado.
- Consulte [configuração e próximos passos](docs/LIVE-UNIFICACAO.md).

## Novidades da v3.9.0 — Live integrado ao Desktop e Android Host

- Botão Live no Gerenciador SQLite, acesso pelo menu nativo e retorno ao Local/Host sem trocar a autoridade dos torneios.
- Mesma interface web e mesmo protocolo/schema 008; conexão HTTPS e Realtime limitados ao Live, links públicos de convite e Display, importação, exportação e impressão nativas.
- Sem nova migração SQL ou implantação da Edge Function. Builds Windows e Android somente manuais; homologação física pendente. Consulte [guia de integração](docs/LIVE-NATIVO.md).

## Novidades da v3.8.3 — relatórios e cadastro permanente Live

- Premiação por grupos, colunas, CSV, TRF16/26, documentos e estatísticas pelo motor compartilhado.
- Cadastro privado do organizador, com inscrição e vínculo verificados no servidor.
- Migração 008 e Edge Function manual. Ver [Relatórios Live](docs/LIVE-REPORTS.md).

## Novidades da v3.8.2 — arbitragem Live

- Privilégios granulares, seleção coletiva, intervalo de mesas e edição de convites.
- Convites por link, QR e código CK temporário; ocorrências e auditoria.
- Aplicar migração 007, verificar e publicar Edge Function manualmente. Consulte [Arbitragem Live](docs/LIVE-ARBITRATION.md).

## Novidades da v3.8.1 — administração de torneios Live

- Ajustes individuais, disponibilidade e folgas, emparceiramento manual, conferência, histórico e correções.
- Escalações e correções coletivas; proteção por revisão e fila de comandos.
- Sem nova migração SQL ou publicação da Edge Function; schema 6 permanece.
- Consulte [Live — gestão avançada](docs/LIVE-ADVANCED.md).

## Novidades da v3.8.0 — dados e primeiros recursos de paridade Live

- Backup JSON por torneio, classificação e mesas atuais em CSV, importação como nova cópia com validação no servidor.
- Arquivamento reversível no catálogo, sem expurgo ou mudança de permissões.
- Edição de participantes, inscrições em lote, ativação/pausa e exclusão conforme regras do motor; edição e exclusão de equipes antes do início.
- [Implantação e homologação](docs/LIVE-DATA.md). Builds nativos manuais; paridade Live ainda em andamento.

## Novidades da v3.7.0 — ChessKing Display online

- Compartilhamento opcional de mesas, resultados e classificação por link e QR Code, sem conta e sem permissão de edição.
- Link de alta entropia, validade de 7 dias, rotação e revogação pelo organizador; armazenado somente como hash.
- Tela cheia, alternância automática entre mesas e classificação, atualização automática por consulta a cada 5 segundos com recuperação de conexão.
- [Implantação e homologação](docs/LIVE-DISPLAY.md). Builds nativos continuam manuais.

## Novidades da v3.6.3 — desempenho e convites

- Realtime dispara leitura autenticada direta, sem consulta intermediária de revisão; eventos recebidos durante uma leitura são preservados.
- Atualização das mesas não editadas sem fechar o seletor ativo, consulta de recuperação em 2,5 segundos quando o Realtime não está disponível.
- Identidade de árbitro lembrada no navegador compatível após ingresso, com renovação coordenada entre abas; organizador mantém sessão por aba.
- Novo convite do organizador pode substituir vínculo do mesmo árbitro; revoga o anterior. Convites usados por outra identidade não são reativados.
- [Instalação e homologação](docs/LIVE-363.md). Builds Windows e Android continuam manuais.

## Novidades da v3.6.2 — sincronização Live

- Supabase Realtime com sinal mínimo de revisão, isolado por RLS; atualização automática e consultas de recuperação em caso de falha.
- Resultados em partidas independentes podem ser confirmados mesmo com revisão global antiga; alterações estruturais ou na mesma partida exigem conferência.
- Fila local persistente por projeto, identidade e torneio, com reenvio do mesmo identificador e recibo; conflitos não são reenviados automaticamente.
- Seleções de placar mantidas durante atualizações remotas, indicador de conexão e recuperação ao voltar à rede.
- [Implantação da migração 003 e roteiro de testes](docs/LIVE-SYNC.md). Builds nativos continuam exclusivamente manuais.

## Novidades da v3.6.1 — Live experimental

- Nova página Live na PWA com identidade ChessKing: autenticação, criação individual/coletiva, participantes, rodadas, resultados e classificação.
- Edge Function autenticada, usando o mesmo motor do Host; cliente não escreve snapshots.
- Convite de uso único de alta entropia, validade de 24 horas, revogação e árbitro que pode lançar apenas resultados pendentes.
- Revisão global e recibos, atualização manual; Realtime, fila persistente, códigos curtos/QR, permissões refinadas e Display online ainda pendentes.
- Workflow de deploy exclusivamente manual. [Implantação e testes](docs/LIVE-EXPERIMENTAL.md). Local, Host e interfaces nativas permanecem independentes; não é necessário compilar.

## Novidades da v3.6.0 — fundação ChessKing Live

A v3.5.11 foi homologada pelo mantenedor no Android e Desktop. A nova fase adiciona:

- Migração PostgreSQL isolada no Supabase, RLS e permissões explícitas.
- Autenticação do organizador via Supabase Auth, leitura restrita ao proprietário e nenhuma escrita direta pelo cliente.
- Funções transacionais de criação, revisão, recibos idempotentes e histórico de comandos, acessíveis apenas ao futuro backend confiável.
- Orquestração de comandos reutilizando o motor ChessKing, sem servidor Live publicado nesta etapa.
- Teste automatizado adicional de PostgreSQL descartável no GitHub Actions; nenhuma compilação automática.
- [Configuração do Supabase e homologação da fundação](docs/LIVE-SUPABASE.md).

Local e Host continuam independentes. A criação de sessões remotas pela interface, convites, autenticação de árbitros, sincronização e Display online ficam nas próximas versões.

## Novidades da v3.5.11 — consolidação Final Pré-Live

- Numeração automática de mesas em eventos, calculada no catálogo transacional, com acesso ao torneio vinculado e impressão por evento.
- CSV e tabelas cruzadas compartilhados, com números em formato PT-BR e proteção contra fórmulas em campos de texto.
- Classificação, rodadas e eventos com impressão/PDF e estilo de papel compartilhado; lembrete de backup geral não bloqueante com confirmação manual do arquivo salvo.
- Verificação de conferência de todas as rodadas para liberar a próxima; motor de comandos do Host extraído para módulo compartilhável, sem dependência de SQLite ou transporte.
- Contrato de comandos e namespace reservado para a futura fila Live, separado da LAN. Nenhuma integração remota ou mudança de banco nesta versão.
- Compilações Android e Windows permanecem exclusivamente manuais; testes continuam automáticos. [Roteiro de homologação final](docs/HOMOLOGACAO-v3.5.11.md).

## Novidades da v3.5.10 — auditoria de paridade

- Métricas individuais, exportação da lista de jogadores e CSV detalhado da rodada usam funções compartilhadas com a PWA.
- Classificação individual nas competições por equipes, inclusive por tabuleiro e CSV; CSV coletivo completo.
- Correção de resultados coletivos históricos em calendário fixo, retirada de resultado atual e desfazer última rodada, com confirmação, revisão e auditoria.
- Atalhos contextuais sem duplicação na mesma tela; rótulo Equipes no torneio coletivo e geração de rodada bloqueada quando não permitida.
- [Auditoria funcional e roteiro de aceite](docs/AUDITORIA-PARIDADE-v3.5.10.md). A paridade visual/física e a migração para um único editor ainda requerem homologação; Live não foi iniciado.

## Novidades da v3.5.9 — revisão visual e gestão do acervo
- Modo Simples do Gerenciador com as três abas principais no estilo da PWA (realce verde inferior), um único Ajustes, tema pelo ícone compacto e indicador de rede sem faixa duplicada no modo offline sem pendências. Ferramentas administrativas estão em Ajustes; o seletor inclui Gerenciar torneios para consultar arquivados. O modo Avançado mantém atalhos opcionais.
- Cartões do torneio usam jogadores ativos, rodadas concluídas, total histórico de partidas concluídas e pendências da última rodada, com cálculo pelo motor oficial. Equipes usam métricas coletivas equivalentes. Participantes e resumo de ajustes têm estrutura mais próxima da PWA; os formulários administrativos continuam protegidos por diálogo e revisão.
- Android reúne rede, conexão, impressão, recarga, retorno ao início e dados antigos em menu nativo compacto.
- Encerrar, arquivar, retirar do arquivo e excluir estão em Ajustes → Gerenciar torneio. Excluir exige digitar EXCLUIR; bloqueia revisão desatualizada, fila do organizador, sessão com acessos colaborativos e vínculos de eventos. Remoção transacional do torneio e de seus registros operacionais; cadastro permanente e outros eventos preservados. Rating recalculado, backups externos não alterados. IDs de criação/transferência excluídos ficam reservados contra reenvio acidental.
- Corrigida recuperação da fila que referenciava variáveis de arquivamento inexistentes. O Supabase permanece não configurado. Compilações Windows/Android continuam manuais.
- Revisão baseada nas capturas enviadas pelo mantenedor; teste visual/físico da v3.5.9 ainda necessário.

## Novidades da v3.5.8 — consolidação pré-Live (candidata)
- Arquivar e retirar do arquivo torneios encerrados no gerenciador Android/Windows. Filtro de torneios arquivados, sem exclusão de dados nem reativação de acessos; histórico, cadastro, rating, eventos e exportações preservados.
- Exportação CSV do histórico administrativo com busca por ação/responsável/detalhe, sem limite da página de 100 registros (limite de 10 mil linhas e 8 MiB; refine os filtros quando necessário).
- Exportação CSV do diagnóstico filtrado e das ocorrências internas conforme filtro de situação. Exportações somente pelo organizador.
- Proteção de seleção de resultados e fila antes de encerrar a sessão; ao bloquear a abertura de um relatório Android por seleção pendente, volta à rodada atual.
- Migração SQLite aditiva; runtime, assinatura e compilação manual mantidos. A PWA continua offline; Live/Supabase ainda não foi ativado.
- Homologação física da paridade pendente de aceite do mantenedor. Consulte [roteiro de homologação](docs/HOMOLOGACAO-v3.5.8.md).

## Novidades da v3.5.7 — módulos complementares e exportações
- Histórico coletivo com confrontos, folgas, placares por equipe e tabuleiros, sem desmontar a rodada atual. Classificação coletiva com PC, PT, vitórias, empates, derrotas, Buchholz e folgas.
- Cadastro permanente: filtros de situação e exportação CSV do recorte. Premiação: CSV do recorte, critérios de desempate em colunas próprias e situação do participante.
- Eventos multicategorias: backup JSON isolado das competições vinculadas, CSV de mesas e premiações.
- Exportações do organizador instalado: SVG/PNG do quadro visual, TRF, QR Code PNG, documentos HTML, estatísticas CSV e telão HTML. Arquivos gerados no navegador passam por transferência privada de até 8 MiB, expiração em 60 segundos, validação de nome/tipo, sem gravação no SQLite. Backups JSON continuam no canal próprio.
- Impressão de relatórios pelo diálogo nativo no Android, sem ponte JavaScript de dados; navegação de volta ao gerenciador. Não descarta seleção de placar não salva ao abrir relatórios no Android.
- Mantidos runtime, chave de cache, assinatura já configurada, workflows manuais e esquema SQLite. Testes Node/HTTP executados; APK/Windows, impressão, seletor de destino e renderização real de PNG exigem homologação.
- Política de arquivo e auditoria de paridade previstas para a v3.5.8; exclusão definitiva e restauração integral automática do Host não implementadas. Live ainda não ativado.

## Novidades da v3.5.6 — rodadas, classificação e arbitragem
- Consulta de rodadas individuais anteriores na aba Rodadas, com mesas, folgas, avanços, avisos e conferência. O editor da rodada atual mantém os controles e seleções locais; correções históricas continuam submetidas às regras do servidor.
- Pesquisa na classificação e tabela cruzada em tela, com o mesmo modelo da PWA e CSV existente.
- Quadro visual compartilhado com a PWA, com intervalos de rodadas, paginação e rolagem; não projeta confrontos ainda não gerados.
- Diagnóstico administrativo de arbitragem com totais e filtros de tipo, rodada e texto, sem alteração de dados.
- Premiações: filtros por grupo/premiados, indicação de prévia ou resultado final, edição da ordem dos grupos e colunas dos relatórios em Ajustes.
- Runtime, banco, assinatura e workflows manuais preservados. Testes Node/HTTP executados; homologação visual e física ainda pendente.
- Exportações PNG/SVG, impressão e demais módulos serão revisados na v3.5.7, bem como a navegação histórica coletiva.

## Novidades da v3.5.5 — interface e participantes

- Gerenciador Android Host e Desktop com estrutura visual baseada na PWA, paleta em arquivo CSS compartilhado, seletor de torneio, métricas e três abas essenciais separadas das ferramentas.
- Preferências Simples/Avançado personalizáveis: cadastro, eventos, arbitragem, premiação e atalhos de intercâmbio, documentos, telão, estatísticas e conectividade. Ajustes, dados, colaboração e fila permanecem disponíveis.
- Nome do jogador abre perfil com histórico, posição, pontos, desempenho e desempates; cálculo compartilhado com o Core. Cadastro permanente abre perfil com histórico e rating local.
- Editar nome, clube, categoria, escola e idade após o início; Elo inicial, exclusão, IDs e resultados protegidos. Folga individual na tabela, além do editor coletivo.
- Testes automatizados e verificação funcional por HTTP; validação visual e física ainda pendentes. A paridade completa de rodadas/relatórios seguirá nas próximas versões. Veja [plano de paridade](docs/PARIDADE-UNIFICACAO.md).

## Novidades da v3.5.4 — início da paridade PWA / Android / Desktop

- Pausar e reativar participante diretamente na tabela, com regra compartilhada e gravação transacional no Host.
- A ação preserva resultados, limpa folga pendente ao pausar e respeita o bloqueio de rodada aberta e de formato fixo iniciado.
- A paridade completa de recursos e aparência ainda está em andamento; Live aguardará o aceite. Consulte [inventário e plano de paridade](docs/PARIDADE-UNIFICACAO.md).

## Novidades da v3.5.3 — Android unificado
- Gerenciador SQLite abre por padrão na edição Host, inclusive sem Wi-Fi ou internet.
- Rede LAN opcional: alternância conserva o banco existente e os convites.
- Dados antigos: prévia, mesclagem sem sobrescrever e exportação do snapshot anterior.
- Cliente LAN separado, impressão de relatórios e recuperação Local ao falhar a ativação de rede.
- Runtime e chave de cache preservados; variante Cliente continua com Local clássico.
- Unificação validada pelo mantenedor. Antes do Live, etapa de paridade funcional e visual.

## Novidades da v3.5.2 — Host no Android (histórico)

- Opção **Hospedar neste celular** no menu Host. Runtime Node 24.24.0 compilado do código-fonte upstream para Android e incorporado ao APK assinado; motor, servidor HTTP e banco relacional iguais aos do Desktop.
- Painel do organizador em loopback com credencial aleatória privada; colaboração vinculada a um IPv4 privado escolhido (porta 8081). Convites, permissões, placares, fila, auditoria e visualização reutilizam o Host existente.
- Base relacional privada e persistente. Importação JSON/TRF pelo seletor, exportação JSON/CSV pelo seletor Android; exportação de blobs, impressão e migração direta do Local clássico ainda pendentes.
- Servidor experimental em primeiro plano; mantenha o app aberto, sem suspender o dispositivo. Não há serviço Android persistente em segundo plano nesta etapa.
- Workflow manual com opção incluir_host (ARM64, x86_64 também se testar_emulador). A primeira compilação do runtime é demorada; builds seguintes podem usar cache. O APK cliente continua disponível desmarcando a opção.
- Testes de servidor e isolamentos executados no ambiente Node; cross-build, execução real Android, hotspot, persistência e paridade física ainda requerem aceite. Não considerar o Host móvel consolidado antes dessa validação. Windows v3.4.4 continua estável.

## Novidades da v3.5.1 — Cliente Host Android

- Acesso integrado ao Host existente como árbitro, espectador ou telão, por endereço IPv4 privado ou convite completo.
- Painéis do Host servidos pelo próprio computador, com as mesmas permissões, revisões, fila, resultados e atualização por eventos.
- Botão Local retorna ao Core sem destruir a sessão LAN em memória; a aplicação continua offline quando não conectada.
- WebView remota separada, sem a ponte nativa do SQLite ou de arquivos; HTTP restrito na interface a um Host privado escolhido pelo usuário, sem criptografia.
- Hospedar o servidor e executar o Gerenciador relacional no próprio Android ainda depende do runtime. Não há Live/Supabase nesta etapa. Windows v3.4.4 continua sendo a distribuição estável.
- Compilação Windows e Android manual; somente testes automáticos no push. A assinatura Android é reutilizada.

## Novidades da v3.5.0 — Android experimental

- APK independente com recursos do Core Local empacotados, SQLite nativo do Android e seleção de arquivos do sistema.
- Não precisa de servidor, internet ou conta. Backup JSON e transferências permanecem compatíveis com o Core/Host, sem sincronização automática.
- Exportação pelo seletor de destino Android, impressão/PDF pelo sistema e páginas auxiliares no aplicativo.
- O APK usa a interface Local clássica compartilhada nesta primeira fase. Host LAN no telefone e o Gerenciador unificado ainda não foram portados, e Live permanece planejado.
- Workflow manual para APK debug ou assinado com chave do mantenedor e testes instrumentados opcionais. [Guia Android](docs/ANDROID.md).
- Windows 3.4.4 permanece como distribuição estável já validada; o repositório compartilhado passa a indicar 3.5.0.

## Novidades da v3.4.4 — revisão final do Desktop

- Seleção coletiva das permissões disponíveis ao criar ou editar convites de árbitros, respeitando o tipo de competição e o escopo de mesas.
- Validação do empacotamento Windows por identificadores de controles, independente do texto da interface.
- Nova versão de distribuição para publicar os ajustes sem sobrescrever a Release v3.4.3. Nenhuma alteração nas regras do torneio ou no banco de dados.

## Novidades da v3.4.3 — Gerenciador unificado

- O Desktop abre o Gerenciador SQLite, sem exigir internet ou rede de colaboração. Ative/desative a LAN no menu ChessKing; o mesmo torneio e a aba selecionada são restaurados, sem exportações intermediárias.
- Modo Simples/Avançado, filtros de torneios, participantes, mesas e partidas pendentes. Fila e colaboração continuam acessíveis nos dois modos.
- Dados e relatórios → Importar competições: migração direta do Local clássico do mesmo perfil, backup JSON e TRF (participantes ou histórico suíço compatível), todos com prévia e recibos. O original não é apagado e sessões existentes não são sobrescritas.
- Vincule/desvincule inscrições de um cadastro permanente, mesmo depois do início, com confirmação e auditoria; nome, Elo inicial, emparceiramento e resultados são preservados.
- O Local clássico continua acessível no menu e em Dados e relatórios para migração/recuperação. A PWA pública continua sem backend. Não há sincronização automática com o site, nem exclusão destrutiva de sessões.
- Guia de aceite: [Paridade](docs/PARIDADE.md). Validar o Windows antes do Android.

## Novidades da v3.4.2 — consolidação de paridade

- Ajustes individuais no Host (regras, critérios e modelo de desempate, K, folga, conferência obrigatória), com validação compartilhada com o Core.
- Histórico de rodadas, correção anterior em RR/RR2, reabertura de conferências, retirada de resultado, inversão de cores e desfazer última rodada protegidos por revisão.
- Classificação detalhada, colunas de premiação, edição de categoria/escola/idade após o início, tabela cruzada, TRF e telão reutilizando módulos do Local.
- O Host funciona também sem rede externa. O Local clássico mantém seus dados separados; não há migração ou sincronização automática.
- Antes do Android, validar a [matriz de paridade](docs/PARIDADE.md). Permanecem diferenças e a validação Windows deve ser realizada pelo mantenedor.

## Novidades da v3.4.1 — instalação e distribuição Windows

- O workflow gera dois artifacts: a edição portátil (Windows-x64) e o instalador (Setup-x64). A versão instalada abre um único ChessKing.exe, com atalhos no menu Iniciar e opcionalmente na área de trabalho.
- Instalação por usuário, sem exigir privilégios administrativos. Os arquivos do programa ficam em %LOCALAPPDATA%/Programs/ChessKing; os torneios e o perfil do modo Local ficam em %LOCALAPPDATA%/ChessKing/data, fora da pasta do programa. Instalar por cima ou desinstalar não remove essa pasta de dados.
- A edição portátil continua mantendo os dados ao lado do executável e inclui o lançador antigo como alternativa. Não há sincronização automática entre edições.
- Ícone do ChessKing no executável e instalador, metadados de versão e SHA-256 do instalador. A assinatura digital ainda não foi implementada.
- Execute manualmente o workflow com preparar_release ativado para criar um rascunho de Release com o instalador, ZIP portátil e checksums. Revise e publique pelo GitHub; nenhuma release existente é sobrescrita.

Consulte o [guia Desktop](docs/DESKTOP.md) para migração e testes.

## Novidades da v3.4.0 — ChessKing Desktop Windows

- Abra **ChessKing.exe** para usar Local e Host na mesma janela de aplicativo, sem abrir o navegador padrão. A versão usa Electron com o servidor Node/SQLite incorporado e mantém o mesmo Core.
- Na v3.4.0, o Desktop abria o modo Local; a partir da v3.4.3, abre o Gerenciador (Ctrl+1), e o Local clássico é acessível por Ctrl+2. Habilite a rede privada explicitamente pelo menu quando precisar de árbitros ou espectadores; a rede começa desligada a cada inicialização.
- Documentos, estatísticas e telão Local abrem em janelas próprias. O menu Documento permite impressão e exportação da página atual para PDF. Use os botões habituais para exportar backups/CSV/HTML.
- O servidor é encerrado junto com o aplicativo, inclusive quando o processo pai perde o canal IPC. O Desktop mantém a porta administrativa 8080 fixa (para preservar o armazenamento do Local) e a rede opcional na 8081. Não reutiliza servidores alheios; encerre o Host antigo antes de abrir o Desktop.
- O pacote inclui ChessKing-Host.exe como alternativa de terminal/navegador. O Electron aumenta o tamanho do ZIP, mas não exige instalação separada. O executável ainda é portátil e sem assinatura digital; instalador e Releases são a próxima etapa.
- O perfil Local é independente do navegador anterior: exporte um backup JSON no navegador e importe na Central de Dados do Desktop. O banco Host continua em data/chessking-host.db; preserve a pasta data inteira com todos os processos fechados, inclusive data/desktop-profile.

Consulte o [guia Desktop](docs/DESKTOP.md) para instalação, migração e roteiro de validação.

## Novidades da v3.3.2 — consolidação e recuperação

- Em Dados e relatórios, importe backups JSON do ChessKing Local ou Host (até 32 MiB, 200 competições e 5.000 cadastros por arquivo). A prévia informa inclusões, duplicidades e conflitos. Mesclar preserva competições existentes; Criar cópias é explícito. O catálogo isola conflitos de identidade de cadastro e remapeia referências de eventos. O recibo transacional confirma a importação mesmo após uma falha de rede.
- O pacote JSON recupera competições, resultados, cadastros e eventos em um Host vazio ou adiciona registros ausentes a um Host existente. As sessões importadas são novas, ativas, sem credenciais. Não restaura convites, recibos antigos ou estados de sessão; a recuperação integral exige a cópia da pasta data com o servidor desligado. Não há substituição destrutiva de dados.
- Documentos coletivos nos modos Local e Host: inscrições, presença, fichas por tabuleiro, relatórios, certificados de equipes e classificação; emissão após conclusão para certificados, com impressão/PDF via navegador.
- No Host, disponibilidade, folgas solicitadas, pontos da folga e emparceiramento manual suíço, inclusive edição de confrontos individuais pendentes (sem resultado e sem conferência). Escalações e alterações do emparceiramento invalidam revisões antigas; árbitros não recebem permissão administrativa.

A operação de integração não sincroniza dois bancos em paralelo. Após importar, escolha apenas um ambiente como autoridade. Transferências v1 e retornos existentes continuam funcionando. Ainda não há edição arbitrária de rodadas históricas, substituição integral destrutiva nem paridade de todos os ajustes avançados. A janela desktop própria chegou na v3.4.0.

## Novidades da v3.3.1 — módulos avançados no Host

- Crie equipes diretamente e defina titulares, reservas e escalações antes de resultados.
- Cadastro permanente do Host com Elo local, inscrição vinculada e arquivamento. Inscrições anteriores mantêm seus dados históricos.
- Agrupe sessões em eventos multicategorias, detecte coincidências de jogadores e sobreposição de mesas, exporte mapa CSV e consulte premiações.
- Configure grupos de premiação e abra a Central de Documentos de competições individuais. Estatísticas avançadas usam os dados confirmados do SQLite, inclusive recortes de equipes.
- Baixe backup geral JSON v10 pela aba Dados e relatórios. É uma cópia portável de competições, cadastros e eventos, não um backup integral de credenciais, auditoria ou filas do Host. Para recuperação integral, copie a pasta data com o servidor desligado.

O catálogo do Host é independente do Local. Eventos agrupam sessões com mapa de mesas indicativo; não mudam a numeração de mesas usada nos convites.

## Criar um torneio individual no Host

1. Abra ChessKing.exe e escolha Modo Host no menu; ative a rede se precisar de colaboração. Como alternativa, ChessKing-Host.exe mantém os modos 1 e 2 no terminal.
2. Em Torneios, escolha **Novo torneio**, configure nome, sistema, rodadas e cores.
3. Em Inscrições, adicione jogadores individualmente ou em lote. Antes da primeira rodada você pode editar ou remover inscritos. No suíço, inscrições tardias são permitidas entre rodadas conforme as regras do motor.
4. Gere a rodada e lance os resultados; use as abas Colaboração e Árbitros para compartilhar convites e acompanhamento.
5. Exporte backup JSON ou CSV a qualquer momento. Torneios criados no Host não possuem um envio original do modo Local.

O botão Local abre o Core completo no próprio servidor, em /local/. Os torneios desse navegador e os torneios do SQLite continuam armazenados separadamente. Os dados do GitHub Pages permanecem no endereço original; o botão Host da PWA abre a porta padrão 8080 (servidor deve estar em execução). Para migrar, use o backup ou a transferência existente. O Local pode funcionar offline após o cache dos recursos. A consolidação da integração segue no roadmap.

## Funcionalidades

### Modos de interface

- **Modo Simples (padrão):** Jogadores, Rodadas e Classificação. Ajustes concentram a Central de Dados e Backups; quando não há competições nem eventos cadastrados, a Central aparece diretamente na barra superior. A tabela cruzada e o quadro visual ficam na Classificação.
- **Modo Avançado:** cadastro permanente, premiações, arbitragem, documentos, intercâmbio, equipes, eventos multicategorias, estatísticas, Modo Telão, Conectividade e demais ferramentas.
- Personalize as abas e os atalhos adicionais do Modo Simples pelo seletor de modo. Alternar a interface não modifica os dados nem as regras do torneio.

### Sistemas de competição

| Sistema | Funcionamento |
|---|---|
| Suíço | Confrontos entre jogadores com pontuação semelhante; número de rodadas configurável; emparceiramento automático ou manual, inscrições tardias e folgas solicitadas. |
| Todos contra todos — turno único | Cada jogador enfrenta os demais uma vez, com calendário circular. |
| Todos contra todos — turno e returno | Repete os confrontos com cores invertidas. |
| Eliminatória simples | Uma derrota elimina; confrontos gerados dinamicamente. |
| Eliminatória dupla | Duas derrotas eliminam; grupos de invictos e de uma derrota, com possível final de reinício. |

Nos formatos de calendário fixo e eliminatórios, a lista de participantes fica fixa após o início. Empates eliminatórios exigem indicar o classificado após o desempate definido pelo regulamento. O quadro não inventa confrontos futuros.

### Inscrições e gerenciamento

- Cadastro individual ou em lote, com nome obrigatório e Elo, turma/clube, categoria, escola e idade opcionais.
- Cadastro permanente, vínculos explícitos por identidade, histórico de torneios e ranking Elo local (não oficial).
- Geração de rodadas, resultados, W.O., folgas e conferência de confrontos; diagnóstico de duplicidades e ausências na edição manual.
- Classificação, tabela cruzada, ficha individual e 12 critérios de desempate configuráveis: BH, BH-1, BH-2, BH-M, SB, V, WIN, WON, DE, PS, BW e ARO.
- Premiações por grupo, categoria, escola, turma/clube ou faixa etária, acumuláveis ou exclusivas.
- Arbitragem local: conferência de rodadas, ocorrências e auditoria; identificação do responsável opcional.
- Correção de resultados históricos sem apagar rodadas posteriores nos formatos todos contra todos. Nos formatos dinâmicos, desfaça as etapas posteriores antes de corrigir resultados que possam alterar os confrontos.

### Apresentação e compartilhamento

- Quadro visual das rodadas geradas, com intervalo selecionável e exportação PNG/SVG. Eliminatórias apresentam as trajetórias efetivas dos competidores.
- Modo Telão (Avançado ou habilitado no Simples) com confrontos, classificação, premiações e quadro visual, em janela separada no mesmo navegador/perfil/origem. A apresentação acompanha os dados salvos; em outro dispositivo não há sincronização.
- Para projetar em uma segunda tela, use o modo estendido do computador, mova a janela de apresentação e ative a tela cheia. No celular, o espelhamento comum mostra a própria tela do aparelho.
- Exportação estática em HTML, CSV e impressão/PDF conforme a ferramenta. Arquivos compartilhados não se atualizam automaticamente.

### Torneios por equipes — v2.5.0

No Modo Avançado, abra **Equipes** (também disponível como opção no Simples). Crie uma competição coletiva independente, escolha suíço, turno único ou turno e returno, com 1–12 tabuleiros por confronto. Cadastre até 64 equipes, com capitão opcional, titulares e reservas (até 32 integrantes por equipe). Os primeiros nomes definem a escalação padrão; ajuste a escalação por confronto antes de registrar resultados. O elenco fica fixo depois do início. Homônimos têm IDs distintos; confira a inscrição de cada pessoa.

- Emparceiramento suíço coletivo independente, por proximidade de pontos, sem repetir adversários ou folgas; permite montagem manual. Calendário circular nos formatos fixos. As cores alternam por tabuleiro, com a equipe A de brancas no primeiro. O motor não é homologado.
- Vitória/empate/derrota coletiva: 2/1/0 pontos de confronto (PC). Pontos de tabuleiro (PT) vêm dos resultados individuais, incluindo W.O.; se todos os tabuleiros terminarem 0–0, o confronto é considerado empate. Folga suíça vale 2 PC e 0 PT; folga de calendário vale zero. PC só são atribuídos após concluir todos os tabuleiros; PT parciais são provisórios.
- Classificação por PC, PT, vitórias e soma dos PC dos adversários (BH local). Empates absolutos compartilham posição. Pontuação individual e por ordem de tabuleiro, CSV e impressão. A área coletiva possui seu próprio telão (confrontos, classificação e pontuação individual).
- Os dados coletivos integram o backup **completo** JSON v10; os backups individuais continuam separados. Não há integração do Elo permanente, TRF, premiações ou certificados dos torneios individuais com os coletivos nesta versão. Não há eliminatórias coletivas.

### Rotação automática no Modo Telão — v2.5.0

Abra **Rotação automática**, marque duas ou mais visualizações e defina o intervalo de 5 a 300 segundos (15 por padrão). Clique em Iniciar; é possível pausar ou avançar uma tela manualmente. A seleção e a rotação ficam na janela de apresentação e não alteram os dados do torneio. O HTML exportado continua sendo uma captura estática da visualização atual. Navegadores podem suspender temporizadores de abas em segundo plano; mantenha o telão visível. Nenhuma sincronização entre aparelhos.

### Central de documentos — v2.4.0

Acesse **Modo Avançado → Documentos → Abrir central de documentos**. A aba pode ser habilitada no Modo Simples pelo seletor de interface. Os documentos são preparados a partir do torneio salvo no navegador, sem alterar seus resultados.

| Documento | Conteúdo |
|---|---|
| Lista de inscrições | Número, nome e situação; turma/clube e Elo inicial opcionais. |
| Lista de presença | Lista de participantes com espaço para presença ou assinatura. |
| Fichas de resultados | Uma ficha por mesa da rodada escolhida, com nomes, cores, opções de resultado e espaços para assinatura. Folgas não geram fichas de partida. |
| Relatório da rodada | Confrontos, resultados, folgas e pendências da rodada selecionada. |
| Relatório de classificação | Pontuação, posição, desempates e situação eliminatória quando aplicável. |
| Relatório individual | Posição de exibição, pontos e histórico de confrontos por participante. |
| Certificado de participação | Emissão individual ou em lote após concluir o torneio. Selecione quem efetivamente participou. |
| Certificado de premiação | Um certificado por premiação atribuída, filtrável por grupo e participante, após concluir o torneio. |

Personalize instituição, local, data/período, logotipo (PNG/JPEG/WebP até 2 MiB), nomes e funções dos responsáveis. Os campos são opcionais; a personalização vale para a janela aberta e não entra no backup. As assinaturas são espaços e identificação textual, não assinaturas digitais. A prévia permite conferir o documento antes da emissão. Use **Imprimir / Salvar PDF** para o PDF pelo diálogo do navegador (A4 paisagem nos certificados, retrato nos demais) ou **Baixar HTML** para um arquivo independente e estático. A disponibilidade de salvar PDF depende do navegador e do sistema. Confira a paginação antes de imprimir e, se necessário, habilite os gráficos de fundo para incluir o logotipo.

### Eventos multicategorias — v2.6.0

No **Modo Avançado → Eventos**, crie um evento e vincule competições individuais e coletivas já cadastradas. O evento é um agrupamento local, não um novo formato de emparceiramento. Cada competição mantém inscrições, formato, rodadas, pontuações e critérios próprios. É possível abrir diretamente cada competição e voltar ao painel de eventos.

- Painel de andamento com competições a iniciar, em andamento e concluídas; quantidade de participantes/equipes e rodadas concluídas.
- Distribuição automática ou manual dos intervalos de mesas físicas, com aviso de sobreposição e CSV da última rodada gerada de cada competição (número geral e número interno). A distribuição não muda a numeração interna, fichas ou telões dos torneios; confira os intervalos após novas inscrições. Folgas não ocupam mesas físicas.
- Identificação de inscritos compartilhados por vínculo de cadastro permanente e possíveis homônimos por nome normalizado. São alertas de conferência, não um controle de horários.
- Consolidado de premiações individuais configuradas e referência das três primeiras posições coletivas, com distinção entre prévia e final. CSV e impressão pelo navegador. Não há classificação geral única entre categorias independentes.
- Backup JSON do evento e das competições vinculadas na Central de Dados e Backups. Importação aditiva preserva os vínculos; excluir o agrupamento não exclui os torneios. Excluir uma competição remove seu vínculo nos eventos. Uma competição pode ser referenciada por mais de um evento.

### Estatísticas avançadas — v2.7.0

No **Modo Avançado → Estatísticas** (opcional no Simples), abra a central de consulta dos dados salvos. Escolha o histórico geral de torneios individuais concluídos ou uma competição individual/coletiva específica, inclusive em andamento.

- **Visão geral:** número de competições, jogadores, partidas e empates; desempenho por pontos jogados, vitórias, empates, derrotas e aproveitamento.
- **Perfil individual:** desempenho por cor, séries de vitórias e invencibilidade, adversários mais enfrentados, histórico de partidas e torneios, premiações configuradas em torneios individuais concluídos e gráfico do Elo local acumulado para cadastros vinculados com Elo base.
- **Comparação:** dois jogadores distintos e seus confrontos diretos, com histórico de resultados.
- **Grupos:** desempenho agregado por escola, turma/clube, categoria ou equipe conforme os dados das inscrições. Jogos internos ao mesmo grupo contam pelos dois participantes; não é classificação oficial por equipes.
- Exportação CSV da visualização e impressão/PDF pelo navegador. Atualização por releitura dos dados locais, sem alterar os torneios.

O aproveitamento é a soma dos pontos efetivamente jogados dividida pelo número de partidas jogadas; exclui W.O., folgas e desempates adicionais. O histórico geral conta somente a primeira cópia concluída de cada origem, como o ranking Elo; jogadores avulsos permanecem separados por inscrição e torneio, e homônimos não são vinculados por nome. As competições coletivas são analisadas separadamente, sem integração ao Elo permanente. As séries e o gráfico Elo seguem a ordem de armazenamento dos torneios, não datas históricas; o gráfico é recalculado com o Elo base atual. Premiações e posições usam as regras locais atuais e devem ser conferidas pelo organizador. Não há novo formato de backup ou dependência externa.

### Arbitragem local avançada — v2.8.0

Na aba **Arbitragem** do Modo Avançado (opcional no Simples), consulte o diagnóstico do torneio individual, com inconsistências estruturais, avisos e pendências de resultados, conferências ou ocorrências. Use os filtros por rodada, nível, tipo de registro, situação e busca no histórico/ocorrências. Exporte CSV do diagnóstico e CSV completo ou filtrado da auditoria e das ocorrências. A validação de integridade aplica as verificações de backup a uma cópia, sem modificar o torneio; não certifica regras FIDE nem determina disponibilidade histórica.

- Rodadas conferidas ficam protegidas: resultados, W.O., folgas, avanço, confrontos e desfazer rodada não podem ser alterados até a reabertura explícita com motivo registrado na auditoria. A proteção também funciona na aba Rodadas do Simples. Conferências existentes são respeitadas. A reabertura não altera resultados; as limitações de edição de cada formato permanecem.
- A alteração de um resultado já lançado e de uma decisão de avanço exige confirmação. A conferência segue opcional, podendo ser exigida para gerar a próxima rodada. O árbitro não precisa se identificar.
- A auditoria é local, não é inviolável e não impede alterações nas regras, exclusão/restauração de torneios ou edição externa dos arquivos. O novo diagnóstico e bloqueio aplicam-se aos cinco formatos individuais; a gestão coletiva mantém as verificações anteriores. O backup JSON v10 permanece compatível.

### Dados e backups

A aplicação salva os dados automaticamente no armazenamento local do navegador (`chessking-v1`). Abra **Ajustes → Dados e backup → Abrir Dados e backups** após criar um torneio individual. Nas áreas de equipes ou eventos, o botão Ajustes abre diretamente a mesma Central. Sem competições ou eventos cadastrados, o acesso direto **Dados e backups** aparece na barra superior. A Central permite exportar um torneio individual selecionado, um evento multicategorias ou todos os dados em JSON, consultar o armazenamento e configurar lembretes.

- Importação com prévia e validação de JSON v1–v10 (até 32 MiB, sujeita à quota do navegador).
- Adicionar sem duplicar (padrão), adicionar como cópias ou restaurar todos os dados de um backup completo mediante confirmação.
- Duplicidade por identidade original do torneio, não pelo nome; não há fusão automática de resultados. Backups parciais de torneio individual ou evento multicategorias não substituem todos os dados.
- Avisos de falha de gravação e proteção contra sobrescrita acidental entre abas. Use apenas uma janela de edição; o telão e os documentos são de leitura.
- Lembretes de backup opcionais. O navegador não confirma que o download foi efetivamente guardado.

Guarde os JSON fora do navegador, antes de limpar dados ou trocar de aparelho. Não existe sincronização automática, conta ou recuperação em nuvem. Não compartilhe informações pessoais dos participantes sem autorização, especialmente em eventos escolares.

### Intercâmbio

Exportação TRF16, registros individuais básicos TRF26 e CSV; importação de participantes ou histórico suíço compatível. O TRF não é uma exportação integral dos padrões oficiais nem preserva todas as informações do ChessKing. Utilize JSON para um backup completo. O Elo local não é rating oficial.

## Como usar

1. Abra o [ChessKing](https://mestreudk.github.io/ChessKing/) e crie um torneio, selecionando o sistema de competição.
2. Cadastre os jogadores individualmente ou em lote (por exemplo, `Nome;Elo;Turma`).
3. Gere a primeira rodada e registre os resultados (1–0, ½–½, 0–1 ou W.O.). Conclua a rodada antes de avançar.
4. Consulte a classificação, o quadro visual, as premiações e os relatórios. Use a Central de Documentos para emitir fichas e certificados.
5. Exporte backups JSON periodicamente. Para continuar em outro dispositivo, transfira e importe o arquivo manualmente.

No Android, o navegador pode oferecer a opção de instalar a PWA ou adicionar à tela inicial. O primeiro acesso e as atualizações exigem conexão; o gerenciamento não depende de internet depois que os recursos foram armazenados.

Para detalhes sobre o funcionamento dos módulos, consulte o [Guia de utilização](docs/GUIA.md).

### Dados e atualização da aplicação

Use uma única janela de edição. As outras janelas podem apresentar ou consultar os dados. Se o armazenamento mudar externamente, a aplicação avisa; exporte eventuais alterações não salvas e recarregue antes de editar. Uma falha de gravação não significa que os dados em memória estão persistidos. Os JSON continuam sendo a forma de recuperar e transferir campeonatos.

A partir da v3.0.0, cada versão da PWA mantém seu próprio cache, isolado pelo endereço da aplicação. Após uma atualização, feche todas as janelas do ChessKing e reabra com internet para permitir a ativação da nova versão. Exporte seus dados antes de atualizar. O navegador pode limpar o armazenamento local e o cache; não trate a instalação da PWA como substituto de um backup.

## Motor e limitações

O motor suíço independente é inspirado no Dutch 2026: grupos de pontos, preferências de cor, transferências entre grupos e algoritmo de emparelhamento máximo de Edmonds com melhorias locais. Não implementa toda a ordem de candidatos e critérios do Dutch, não é homologado pela FIDE e não garante resultados idênticos ao Swiss-Manager. Até 200 inscritos e 50 rodadas suíças configuradas. O modo manual permanece disponível.

Os torneios antigos preservam o modelo de desempate legado; os novos usam o modelo avançado por padrão. O modelo avançado contempla pontuações ajustadas e tratamento de rodadas não disputadas para Buchholz e Sonneborn-Berger. WIN inclui rodadas com ponto inteiro; WON considera vitórias jogadas. A ordem de exibição por Elo inicial e inscrição não substitui a resolução de um empate absoluto pelo regulamento. O ranking Elo é uma estimativa local.

Referências: [Sistema Dutch](https://handbook.fide.com/chapter/C0403202602) · [Desempates FIDE](https://handbook.fide.com/chapter/TieBreakRegulations032026) · [TRF16](https://www.fide.com/FIDE/handbook/C04Annex2_TRF16.pdf).

## Changelog e roadmap

### Primeiro roadmap — concluído

| Versão | Implementações |
|---|---|
| 1.0.0 | Base suíça, inscrições, rodadas, classificação, exportações, JSON e PWA. |
| 1.1.0 | Dez desempates configuráveis, perfis individuais, busca e inversão de cores. |
| 1.2.0 | Emparceiramento manual, inscrições tardias e folgas solicitadas. |
| 1.3.0 | Turno único, turno e returno, eliminatória simples e dupla. |
| 1.4.0 | Cadastro permanente, histórico e ranking Elo local. |
| 1.5.0 | Categorias, premiações e relatórios personalizados; correção histórica no calendário fixo. |
| 1.6.0 | Central de arbitragem, ocorrências, auditoria e cadastro em lote flexível. |
| 1.6.1 | Conferência simplificada sem identificação obrigatória. |
| 1.7.0 | Intercâmbio TRF16, base individual TRF26, importação e CSV. |
| 2.0.0 | Motor suíço avançado independente, revisão de desempates e backup v8. |
| 2.0.1 | Diagnóstico em tempo real de duplicidades e ausências no emparceiramento manual. |

### Segundo roadmap — gerenciamento local (concluído)

| Versão | Situação | Recursos |
|---|---|---|
| 2.1.0 | Concluída | Modos Simples/Avançado, abas personalizáveis e quadro visual PNG/SVG. |
| 2.2.2 | Concluída | Central de dados, validação JSON, duplicidades, recuperação e lembretes. |
| 2.3.0 | Concluída | Modo Telão local, quatro visualizações, HTML estático e impressão/PDF. |
| 2.4.0 | Concluída | Central de documentos, listas, fichas por mesa, relatórios, certificados e personalização. |
| 2.5.0 | Concluída | Torneios por equipes (suíço, turno e returno), pontuação coletiva e individual, rotação automática no Telão. |
| 2.6.0 | Concluída | Eventos multicategorias, distribuição de mesas, alertas, premiações consolidadas, JSON v10 e centralização de backups nos Ajustes. |
| 2.7.0 | Concluída | Central de estatísticas, desempenho por cor, confrontos diretos, evolução do Elo local, grupos e exportações. |
| 2.8.0 | Concluída | Diagnóstico, validação de integridade, filtros de auditoria e ocorrências, proteção e reabertura de rodadas conferidas. |
| **3.0.0** | **Implementada** | Consolidação: cache PWA por versão e escopo, alertas de divergência entre abas, proteção de CSV, otimização do calendário sem alterar confrontos, interface compacta e guia de utilização. |

As propostas experimentais v2.2.0 e v2.2.1 com integração em nuvem foram descartadas; o desenvolvimento oficial seguiu da v2.1.0 para a v2.2.2.

### Terceiro roadmap — conectividade e colaboração

| Versão | Situação | Recursos |
|---|---|---|
| **3.1.0** | Implementada | Provedor local comum, Central de Conectividade e transferência manual de competições com verificação de identidade e revisão. |
| **3.1.1** | Implementada | Reorganização de arquivos por responsabilidade, sem mudanças nas regras ou dados. |
| 3.2.0 | Aprovada pelo mantenedor | Repositório único, Host 0.4.3-dev incorporado e motores compartilhados; painéis ainda separados. |
| 3.2.1 | Aprovada pelo mantenedor | Provedores Local/Host e estado confirmado; fila preservada. |
| **3.3.0** | Validada pelo mantenedor | Torneios individuais nativos, inscrições, alternância Local/Host. |
| **3.3.1** | Validada pelo mantenedor | Equipes, cadastro, eventos, relatórios e backup geral. |
| **3.3.2** | Validada pelo mantenedor | Importação segura, documentos coletivos, folgas e emparceiramento manual. |
| 3.4.0 | Validada pelo mantenedor | Desktop Windows com janela própria e servidor integrado. |
| 3.5.0 | Android experimental | Core offline, SQLite nativo e workflow APK. |
| 3.5.1 | Cliente Host Android validado pelo mantenedor | Acesso integrado à LAN. |
| 3.5.2 | Host Android | Runtime nativo, Gerenciador e servidor LAN; aprovado pelo mantenedor. |
| 3.5.3 | Android unificado | Gerenciador offline/LAN, migração e relatórios; validação física pendente. |
| 3.4.4 | Revisão de distribuição | Seleção coletiva de privilégios, correção de build e nova tag. |
| 3.4.3 | Gerenciador unificado; validada pelo mantenedor | Uma base SQLite, migração assistida, TRF, vínculos, modos e filtros. |
| 3.4.2 | Consolidação de paridade; validada pelo mantenedor | Regras, rodadas, relatórios e critérios de aceite. |
| 3.4.1 | Validada pelo mantenedor | Instalador, distribuição portátil, ícone, dados independentes e Releases. |
| 3.5.x | Validada pelo mantenedor | Android com servidor local e paridade pré-Live. |
| 3.6.x | Validada pelo mantenedor | Live experimental (Supabase), autenticação, RLS, Realtime e integridade. |
| 3.7.0 | Validada pelo mantenedor | Display online e compartilhamento. |
| 3.8.0 | Aprovada | Backups, arquivo, importação por cópia e participantes. |
| 3.8.1 | Aprovada | Ajustes, rodadas, folgas, histórico e correções. |
| 3.8.2 | Aprovada | Arbitragem granular, ocorrências, auditoria e convites. |
| 3.8.3 | Aprovada para prosseguir | Paridade funcional Live e retenção/disponibilidade. |
| 3.9.0 | Em homologação | Integração nativa Live no Desktop e Android Host. |
| 3.9.1 | Em homologação | Configuração pública, exclusão online e conclusão do suíço. |
| 3.9.2 | Aceite do mantenedor | Catálogo comum e vínculo público na compilação. |
| 3.9.3 | Em homologação | Catálogo único de entrada, etiquetas de conexão, métricas e classificação online alinhadas. |
| 3.9.4 | Em homologação | Editor individual compartilhado: participantes, inscrições, perfis e alinhamento de rodadas no Live. |
| 3.9.5 | Em homologação | Rodadas, controles de resultados e conferência compartilhados. |
| 3.9.6 | Em homologação | Criação, ajustes de regras, cadastro e escalação coletivos compartilhados. |
| 3.9.9 | Aprovada pelo mantenedor (Android e geração Windows) | Cadastro comum, auditoria de paridade, navegação e relatórios. |
| 3.9.10 | Em homologação | Eventos multicategorias Live e mapa global de mesas. |
| 3.9.8 | Validada pelo mantenedor | Classificação, cruzada, quadro visual, equipes e premiações compartilhados. |
| 3.9.7 | Validada pelo mantenedor | Correção dos controles de resultados e filtro de pendências. |
| 3.9.x | Planejada | Auditoria de paridade e consolidação de interface. |
| 4.0.0 | Planejada | Consolidação do ecossistema. |

**Central de Conectividade:** no Avançado (opcional no Simples), prepare um envio de uma competição individual ou coletiva para o Host. O retorno de um pacote compatível substitui somente a competição original, após conferir identidade, revisão e registro local do envio. Alterações locais conflitantes são recusadas. O registro de envio fica no navegador, fora do backup comum; mantenha um backup JSON v10 separado. O arquivo não é assinado e deve vir de origem confiável. O Host já oferece sessões colaborativas, convites e Display pela LAN no painel próprio. O Core ainda usa transferência manual; o Live está disponível experimentalmente na PWA, Desktop e Android Host.

O Core permanece offline e independente. Consulte [ROADMAP-II.md](docs/ROADMAP-II.md), [ROADMAP-III.md](docs/ROADMAP-III.md), [GUIA.md](docs/GUIA.md) e [PROTOCOLO.md](docs/PROTOCOLO.md). O ChessKing é uma ferramenta de organização e arbitragem, não um aplicativo para jogar xadrez; cronômetro integrado não está previsto.

---

**Desenvolvido por Prof.º Vinícius de Moraes © 2026**

## Estrutura do repositório

As páginas HTML públicas, o manifesto e o service worker ficam na raiz para preservar os endereços e o escopo da PWA. O código principal fica em `core/`, os recursos independentes em `modules/`, os estilos e ícones em `assets/`, a documentação em `docs/` e os testes em `tests/`. O modo Local não exige build. O Host fica em `server/host/` e o lançador Windows em `platforms/windows/`. Consulte [Arquitetura](docs/ARQUITETURA.md).

