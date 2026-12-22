# ♞ ChessKing — Guia de utilização v3.4.4

**Desktop 3.4.4:** o Gerenciador é o ambiente principal, com rede desligada por padrão. Para dados antigos, use Dados e relatórios → Importar competições → Local clássico deste navegador. O guia abaixo também documenta a PWA clássica.

[**Abrir o ChessKing**](https://mestreudk.github.io/ChessKing/)

Gerenciador de torneios de xadrez para celular e computador, sem cadastro de conta e sem servidor próprio. Após o carregamento inicial e armazenamento dos recursos, o gerenciamento pode funcionar offline. Não é um aplicativo para jogar partidas nem possui cronômetro.

## 1. Interface

- **Modo Simples:** padrão, com Jogadores, Rodadas e Classificação. Quadro visual e tabela cruzada ficam na Classificação; Ajustes fica na engrenagem.
- **Modo Avançado:** libera as ferramentas de cadastro permanente, premiações, arbitragem, intercâmbio, documentos, equipes, eventos, estatísticas e Modo Telão.
- Use o seletor de modo para personalizar quais módulos adicionais aparecem no Simples. Alternar o modo não altera os torneios nem as pontuações.
- Sem competições cadastradas, Dados e backups aparece na barra superior. Depois de criar uma competição ou evento, o acesso fica nos Ajustes.

## 2. Organizar um torneio individual

1. Toque em **+ Torneio** e informe o nome. Escolha o formato e, no suíço, a quantidade automática ou manual de rodadas. A cor inicial pode ser sorteada.
2. Na aba **Jogadores**, cadastre participantes individualmente ou em lote. Somente o nome é obrigatório; escolha as colunas desejadas. Ex.: com Nome e Idade selecionados, use `Ana;13`, uma pessoa por linha.
3. Gere a primeira rodada. No suíço, o organizador também pode montar os confrontos manualmente e solicitar folgas antes da próxima rodada.
4. Em **Rodadas**, registre 1–0, ½–½, 0–1 ou W.O. Confira as folgas e conclua a rodada antes de gerar a seguinte.
5. Em **Classificação**, consulte pontos, desempates, tabela cruzada e quadro visual. Exporte CSV, PNG/SVG (quadro) ou use Imprimir / PDF.
6. Exporte um backup JSON completo regularmente.

### Sistemas de competição

| Formato | Funcionamento |
|---|---|
| Suíço | Rodadas configuráveis, confrontos entre pontuações próximas, sem repetição de adversários já enfrentados em partida efetivamente jogada. |
| Turno único | Cada participante enfrenta os demais uma vez; folgas de calendário não pontuam. |
| Turno e returno | Cada par se enfrenta duas vezes, com cores invertidas. |
| Eliminatória simples | Uma derrota elimina; empate exige decidir o avanço conforme o regulamento. |
| Eliminatória dupla | Duas derrotas eliminam; repescagem e possível final de reinício. |

Inscrições tardias, folgas solicitadas e montagem manual de confrontos são funções do suíço. Os formatos de calendário e chave mantêm a lista de jogadores fixa após o início. Correções históricas de turno/returno preservam os confrontos posteriores; no suíço e nas eliminatórias, normalmente é necessário desfazer rodadas posteriores antes de corrigir.

## 3. Conferência e arbitragem

O nome do responsável é opcional. A conferência das rodadas protege resultados, folgas, confrontos e decisões de avanço contra alterações acidentais. Para corrigir uma rodada conferida, reabra-a informando o motivo. A confirmação continua opcional, salvo se o organizador configurar o bloqueio de avanço.

No Avançado, abra **Arbitragem** para consultar diagnóstico, inconsistências, avisos, pendências, ocorrências e auditoria. Use os filtros e exportações CSV para registrar as decisões. A auditoria local não é inviolável e o diagnóstico não substitui o árbitro. A proteção avançada é dos torneios individuais; os coletivos utilizam suas próprias verificações.

## 4. Módulos avançados

| Módulo | Como utilizar |
|---|---|
| Cadastro permanente | Crie jogadores reutilizáveis; vincule inscrições existentes explicitamente para reunir histórico e Elo local. Homônimos não são associados automaticamente. |
| Premiações | Crie grupos por categoria, escola, clube, idade ou todos; defina quantidade de prêmios e acumulação. Confira empates e resultados antes de divulgar. |
| Documentos | Selecione lista, ficha de mesa, relatório ou certificado; configure instituição, logotipo local e responsáveis. Certificados exigem torneio concluído. Imprima/Salve PDF ou baixe HTML. |
| Intercâmbio | Importe participantes ou histórico suíço compatível e exporte TRF/CSV. Use JSON para preservar integralmente os dados do ChessKing. |
| Estatísticas | Selecione histórico de torneios individuais concluídos ou uma competição individual/coletiva. Consulte visão geral, perfil, comparação e grupos. Elo local não é rating oficial. |
| Equipes | Crie competição suíça ou todos contra todos, cadastre equipes com titulares/reservas e ordem dos tabuleiros. Escale antes de lançar resultados. PC (2/1/0) e PT (pontos de tabuleiro) são calculados localmente. |
| Eventos | Agrupe competições já cadastradas, distribua mesas físicas e confira conflitos de inscrições e premiações. O agrupamento não altera confrontos internos nem agenda horários. |

## 5. Modo Telão e compartilhamento

Abra **Modo Telão** em um torneio selecionado. Em um notebook conectado ao projetor/TV, use o modo de tela estendida e mova a janela de apresentação para a segunda tela. A apresentação acompanha as gravações bem-sucedidas no mesmo navegador, perfil e origem. Use tela cheia, escolha a rodada e as visualizações; a rotação automática permite alternar duas ou mais telas a cada 5–300 segundos. Mantenha a janela visível: navegadores podem reduzir a frequência dos temporizadores em segundo plano.

No celular, a apresentação pode ser consultada em tela cheia quando suportada ou espelhada. Não há sincronização entre aparelhos. O HTML exportado é um registro estático que pode ser aberto em outro dispositivo; exporte novamente para divulgar resultados mais recentes. Confira a autorização para compartilhar nomes de participantes, especialmente menores.

## 6. Dados e backups

Abra **Ajustes → Dados e backups** (ou o botão direto na tela vazia). Exporte backups completos para guardar todos os torneios, equipes, eventos e cadastros. Também existem backups de torneio individual e de evento multicategorias.

A prévia de importação permite conferir o conteúdo antes de gravar. Há três opções:

- **Adicionar sem duplicar:** ignora torneios de origem já existente.
- **Adicionar como cópias:** mantém os dados locais e cria cópias com novas identidades; o Elo continua protegido contra contagem duplicada.
- **Restaurar todos os dados:** substitui o acervo atual após confirmação; não aceita backup parcial de torneio ou evento.

A versão atual exporta JSON v10 e aceita v1–v10. Antes de restaurar ou atualizar, guarde uma cópia fora do navegador e confira se o arquivo foi salvo. O aplicativo não confirma o sucesso físico do download. Os dados são locais e podem desaparecer se o navegador limpar o armazenamento. Em caso de erro de gravação, exporte as alterações em memória antes de fechar. Se outra janela editar os dados, recarregue antes de continuar, guardando previamente o que não foi salvo. Não use duas janelas de gerenciamento para editar ao mesmo tempo.

## 7. Instalação e funcionamento offline

Abra a aplicação com internet e permita o carregamento dos recursos. Se disponível, use **Instalar** ou **Adicionar à tela inicial**. Para verificar a disponibilidade offline, depois do primeiro carregamento desligue a conexão e reabra o aplicativo; confira também Telão, Documentos e Estatísticas antes de utilizar em um evento.

Na v3.0.0, a atualização do cache aguarda o encerramento das janelas da versão anterior. Para atualizar, exporte um backup, feche todas as janelas do ChessKing e abra novamente com internet. Confira a versão no rodapé. Não limpe os dados do navegador apenas para atualizar a PWA.

## 8. Limitações

O motor suíço é inspirado no Dutch 2026, não é homologado pela FIDE e não garante confrontos idênticos ao Swiss-Manager. Os critérios de desempate e o regulamento do evento devem ser definidos pelo organizador. As exportações TRF são parciais, o Elo é local e a classificação estatística não substitui a oficial. A gestão coletiva não possui todas as integrações dos formatos individuais. Consulte o [README](../README.md) e o [Roadmap II](ROADMAP-II.md) para detalhes.

## Central de Conectividade (v3.1.0)

Abra **Modo Avançado → Conectividade** ou habilite o atalho nas preferências do Simples. Escolha uma competição individual ou por equipes e clique em **Preparar envio (.json)**. A aplicação gera um pacote próprio e registra a revisão original neste navegador. É necessário HTTPS ou localhost para o hash. Não altere a competição original enquanto estiver em colaboração; os outros torneios podem continuar sendo administrados. Guarde também um backup comum completo.

O Host incorporado pode importar o envio e devolver um pacote de retorno compatível. Em **Importar retorno do Host**, escolha esse arquivo, confira a prévia, exporte um backup atual e confirme. Somente a competição original é substituída, preservando seu ID, os outros torneios e as referências dos eventos. Cadastros permanentes não são criados ou alterados pelo retorno. Se o registro local for perdido, cancelado, substituído por um novo envio ou se a competição original divergir, a incorporação será recusada. O registro não integra o backup JSON v10. Não se trata de um arquivo assinado; aceite apenas arquivos confiáveis.

O botão Host abre o painel do servidor local já iniciado. A v3.3.0 permite criar uma competição individual diretamente nesse painel. A transferência continua disponível para migrar uma competição preparada no Local. O [Host](HOST.md) incorporado oferece convites e sincronização LAN no painel próprio. A ampliação das funções integradas e o Live seguem planejados no [Roadmap III](ROADMAP-III.md). Nenhum recurso local requer API externa, internet durante o gerenciamento ou RAM na Discloud.

---
**Desenvolvido por Prof.º Vinícius de Moraes © 2026**

Na v3.3.1, o Host também possui equipes, cadastro permanente, eventos multicategorias, documentos individuais, grupos de premiação, estatísticas e backup geral. Consulte [Host](HOST.md) para os limites de migração e os procedimentos.

A v3.3.2 permite importar backups no Host, gerar documentação coletiva em ambos os ambientes e ajustar folgas e pareamentos suíços no Host. Consulte [Host](HOST.md).
