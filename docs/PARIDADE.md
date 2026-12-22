# ChessKing 3.4.2 — matriz de aceite Local / Host

O aplicativo Windows reúne os dois ambientes e usa o mesmo motor de torneios. O Host pode funcionar em localhost, **sem internet**, e somente exige rede para colaboradores. O modo Local clássico (PWA) preserva seu armazenamento próprio. Não existe sincronização automática entre eles: um torneio deve ter uma única autoridade de edição.

## Matriz de recursos

| Recurso | Local | Host 3.4.2 | Critério de aceite |
|---|---|---|---|
| Inscrição individual, em lote, tardia, disponibilidade | Sim | Sim | Mesmos participantes e folgas |
| Suíço, RR/RR2, eliminatórias individual e equipes | Sim | Sim | Mesmos resultados com os mesmos dados |
| Ajustes individuais e critérios | Sim | Sim, validação compartilhada | Classificação e regras iguais |
| Emparceiramento manual, inverter cores, editar folga | Sim | Sim | Somente onde previsto |
| Retirar resultado, desfazer rodada | Sim | Sim (individual, última rodada) | Conferência protege; antiga revisão rejeitada |
| Conferências históricas | Sim | Sim (organizador) | Conferir/reabrir rodada |
| Correção histórica RR/RR2 | Sim | Sim (organizador) | Calendário preservado |
| Premiação e colunas | Sim | Sim | Grupos e classificação iguais |
| Categoria, clube, escola, idade após início | Sim | Sim | Sem alterar Elo inicial e identidade |
| Classificação detalhada e tabela cruzada | Sim | Sim | CSV com dados do motor compartilhado |
| Telão e visualização de rodadas | Sim | Sim (relatório administrativo) | Atualização, rotação, histórico e exportação HTML |
| TRF16/TRF26 (subconjunto) exportação | Sim | Sim | Avisos, metadados e validação comuns |
| Documentos, equipe, estatísticas, JSON | Sim | Sim | Validar dados e restauração |
| Convites, fila, permissões, SSE | Não necessário | Sim | Teste simultâneo em LAN |
| Importação direta TRF | Sim | Ainda via Local e backup JSON | Pendência |
| Vínculos permanentes após início e edição avançada de cadastro individual | Sim | Parcial (inscrição vinculada; metadados) | Pendência |
| Interface única Simples/Avançado, filtros e atalhos equivalentes | Sim | Parcial | Pendência |
| Exclusão de torneio | Sim | Encerramento protegido, sem exclusão definitiva | Diferença deliberada; definir política de arquivamento |
| Alternar Local/Host mantendo a mesma base | Não | Não | Pendência de UX/arquitetura; manter transferência explícita por enquanto |

A matriz não constitui homologação FIDE nem garantia de ausência de defeitos. A equivalência deve ser comprovada também no executável Windows.

## Roteiro de teste no Windows (Setup x64)

1. Exporte backup de seus torneios antes da atualização. Instale por cima da v3.4.1, não apague a pasta de dados. Confirme o número 3.4.2.
2. No Host, crie uma competição suíça individual com 4 jogadores e 3 rodadas. Sem usar a internet, altere nome, K, desempates e pontos de folga em Ajustes. Veja a classificação. Teste antes e após início, incluindo confirmação.
3. Exija conferência, gere rodada, inverta cores em uma mesa pendente, lance resultados; confira e tente retirar um resultado. Reabra com justificativa, retire e lance novamente.
4. Abra histórico de rodadas, telão e rotação, tabela cruzada CSV, classificação CSV e TRF. Compare com o mesmo torneio no Local usando backup JSON; não mantenha dois originais em edição.
5. No RR/RR2, corrija uma rodada anterior após reabertura, confira e compare classificação.
6. Faça envio simultâneo em mesas diferentes e um envio atrasado após desfazer/regerar rodada. O primeiro deve preservar as seleções; o segundo deve ser rejeitado.
7. Teste grupos de premiação e colunas; edição de metadados; reinicie o programa, verifique persistência, exporte/importe em instalação de teste separada.
8. Repita testes coletivos, documentos, estatísticas, fila, convites e revogação já aprovados.

## Portão do roadmap

A v3.4.2 não encerra automaticamente a paridade. Resolver as pendências do quadro, confirmar as diferenças deliberadas e concluir o roteiro no Windows antes da v3.5.0 (Android). Live/Supabase vem depois da consolidação Windows/Android. Nenhum serviço em nuvem nem nova migração de SQLite nesta versão.
