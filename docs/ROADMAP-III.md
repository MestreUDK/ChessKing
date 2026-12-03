# ♞ ChessKing — Roadmap III: conectividade e colaboração

O ChessKing Core permanece uma PWA independente, gratuita e offline. O terceiro roadmap acrescenta colaboração opcional, sem alocação adicional de RAM na Discloud. Nenhuma funcionalidade local depende de um servidor, de contas ou de Supabase.

| Versão Core | Situação | Objetivo |
|---|---|---|
| 3.1.0 | Implementada | Provedor local comum, Central de Conectividade, protocolo de transferência manual de uma competição e retorno protegido contra divergência. |
| 3.1.1 | Implementada | Manutenção estrutural: organização do repositório, sem novas funções de conectividade. |
| 3.2.0 | Planejada | ChessKing Host (primeira versão de desenvolvimento), servidor Node.js local, SQLite, importação e retorno de competições; interface servida pelo Host. |
| 3.3.0 | Planejada | Sessões colaborativas, convites individuais, nomes/apelidos, permissões, registro de resultados e ocorrências. |
| 3.4.0 | Planejada | ChessKing Display em outros aparelhos, atualizações e rotação automática. |
| 3.5.0 | Planejada | Reconexão, fila persistente, conflitos, auditoria, recuperação e distribuição portátil para Windows. |
| 3.6.0 | Planejada | ChessKing Live experimental com Supabase Free, sujeito à viabilidade e limites. |
| 3.7.0 | Planejada | Acompanhamento público opcional, links e QR Codes. |
| 3.8.0 | Planejada | Retenção, encerramento e recuperação de sessões remotas; monitoramento de disponibilidade do banco. |
| 4.0.0 | Planejada | Consolidação do ecossistema, revisão de segurança, compatibilidade e documentação. |

## Arquitetura e repositórios

- **ChessKing Core**: repositório `MestreUDK/ChessKing`, GitHub Pages, dados locais e backups JSON. O modo colaborativo é opcional no Avançado (também habilitável no Simples).
- **ChessKing Host**: novo repositório `MestreUDK/ChessKing-Host`, inicialmente Node.js + SQLite, com interface e motor compatíveis de uma versão específica do Core. Servidor local no computador do organizador, navegadores na mesma rede, sem internet. Portabilidade para Windows após testes.
- **ChessKing Live**: futura interface no repositório principal; Supabase PostgreSQL, Auth, Realtime, RLS e operações validadas no servidor. Não é necessário contratar API da Discloud. A pausa do plano Free é uma limitação; avaliar health check leve via GitHub Actions, sem garantia de manter o projeto ativo. Não há integração ou credenciais nesta versão.
- **ChessKing Display**: interface de visualização integrada, sem servidor próprio; futuramente acessará o Host ou Live.

## Sessões colaborativas (especificação inicial, não implementada)

O organizador cria uma sessão e importa uma competição. O Host passa a ser a autoridade de gravação durante a sessão, com persistência em SQLite. Não editar a cópia local em paralelo. Os árbitros acessam a interface servida pelo Host no IP da rede local, por chave, link ou QR Code, e informam nome/apelido. Não há conta tradicional. Convites de edição são individuais, de uso único, com prazo e revogação; credenciais de sessão aleatórias e independentes do nome. O organizador mantém controle, pode conceder/revogar acesso, definir mesas, acompanhar presença e encerrar a sessão.

| Papel | Permissões iniciais |
|---|---|
| Organizador | Controle completo, convites, regras, backup e encerramento. |
| Auxiliar | Ações delegadas explicitamente pelo organizador. |
| Árbitro | Resultados e ocorrências das mesas autorizadas; correções e conferência só se delegadas. |
| Espectador / Display | Somente leitura dos campos autorizados, sem cadastro permanente, dados pessoais desnecessários ou edição. |

O servidor valida permissões e regras a cada operação. Revisões por partida, IDs de operação únicos, gravação transacional e confirmação após persistência evitam sobrescrita silenciosa. Desconexão não equivale a confirmação; recuperação mediante reconsulta e reenvio idempotente. O organizador pode pausar/bloquear/encerrar uma sessão e exportar o retorno ao Core. Histórico registra o identificador e o nome do responsável. Rede local HTTP não é criptografada: estudar HTTPS, manter rede privada confiável, não expor o Host à internet e testar firewall. Live exigirá HTTPS e políticas de autorização próprias.

## Escopo da v3.1.0

O provedor local preserva `chessking-v1`; as páginas locais usam a mesma interface de leitura. A transferência v1 cobre uma competição individual ou coletiva por vez, com cadastros vinculados necessários, sem transportar agrupamentos multicategorias. A incorporação preserva a identidade original e os agrupamentos locais. O backup JSON v10 permanece independente. O arquivo de transferência não é assinado nem é um convite. Consulte [PROTOCOLO.md](PROTOCOLO.md) para os contratos técnicos.

As próximas etapas são planejamento, não serviços já disponíveis. As metas são custo adicional mensal de R$ 0 e RAM adicional de 0 MB na Discloud, sujeitas às condições de serviços gratuitos.
