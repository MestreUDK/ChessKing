# ChessKing — auditoria de paridade pré-Live (v3.5.10)
26/12/2026 · Prof.º Vinícius de Moraes — mantenedor

## Escopo e base
Comparação dos códigos do Core PWA, painel Host e empacotamento para Android/Windows. O ZIP enviado com nome v3.5.9 continha package.json v3.5.8 e o conteúdo da versão 3.5.8; a base usada para trabalhar foi o repositório efetivo v3.5.9 anteriormente entregue. A atualização é cumulativa em relação ao ZIP recebido (v3.5.8). Não houve alteração de banco do usuário, assinatura, firmware/runtime, workflow manual ou implantação.

## Conclusão arquitetural
Há um repositório único, mas não um único editor: a PWA usa index.html, core/app.js e módulos de interface, enquanto Android Host/Windows usam server/host/frontend (index, app, common, advanced, tournaments). Esses dois últimos compartilham efetivamente os arquivos HTML, JS e CSS e a mesma autoridade SQLite. O APK Cliente e a área de migração antiga usam o Core, não constituem um segundo acervo ativo no Gerenciador. A PWA usa armazenamento local do navegador; o modo offline não deve exigir rede ou conta. A identidade visual usa assets/css/theme.css e o motor e as regras são compartilhados quando disponíveis. A camada de provedores ainda separa snapshot Local e comandos Host. Igualdade total de aparência e todos os comportamentos não pode ser afirmada apenas com testes Node.

## Matriz atualizada
**C** = implementação comum ou fluxo correspondente identificado; **P** = parcial/diferença conhecida; **E** = exceção de plataforma ou segurança. Isso descreve evidência de código, não aceite manual de todas as combinações.
| Área | PWA/Host Android/Windows | Evidência e observação |
|---|---|---|
| Identidade, temas, responsividade | P | theme.css comum, dois shells e folhas de estilo distintas; comparar as mesmas competições e larguras físicas |
| Navegação, Simples/Avançado | P | ChessInterface compartilhado, três abas principais, Ajustes único no Host; atalhos avançados contextuais; organização PWA e agrupamento coletivo ainda distintos |
| Métricas individuais | C | ChessTournament.metrics compartilhada desde 3.5.10; jogos reais, folgas, pendentes e mata-mata |
| Torneios individuais e formatos | C | ChessEngine, ChessTournament; suíço, todos contra todos e eliminatórias; regras e limites; nomes, rodadas e Elo |
| Participantes | C | inscrição individual/tardia/lote, vínculo, editar dados, pausar/ativar, folgas; perfis; proteção de Elo e IDs |
| Emparceiramento | C | motor único, manual, edição de confrontos, inversão de cores, folga automática/solicitada; restrições de revisão |
| Resultados individuais | C | W.O., correção da rodada atual, avanço, desfazer, conferência e correção histórica em calendário fixo; Host confirma envio |
| Rodadas | P | busca/pendentes da rodada atual e seleção de histórico no Host; CSV detalhado da rodada agora usa ChessTournament.roundRows; widgets e impressão ainda precisam de comparação |
| Classificação individual | C | standings, critérios e perfil compartilhados; tabela cruzada, quadro visual e exportação existem |
| Premiação | C | ChessCategories, critérios, grupos, colunas, exportação; testar casos empatados e exclusividade |
| Equipes | P | ChessTeams comum; criação, escalação, manual, resultado, classificação e CSV; acrescentados classificação por jogador/tabuleiro, correção histórica em calendário fixo e desfazer; fluxo e agrupamento visual dos confrontos ainda diferem |
| Cadastro permanente | C | ChessRegistry, CRUD, vínculo, Elo histórico, CSV; Host usa catálogo transacional |
| Eventos multicategorias | C | ChessEvents, referências, numeração de mesas, classificações, relatórios e backup por evento; testar com várias categorias e equipes |
| Arbitragem | P | ChessArbitration, ocorrências e conferências individuais; histórico e filtros administrativos no Host têm trilha e revisões próprias; não há ocorrências coletivas em ambos |
| TRF e dados de intercâmbio | C | ChessExchange; TRF16/26, metadados, importação assistida, exportação e CSV de jogadores comum |
| Exportações e documentos | P | JSON, CSV, TRF, PNG/SVG, certificados, estatísticas e telão disponíveis por fluxos correspondentes; relatórios compartilhados; impressão/PDF depende do shell; ainda validar cancelamento e todos os formatos |
| Dados e backups | E/P | backup JSON compatível, importação/cópia e backup por evento; restauração não destrutiva Host e snapshots PWA diferem deliberadamente; não sobrescrever SQLite sem confirmação |
| Exclusão / arquivo | E | exclusão em Ajustes desde v3.5.9 Host, com EXCLUIR, bloqueio de vínculos e sessão colaborativa ativa; PWA possui exclusão local, políticas não idênticas |
| Conectividade LAN, convites, QR, códigos, árbitros, fila, SSE | E | disponíveis no Host SQLite, extras de plataforma; a PWA não inicia servidor LAN; credenciais, permissões e auditoria não devem ser copiadas ao Core |
| Live / internet | E | não implementado; etapa 3.6.0 só após homologação e configuração do Supabase |

## Correções aplicadas nesta candidata
1. Centralizar métricas e linhas de exportação individuais em ChessTournament; usar no Core e no Host.
2. Centralizar classificação CSV por equipe/indivíduo e validação de correções coletivas em ChessTeams.
3. Adicionar relatório por jogador e tabuleiro, CSV completo coletivo, CSV de jogadores e CSV detalhado por rodada no gerenciador.
4. Acrescentar retirada de resultado atual e correção histórica coletiva em calendário fixo, com comando administrativo, revisão global, proteção da fila, auditoria e confirmação; desfazer última rodada coletiva. Manter histórico suíço protegido.
5. Atalhos Tabela cruzada e Telão não se repetem dentro das respectivas telas; Telão fica na rodada atual, mesmo encerrada. Central de Ajustes continua ponto de gestão; links contextuais de exportação são intencionais. Equipes substitui Jogadores quando aplicável; botão de gerar rodada respeita pendências e conferência obrigatória.
6. Preservar assinatura, runtime Android, SQLite, permissões, JSON legado, migração, dados, e workflows de build exclusivamente manuais.

## Pendências reais para fechar a homologação
- Unificar a camada de apresentação em componentes reutilizáveis/contrato de comandos, sem migrar estado por sobrescrita irrestrita de snapshots. Isso exige uma fase própria, antes do Live se a meta for uma única UI no código, não somente aparência e funções correspondentes.
- Fazer capturas do mesmo torneio e tema nas três plataformas (PWA e Host a 390, 768 e 1366 px), verificar tamanhos, contraste, teclado/toque, modais, menus nativos, rolagem de tabelas e avisos; corrigir diferenças não aprovadas. O estilo dos confrontos coletivos e a impressão são alvos prioritários.
- Verificar equivalente de cada exportação/relatório em APK e Setup reais; testar PDFs, compartilhamento, escopo de impressão e destinos de download. No código, relatórios usam arquivos compartilhados, mas isso não garante cada integração nativa.
- Verificar cenários dos cinco formatos individuais e três coletivos com os mesmos dados, incluindo folga, W.O., empate, revisão, classificação, critérios, premiação, correção e exportação/importação de ida e volta.
- Confirmar migração antiga, restauração, exclusão/arquivo, catálogo, estado após fechar/reabrir; conferir rede local desligada/ligada, convites, QR, árbitros com escopos, fila e concorrência em dispositivos físicos. Não excluir torneio real sem backup.

## Roteiro de teste breve
1. Faça backup completo. Atualize o repositório; Actions deve rodar Testes por push, sem compilar Windows ou Android automaticamente.
2. Gere Android Host manualmente. Confirme versão 3.5.10 na interface e use o mesmo torneio em cada teste; não desinstale para atualizar.
3. Em um torneio individual com folga, confira métricas, exporte CSV de jogadores e CSV de uma rodada anterior. Compare com PWA usando o backup. Confira Ajustes, exclusão protegida num torneio de teste, e que Telão/Tabela cruzada não aparecem em duplicidade na mesma tela.
4. Crie torneio de equipes de turno único (4 equipes, 2 tabuleiros, reservas). Lance vitória, empate e W.O.; gere próxima rodada. Abra Classificação individual e por tabuleiro, exporte CSV, compare com o Core; corrija a rodada anterior, retire um resultado atual e desfaça a última rodada. Em suíço, correção histórica deve ser bloqueada.
5. Lance resultados simultâneos por dois árbitros e teste uma seleção aberta enquanto outro salva. Não pode desaparecer uma seleção em partida não alterada. Confira fila, revisão e histórico do Host.
6. Ao finalizar Android, gere Setup Windows manualmente e repita o roteiro, incluindo impressão/PDF e importação de backup. Homologue temas claro/escuro na PWA e nos dois aplicativos.

## Limites do teste desta entrega
A suíte automatizada foi executada em Node no ambiente Linux: 238 testes aprovados, 0 falhas. Ela cobre regras, exportações, comandos, integridade, distribuição, proteções e rede HTTP de teste; inclui novos casos de correção coletiva, autorização do provedor e igualdade de arquivos no pacote Android. Não foi possível renderizar visualmente as interfaces num navegador utilizável nem executar build APK/Setup físico nesta sessão. O aceite final permanece aberto. Não avançar para Supabase/Live até essa decisão do mantenedor.
