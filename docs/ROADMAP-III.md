# ♞ ChessKing — Roadmap III: ecossistema unificado

O modo Local permanece independente e offline, sem contas obrigatórias. Host é colaboração LAN com SQLite, Live será colaboração online com Supabase. Display é a interface de acompanhamento nos três ambientes. Simples/Avançado é uma preferência de interface independente do ambiente. Meta: 0 MB de RAM adicional na Discloud e nenhum custo recorrente obrigatório, sujeito aos limites dos serviços gratuitos.

## Fundação e maturação

| Marco | Situação | Objetivo |
|---|---|---|
| Core 3.1.0 | Implementada | Provedor local e transferência v1 |
| Core 3.1.1 | Implementada | Organização estrutural |
| Host 0.1.x | Validada pelo usuário | Servidor, SQLite e pacote Windows |
| Host 0.2.x | Validada pelo usuário | Convites, permissões, exportações, ocorrências e auditoria |
| Host 0.3.x | Validada pelo usuário | Display, espectadores, SSE |
| Host 0.4.x | Validada pelo usuário | Revisões, recibos, fila, integridade, segurança e abas |

Histórico: [Host independente](HOST-HISTORICO.md).

## Integração

| Versão | Situação | Objetivo |
|---|---|---|
| 3.2.0 | Validada pelo usuário | Unificação dos repositórios, motores únicos, testes e build Windows. Painéis ainda separados. |
| 3.2.1 | Validada pelo usuário | Contratos de provedores, operações assíncronas e estado confirmado |
| 3.3.0 | Validada pelo mantenedor | Criação direta individual, inscrições, alternância entre Local e Host, pacote portátil com Core completo |
| 3.3.1 | Validada pelo mantenedor | Equipes, eventos, cadastro, documentos, estatísticas e backups integrados |
| 3.3.2 | Validada pelo mantenedor | Importação não destrutiva, documentos coletivos, folgas, emparceiramento manual e consolidação |

## Multiplataforma

| Versão | Objetivo planejado |
|---|---|
| 3.4.0 | Desktop Windows, janela própria e servidor integrado — validada pelo mantenedor |
| 3.4.1 | Distribuição portátil/instalável e Releases — validada pelo mantenedor |
| 3.4.2 | Paridade Local/Host: ajustes, histórico, relatórios e auditoria; validar matriz antes de avançar |
| 3.4.3 | Gerenciador SQLite principal, operação individual/colaborativa na mesma base, migração assistida, TRF e vínculos; aceite Windows informado pelo mantenedor |
| 3.4.4 | Revisão de distribuição: seleção coletiva de privilégios e nova tag, sem alterar dados ou regras |
| 3.5.0 | Android experimental: Core Local em APK com SQLite nativo e importação/exportação; gerenciador e runtime Host ainda pendentes |
| 3.5.1 | Cliente Host Android integrado (árbitro, espectador e telão); aprovado pelo mantenedor. |
| 3.5.2 | Implementação experimental do runtime Node/SQLite e painel Gerenciador com servidor LAN no telefone; cross-build e hospedagem física aprovados pelo mantenedor. |
| 3.5.3 | Gerenciador SQLite por padrão, Local/LAN na mesma base, migração assistida, impressão e recuperação Local. Validação física aprovada pelo mantenedor. Serviço persistente em segundo plano e paridade dos downloads de imagens ficam para consolidação futura. |

## Paridade funcional e visual — etapa obrigatória pré-Live

A PWA é a referência de recursos e identidade visual. A aprovação de Android Host não encerra a paridade. O Gerenciador compartilhado por Windows e Android deve alcançar a equivalência, mantendo SQLite e os recursos de colaboração. A interface comum será construída sobre os provedores, sem duplicar regras ou substituir o armazenamento relacional por snapshots.

| Versão proposta | Objetivo |
|---|---|
| 3.5.4 | Inventário, Pausar/Ativar por jogador e regra compartilhada — aprovado pelo mantenedor |
| 3.5.5 | Participantes, perfis, estrutura visual e preferências conforme PWA — Android aprovado pelo mantenedor; Desktop será testado ao final |
| 3.5.6 | Rodadas individuais, classificação, quadro visual, premiação, arbitragem e ajustes — mantenedor autorizou prosseguir; Windows reservado para o final |
| 3.5.7 | Módulos avançados, histórico coletivo, exportações e backup por evento — implementado; aceite físico pendente |
| 3.5.8 | Arquivamento reversível, exportações administrativas e consolidação — funcionamento aprovado pelo mantenedor; diferenças visuais e exclusão observadas |
| 3.5.9 | Revisão visual com base nas capturas, exclusão protegida em Ajustes — Desktop aprovado pelo mantenedor |
| 3.5.10 | Auditoria de paridade; operações e relatórios coletivos, métricas/CSV compartilhados, atalhos contextuais — Android aprovado pelo mantenedor |
| 3.5.11 | Final Pré-Live: eventos, CSV, impressão, lembretes, revisão de rodadas e motor de comandos compartilhável — homologada no Android e Desktop pelo mantenedor |

Inventário, divergências, critérios visuais e portão de aceite: [Paridade e unificação](PARIDADE-UNIFICACAO.md). As versões intermediárias podem ser subdivididas. [Roteiro de homologação v3.5.8](HOMOLOGACAO-v3.5.8.md). **3.6.0 só após aprovação da paridade pelo mantenedor.**

## Live e consolidação

| Versão | Objetivo planejado |
|---|---|
| 3.6.0 | Fundação Supabase: migração, RLS, Auth, RPC transacionais e motor — migração 001 verificada pelo mantenedor |
| 3.6.1 | Live experimental: PWA, autenticação, sessões, convite e resultados pendentes — implantação 002/Edge e colaboração manual aprovadas pelo mantenedor |
| 3.6.2 | Realtime, recuperação, concorrência por partida, recibos/auditoria e fila persistente — aprovada pelo mantenedor com ressalvas corrigidas em 3.6.3 |
| 3.6.3 | Correção de latência e recuperação de convites — aprovada pelo mantenedor |
| 3.7.0 | Display online, compartilhamento opcional por link e QR — aprovado pelo mantenedor |
| 3.8.0 | Catálogo arquivado reversível, exportação e recuperação por cópia, participantes e equipes — aprovado |
| 3.8.1 | Ajustes de torneio, folgas, emparceiramento manual, revisão de rodadas, correção e histórico individual/coletivo — aprovado |
| 3.8.2 | Arbitragem completa: privilégios granulares, seleção coletiva, ocorrências, auditoria, convites e códigos curtos protegidos — aprovado |
| 3.8.3 | Premiações, documentos, relatórios, TRF, estatísticas, cadastro permanente e multicategorias; arquivamento sem exclusão automática e verificação manual de disponibilidade — aprovado para prosseguir |
| 3.9.0 | Adaptador Live nativo no Windows e APK Host Android; mesma UI Web, downloads, convites públicos e segurança de navegação; homologação física pendente |
| 3.9.1 | Configuração pública de projeto, exclusão protegida, conclusão suíça sem repetição |
| 3.9.2 | Central de torneios, filtros comuns e configuração do Live integrada aos builds |
| 3.9.3 | Gerenciador único de entrada nas três plataformas, catálogo misto e modelos compartilhados de métricas/classificação; homologação pendente |
| 3.9.4 | Primeira fase do editor único: componentes de jogadores, inscrição e perfis realmente compartilhados; busca de partidas, segurança de seleção e modos de interface Live |
| 3.9.5 | Segunda fase do editor único: mesas, resultados, ações de mesa e conferência compartilhados, preservando os provedores |
| 3.9.6 | Terceira fase do editor único: criação, ajustes e equipes compartilhados; próxima fase: classificação e documentos |
| 3.9.7 | Correção da renderização de rodadas, controles de resultados e filtro de pendências; sem mudança de protocolo |
| 3.9.8 | Classificação, premiações, tabela cruzada, individual por tabuleiro e quadro visual compartilhados; mantenedor autorizou avançar |
| 3.9.9 | Auditoria de paridade, cadastro permanente compartilhado, ajustes de navegação e relatórios; APK e compilação Windows aprovados pelo mantenedor |
| 3.9.10 | Eventos multicategorias Live, mapa global, CSV, isolamento por conta e migração 010; homologação pendente |
| 3.9.11 (proposta) | Paridade residual: metadados em lote, Elo de novas inscrições, backup integral da conta e recuperação de agrupamentos; avaliar contratos antes de implementar |
| 3.9.x | Homologação física e regressões de PWA, Android e Windows; corrigir lacunas documentadas antes da versão oficial |
| 4.0.0 | Consolidação Web, Windows, Android, Local, Host, Live e Display |

O projeto Supabase está reservado pelo mantenedor. A migração da v3.6.0 está no repositório; deve ser aplicada e homologada antes de expor sessões Live. Consulte [configuração](LIVE-SUPABASE.md). Auth do organizador apenas no Live é uma proposta; árbitros por convite e autenticação técnica sem conta tradicional, espectadores somente leitura. Validar políticas RLS, autorização e regras em funções servidoras; não incorporar chaves privilegiadas ao cliente. Medir limites Free, considerar pausa e monitorar disponibilidade sem prometer impedir pausas. Não expor o Host LAN diretamente à internet.

## Contratos e autoridade

Cada campeonato tem uma autoridade de gravação por vez. O Core usa `chessking-v1`, backup JSON v10 e transferência v1; Host usa SQLite, permissões, revisões por partida, transações e SSE. O Live deverá usar HTTPS, transações e autorização no servidor, com Realtime como notificação. Nenhuma troca automática de autoridade durante falha de rede. A transferência manual continua disponível para migração/recuperação. A unificação da interface virá por comandos explícitos, não por sobrescrita remota indiscriminada de snapshots. Veja [protocolo](PROTOCOLO.md), [API do Host](HOST-API.md) e [migração](HOST-INTEGRACAO.md).

O Live ainda não tem paridade com Local/Host. Cada etapa poderá ser subdividida, e a v4.0.0 só deve ser formalizada após inventário, testes de integridade, validação de permissões e homologação visual/funcional de PWA, Windows e Android. Não apagar torneios ou credenciais automaticamente; retenção definitiva exige política explícita. A disponibilização depende da rede e do serviço Supabase; sem promessa de funcionar durante indisponibilidade.
