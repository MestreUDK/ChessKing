# ChessKing v3.5.8 — homologação pré-Live

Candidata de consolidação. A PWA é a referência de identidade visual e funcionalidades locais; Android Host e Windows usam o mesmo gerenciador e SQLite. A PWA usa JSON local e não hospeda LAN. As diferenças de armazenamento e rede são intencionais. A versão Windows v3.4.4 permanece a distribuição anteriormente homologada pelo mantenedor. Os testes físicos das últimas etapas foram reservados para esta fase; não presumir aprovação.

## Preparação

1. Preserve os backups JSON do acervo e a pasta de dados do Windows com o aplicativo/Host totalmente parado (incluindo eventuais arquivos SQLite WAL/SHM). Não sobrescreva o banco original para testar uma restauração. No Android faça exportação JSON do acervo; isso não é cópia integral do banco operacional. Não desinstale a versão existente apenas para atualizar.
2. Aplique o ZIP de atualização na raiz do repositório, incluindo arquivos ocultos. Os testes GitHub Actions são automáticos; Windows e Android só compilam em Run workflow. Mantenha a chave de assinatura usada anteriormente, opção Android Host e ABI compatível. Instale por cima da versão de teste se a assinatura for a mesma.
3. Use a mesma competição de teste em cada plataforma (cópias independentes, nunca dois editores da mesma autoridade). Compare dados e comportamento, não somente nomes dos botões. Use um segundo aparelho na LAN privada. A PWA segue independente; não tente conectar por LAN a partir de uma página HTTPS pública.

## Matriz de aceite manual

Marcar somente após verificação real. Registrar plataforma, versão, passos, esperado/observado e captura quando houver problema. As verificações de código/Node são complementares, não substituem esta lista.

| Fluxo | Android Host | Windows | PWA | Critério |
|---|---|---|---|---|
| Interface | ☐ | ☐ | ☐ | Claro/escuro, Simples/Avançado, seletor, métricas, três abas principais, Ajustes, avisos e navegação por toque/teclado; largura 360–390, tablet e desktop |
| Individual | ☐ | ☐ | ☐ | Criar suíço, todos contra todos, turno e returno, eliminatória e dupla eliminação; validação de limites e resultados |
| Inscrições | ☐ | ☐ | ☐ | Cadastro unitário e lote, campos ignoráveis, inscrição tardia, edição de nome/metadados, Elo bloqueado após início, Pausar/Ativar, folgas e perfil |
| Rodadas | ☐ | ☐ | ☐ | Geração, manual, cores, BYE, W.O., correção, desfazer, reabrir/conferir com motivo, histórico; bloquear o que for incompatível |
| Classificação | ☐ | ☐ | ☐ | Pontuação, desempates, classificação, perfil, tabela cruzada, quadro visual/chaves, busca e premiação com critérios e ordem |
| Coletivo | ☐ | ☐ | ☐ | Suíço, todos contra todos, turno e returno; equipe, tabuleiro, escalação, folga, histórico, PC/PT e classificação |
| Arbitragem | ☐ | ☐ | ☐ | Diagnóstico, filtros e ocorrências; conferência e trilha local; auditoria operacional Host é adicional |
| Cadastro | ☐ | ☐ | ☐ | Homônimos, cadastro permanente, vínculo, perfil e rating, filtro de arquivados, CSV |
| Eventos | ☐ | ☐ | ☐ | Multicategorias, vínculos, numeração de mesas, premiação, relatórios e backup de evento |
| Relatórios | ☐ | ☐ | ☐ | Documentos/certificados, estatísticas, telão, histórico, rotação e impressão/PDF; voltar sem perder a seleção de torneio |
| Exportações | ☐ | ☐ | ☐ | JSON, CSV, TRF, HTML e PNG/SVG conforme recurso, arquivo não vazio, abrir destino; cancelar seletor sem travamento |
| Recuperação | ☐ | ☐ | ☐ | Fechar/reabrir app em offline, restaurar backup de teste, mesclar/cópia/ cancelar prévia; comparar partidas e vínculos |
| Arquivamento | ☐ | ☐ | N/A | Encerrar e arquivar; sumir de Não arquivados, aparecer em Arquivados/Todos, exportar, retirar do arquivo, não reativar chaves; cadastro e rating inalterados |
| Colaboração | ☐ | ☐ | N/A | Abrir servidor Local/LAN no mesmo torneio, segundo dispositivo, convite oculto/link/QR/código, selecionar todas as permissões elegíveis, editar/revogar, espectadores |
| Concorrência | ☐ | ☐ | N/A | Duas mesas simultâneas, preservar seleção ainda não salva, conflito na mesma mesa, fila, reconexão, reinício e ausência de duplicação |
| Privacidade | ☐ | ☐ | N/A | Espectador não consulta ocorrências, histórico, cadastro ou dados privados; árbitro de escopo limitado não altera outra mesa; CSV de auditoria apenas admin |

A busca de auditoria exporta o filtro informado (não apenas a página atual), até 10 mil registros/8 MiB; diagnóstico exporta todos os registros do filtro, mesmo se a tela limitar a 200; ocorrências exportam o filtro de situação. Conferir que o arquivo CSV abre corretamente. Na LAN, o QR é gerado somente quando a rede está ativa e o acesso foi autorizado. Conferir exportação PNG do QR no dispositivo.

## Casos críticos

- Antes de encerrar, deixar seleção pendente e conferir se o aplicativo impede a perda silenciosa; salvar ou descartar. Em Android, abrir relatório com seleção pendente deve levar à rodada atual.
- Arquivar apenas sessão encerrada; após reinício o arquivo continua filtrável. Retirar do arquivo não reabre sessão nem renova credencial. Exportações, auditoria, vínculos de evento e rating permanecem. Não há exclusão definitiva no Host nesta versão; PWA mantém exclusão local.
- Backup JSON é portátil e pode ser importado por cópia/mescla, conforme prévia. Não leva tokens, marcador operacional de arquivo nem trilha integral do Host. Cópia é nova sessão, não reabertura da anterior; não substituir acervo sem autorização. Cópia física integral do Android ainda não é oferecida pelo aplicativo.
- Testar janela e instalador Windows, retorno de relatórios no WebView Android, impressão, download/cancelamento de destino e modo offline real. A validação automatizada não executa compilação nativa ou captura real das três interfaces.

## Portão de aceite

Se algum fluxo estiver incompleto ou divergente sem aprovação explícita, registrar correção em v3.5.x e repetir o teste. Somente após o aceite do mantenedor iniciar v3.6.0: infraestrutura Supabase, políticas RLS e contrato de autorização/transações. Nenhuma credencial Supabase está presente nesta versão.


## Complemento v3.5.9

- Comparar com a PWA no modo Simples: somente Jogadores/Rodadas/Classificação, realce inferior, um Ajustes, quatro indicadores de totais, tema compacto. Em modo Avançado, atalhos opcionais e ferramentas continuam acessíveis.
- Abrir Ajustes → Dados e ferramentas, conferir exportações, fila, conectividade, árbitros, cadastro, eventos e histórico. Selecionar Gerenciar torneios no seletor, filtrar arquivados, retornar a outro torneio.
- Criar torneio descartável, exportar backup, cancelar exclusão, tentar texto inválido, confirmar EXCLUIR. Lista, histórico e classificação devem remover somente essa competição; cadastro permanente e outros torneios intactos. Testar bloqueio por vínculo, sessão colaborativa e fila. Importar backup como nova cópia.
- Em Android testar o menu Rede e ferramentas em tela principal e em relatório, incluindo impressão/retorno ao início e migração antiga; confirmar que não há faixa branca duplicada. Testar atualização de ambos os instalados sem apagar dados. O novo mecanismo de exclusão substitui a restrição descrita para a v3.5.8, mas não modifica o formato de backup.
