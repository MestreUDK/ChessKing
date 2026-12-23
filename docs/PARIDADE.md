# ChessKing 3.4.4 — matriz histórica de aceite Local / Host

**Atualização:** o aceite anterior não encerra a paridade. Consulte [a nova etapa obrigatória](PARIDADE-UNIFICACAO.md) para as diferenças levantadas na v3.5.3 e os critérios atuais.

O aplicativo Windows abre o Gerenciador SQLite como ambiente principal, tanto offline quanto na LAN. O Host pode funcionar em localhost, **sem internet**, e somente exige rede para colaboradores. O modo Local clássico (PWA) preserva seu armazenamento próprio. Não existe sincronização automática entre eles: um torneio deve ter uma única autoridade de edição.

## Matriz de recursos

| Recurso | Local | Host 3.4.4 | Critério de aceite |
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
| Importação direta TRF | Sim | Sim, participantes ou histórico suíço compatível | Prévia, recibo e reimportação sem duplicar |
| Vínculos permanentes após início e edição avançada de cadastro individual | Sim | Sim para vincular/desvincular e metadados, não transferências com retorno | Dados históricos protegidos |
| Interface única Simples/Avançado, filtros e atalhos equivalentes | Sim | Modos e filtros compartilhados em intenção; layouts distintos na PWA clássica | Testar navegação |
| Exclusão de torneio | Sim | Encerramento protegido, sem exclusão definitiva | Diferença deliberada; definir política de arquivamento |
| Operação individual / LAN na mesma base | PWA clássica independente | Sim no Gerenciador SQLite | Mesmo ID e resultados após ativar/desativar LAN |

A matriz não constitui homologação FIDE nem garantia de ausência de defeitos. A equivalência deve ser comprovada também no executável Windows.

## Roteiro de teste no Windows (Setup x64)

1. Exporte backup de seus torneios antes da atualização. Instale por cima da v3.4.2, não apague a pasta de dados. Confirme o número 3.4.4.
2. No Host, crie uma competição suíça individual com 4 jogadores e 3 rodadas. Sem usar a internet, altere nome, K, desempates e pontos de folga em Ajustes. Veja a classificação. Teste antes e após início, incluindo confirmação.
3. Exija conferência, gere rodada, inverta cores em uma mesa pendente, lance resultados; confira e tente retirar um resultado. Reabra com justificativa, retire e lance novamente.
4. Abra histórico de rodadas, telão e rotação, tabela cruzada CSV, classificação CSV e TRF. Compare com o mesmo torneio no Local usando backup JSON; não mantenha dois originais em edição.
5. No RR/RR2, corrija uma rodada anterior após reabertura, confira e compare classificação.
6. Faça envio simultâneo em mesas diferentes e um envio atrasado após desfazer/regerar rodada. O primeiro deve preservar as seleções; o segundo deve ser rejeitado.
7. Teste grupos de premiação e colunas; edição de metadados; reinicie o programa, verifique persistência, exporte/importe em instalação de teste separada.
8. Repita testes coletivos, documentos, estatísticas, fila, convites e revogação já aprovados.

## Roteiro adicional 3.4.3

- Abrir o Desktop atualizado e confirmar início direto no Gerenciador, com a LAN desligada. Em Dados e relatórios, escolher Local clássico deste navegador e analisar a prévia; conferir os torneios, cadastros e eventos antes de confirmar. Não editar a cópia antiga depois.
- Confirmar que a reimportação não duplica nem sobrescreve os torneios. Para dados da PWA em outro endereço ou outro navegador, exportar JSON de lá e importar no Gerenciador.
- Importar TRF em modo participantes ou histórico suíço, confirmar o total de rodadas e verificar a prévia. Não usar como relatório oficial FIDE.
- Alternar Simples/Avançado, buscar participantes/mesas, filtrar pendentes; verificar que a seleção de resultados permanece ao filtrar.
- Vincular/desvincular inscrição de cadastro existente, conferir que Elo inicial e placares não foram alterados.
- Ativar e desativar rede no menu ChessKing durante um torneio; conferir a mesma sessão, a aba e os resultados. A rede começa desligada em cada nova abertura. O servidor interno reinicia brevemente; aguarde reconexão. Convites existentes continuam sujeitos a validade e revogação.

## Roteiro adicional 3.4.4

- Criar e editar convite: selecionar/desmarcar todos os privilégios disponíveis, alterar individualmente, conferir as restrições de mesas e competições coletivas.
- Conferir a versão dos dois artifacts e a tag v3.4.4, sem substituir a Release anterior.

## Portão do roadmap

A v3.4.3 não encerra automaticamente a paridade. Confirmar as diferenças deliberadas (PWA independente, arquivo de encerrados sem exclusão definitiva, transferências antigas com retorno) e concluir o roteiro no Windows antes da v3.5.0 (Android). Live/Supabase vem depois da consolidação Windows/Android. Nenhum serviço em nuvem nem nova migração de SQLite nesta versão.
