# ChessKing 3.9.3 — Gerenciador único

## O que mudou

A página inicial da PWA HTTPS, Desktop e Android com Host é o catálogo comum.
A lista reúne competições individuais e coletivas locais e Live autorizadas,
sem separar as modalidades em listas. A busca ignora maiúsculas e acentos.
O filtro de arquivados é comum; na PWA clássica os torneios não possuem todos
os mesmos recursos de arquivamento do SQLite e do Live.

- Local: torneio no armazenamento deste dispositivo (navegador ou SQLite).
- Host: o mesmo torneio SQLite, com sessão ativa e rede local habilitada.
  Desligar a rede não duplica nem remove os dados. A etiqueta indica a
  disponibilidade da rede, não que um convite tenha sido criado.
- Live: torneio cuja autoridade é o projeto Supabase já configurado.
  A autenticação e os privilégios continuam obrigatórios.

O filtro não junta torneios distintos por nome ou ID: as identidades incluem
a origem e o papel. A listagem local funciona sem Supabase. Ao entrar por
convite, os registros locais não são renderizados. Se a consulta online falhar,
os registros locais permanecem disponíveis.

O botão + Torneio permite escolher armazenamento e tipo. No aplicativo
nativo, a criação local continua no formulário SQLite; no navegador, nos
formulários locais individual e coletivo. O formulário online tem as opções
de número de rodadas e cor inicial do motor compartilhado. A classificação
do organizador Live passa a usar as linhas completas de classificação do
mesmo motor e os quatro indicadores usados pelos editores locais.
Árbitros continuam com projeções restritas aos seus privilégios.

## Atualização

Aplique o ZIP de atualização na raiz do repositório, preservando o
modules/live/project-config.js, as Actions Variables e os Secrets existentes.
Não é necessário enviar SQL nem publicar outra Edge Function. Mantenha a
migração 009. Os workflows de Windows/Android continuam manuais; os testes
continuam automáticos.

## Roteiro de homologação

1. Abra PWA, Desktop e APK Host. A página inicial deve ser Todos os torneios.
2. Sem internet, crie uma competição individual e uma coletiva Local; registre
   resultados e volte ao catálogo. Confirme os dados sem duplicatas.
3. No Desktop e Android, habilite a rede privada. Confirme a etiqueta Host
   nos torneios com sessão ativa; desligue a rede e confira Local e os dados.
4. Entre no Live. Os torneios online devem surgir na mesma lista, ordenados
   por nome, sem esconder os locais. Teste busca e filtros por modalidade.
5. Crie um torneio Live, escolha rodadas automáticas/manuais e cor inicial,
   confira os quatro indicadores, classificação detalhada e resultados.
6. Entre por convite em outro aparelho. A visão de árbitro não deve exibir
   a lista e os atalhos locais. Teste a fila, atualização e saída.
7. Teste arquivamento/restauração/exclusão Live; no editor SQLite, use as
   operações protegidas existentes. Faça backup antes de excluir.
8. Na PWA, confira que, após a instalação e cache completos, o catálogo e
   os editores locais continuam abrindo offline.

## Pendências para a v4.0.0

A autoridade de gravação ainda é única por torneio; não há migração
automática Local↔Live nem edição simultânea em ambos os armazenamentos.
Os editores preservam controladores próprios para as operações específicas
e as ferramentas locais (cadastro, eventos, dados antigos, backups).
A próxima fase deve consolidar os controles e fluxos de criação/edição,
auditar paridade de relatórios e configurações e definir uma publicação
explícita e protegida de torneios existentes no Live, sem duplicação
silenciosa. A homologação física nas três plataformas continua necessária.
