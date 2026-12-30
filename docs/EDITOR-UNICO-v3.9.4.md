# ChessKing v3.9.4 — Editor comum, primeira fase

## Arquitetura

O catálogo comum da v3.9.3 permanece. O novo módulo
modules/connectivity/manager-editor.js é carregado pela PWA, pelo painel
Host/SQLite e pelo Live, com a mesma folha assets/css/manager-editor.css.
Ele materializa os controles reais de jogadores:

- tabela, ordenação, busca com normalização de acentos e ações contextuais;
- formulário de participante, incluindo bloqueio do Elo inicial em edição;
- inscrição em lote, seleção de campos, predefinições e contagem;
- perfil, histórico e critérios de desempate.

As rotinas de envio são injetadas pelo editor chamador. A PWA mantém o
armazenamento e a auditoria local; o Host mantém SQLite, fila, revisões
e SSE; o Live mantém autenticação, fila, revisões e Realtime. O componente
não possui acesso a credenciais nem realiza alterações por conta própria.
O Live verifica a revisão que abriu o formulário antes de confirmar
mudanças. O seletor de resultados exige seleção explícita, e o filtro
não oculta seleções ainda não gravadas.

## Interface

No Live, os modos Simples e Avançado usam a mesma preferência
chessking-interface-v1. No Simples, o organizador pode personalizar
Premiações, Arbitragem e Display; os demais controles necessários seguem
disponíveis. Os árbitros não recebem a tabela ou os formulários privados
de participantes, independentemente da preferência.

## Homologação

1. Atualize os arquivos na raiz do repositório. Preserve as chaves e a
   configuração pública do projeto Supabase. Nenhum SQL novo é necessário.
2. Abra um torneio individual em Local na PWA, Host no aplicativo e Live.
   Compare a tabela de jogadores, as colunas, a busca, a janela de edição
   e o perfil ao clicar no nome.
3. Inscreva dois jogadores usando Nome e idade, depois use Só nomes e
   Todos os campos. Conferir validação de campos e total de inscritos.
4. Gere uma rodada. Edite os demais campos de um jogador, sem alterar
   o Elo inicial bloqueado. Teste pausa, ativação e folgas quando permitidas.
5. No Live, filtre as mesas e marque Somente pendentes. Confira que uma
   partida nova não tem resultado preselecionado; selecionar um resultado
   ainda não deve alterar a classificação até o envio confirmado.
6. Abra uma edição de participante no Live e altere o torneio em outro
   dispositivo; tente salvar. A edição deve exigir reabertura em caso de
   revisão diferente, preservando as alterações já confirmadas.
7. Entre por convite de árbitro para verificar que o filtro de partidas
   funciona apenas nas mesas autorizadas e que não há acesso aos dados
   privados de inscrição.
8. Troque Modo Simples e Avançado, personalize os módulos e confira a
   preferência ao navegar entre as telas do mesmo dispositivo.

## Pendências

Esta é uma fase incremental do editor único. Os editores de equipes,
criação de torneio, histórico, ajustes de regulamento, relatórios e
cadastro permanente ainda possuem controladores ou interfaces específicas.
Os diferentes armazenamentos continuam sendo autoridades distintas; não
foi adicionada migração automática de torneios entre Local e Live.
A homologação física de Android/Windows e Supabase real é necessária.
