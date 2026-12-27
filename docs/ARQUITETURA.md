# ChessKing — Organização do código (v3.6.0)

O Core continua estático, sem build, sem servidor obrigatório e sem dependências externas. O GitHub Pages mantém os endereços existentes. `npm run build:web` gera uma distribuição estática por lista explícita de arquivos, sem servidor, SQLite ou segredos; não muda automaticamente o modo de publicação. As páginas públicas e o manifesto permanecem nos mesmos endereços, preservando o escopo e a identidade da PWA.

| Local | Responsabilidade |
|---|---|
| `index.html` | Entrada do gerenciador |
| `display.html`, `documents.html`, `statistics.html` | Entradas públicas dos módulos de apresentação, documentos e estatísticas |
| `core/app.js` | Orquestração da interface e edição dos torneios |
| `core/engine.js` | Motor de competições individuais |
| `core/tournament.js` | Configuração, construção, inscrições e situação ativa de jogadores compartilhadas |
| `core/interface.js` | Preferências, quadros visuais e utilitários de interface (PWA e Gerenciador) |
| `modules/players/` | Cadastro permanente, Elo, categorias e premiações |
| `modules/teams/`, `modules/events/` | Competições coletivas e agrupamentos multicategorias |
| `modules/arbitration/` | Conferência, diagnóstico e auditoria |
| `modules/backup/`, `modules/exchange/` | Backup JSON e intercâmbio TRF/CSV |
| `modules/connectivity/` | Provedores Local/Host, controle de revisões confirmadas e transferência manual; veja [protocolo](PROTOCOLO.md) |
| `modules/display/`, `modules/documents/`, `modules/statistics/` | Lógica reutilizável e controladores das páginas auxiliares |
| `assets/css/`, `assets/icons/` | Estilos e ícones |
| `docs/`, `tests/` | Documentação e testes Node.js |
| `sw.js`, `manifest.webmanifest` | Cache offline e identidade da PWA |
| `.nojekyll` | Publicação estática direta no GitHub Pages |

Os scripts de lógica reutilizável conservam a exportação CommonJS/UMD existente, quando aplicável; as páginas carregam scripts clássicos na ordem das dependências. `core/app.js` continua sendo o controlador central: a reorganização não o divide nem converte a aplicação para módulos ES. Os caminhos dos scripts em HTML são relativos às páginas, não à raiz do domínio. As dependências locais de CommonJS são relativas ao arquivo que faz a importação.

O Host incorporado importa diretamente os motores do Core, sem cópia em `vendor/chessking/`. A mudança de caminhos não modifica o contrato de transferência v1, o backup JSON v10, os identificadores das competições nem a chave `chessking-v1`. O Host oferece uma interface de organização integrada visualmente ao Core, com criação e inscrições individuais compartilhando core/tournament.js e os motores. A interface Local completa também é servida em /local/ no loopback. Os módulos avançados e o Live ainda serão integrados.

Ao acrescentar ou mover um recurso usado no navegador, ajuste os HTML correspondentes, o manifesto se necessário, a lista de cache em `sw.js` e os testes. Execute `npm test` com Node 22.13+ para as suítes Core, Host e integração. Preserve os quatro endereços públicos e a identidade da PWA.

## Servidor e distribuições

| Local | Responsabilidade |
|---|---|
| `server.js` | Entrada do Host, portas e ciclo de vida |
| `server/host/` | SQLite, HTTP, operações, permissões, SSE, exportações e QR |
| `server/host/frontend/` | Painéis próprios do Host, árbitro e Display |
| `platforms/windows/` | Lançador Go portátil |
| `vendor/qr/` | Biblioteca QR e respectivas licenças |
| `tests/host/`, `tests/integration/` | Regressão do Host e integração |
| `scripts/` | Testes com prazo, build Windows e staging Web |

O SQLite continua em `data/chessking-host.db`, e a administração continua restrita ao loopback. O servidor administrativo serve também o Core estático em /local/, com cache restrito ao escopo dessa rota. A porta LAN continua sem acesso ao editor Local ou administrativo. A PWA publicada e o Local servido pelo Host têm origens diferentes; os torneios Local e SQLite permanecem independentes. A distribuição web não contém o servidor; a distribuição Host incorpora os módulos compartilhados e o runtime. O repositório auxiliar permanece como referência até validação real.

O módulo server/host/catalog.js agrega snapshots confirmados das sessões, preserva origens e valida grupos multicategorias. O SQLite possui catálogo e recibos próprios; relatórios /reports reutilizam os módulos Web em modo somente leitura, fora do escopo de cache /local/.

server/host/backup-import.js planeja importações sem mutar o banco; a confirmação verifica token de revisão, valida pacotes antes da transação e grava recibo junto com os dados. Documentos coletivos reutilizam o motor ChessTeams e CSS de documentos.


## Desktop Windows (3.4.0)

A pasta platforms/desktop contém o processo principal Electron, a política de navegação e a supervisão do processo Node. O frontend não recebe API nativa nem acesso ao Node; usa os mesmos endpoints e páginas de antes. A administração escuta apenas 127.0.0.1:8080. A colaboração escuta 8081 somente após consentimento. Um canal IPC privado do processo filho sinaliza inicialização e solicita desligamento; o processo filho também encerra ao perder o canal. A interface Local usa o armazenamento persistente do perfil Desktop, separado do SQLite e de navegadores externos.


## Distribuição Windows (3.4.1)

scripts/build-windows.ps1 verifica os runtimes, personaliza o EXE com rcedit verificado e testa a edição portátil. scripts/build-installer.ps1 usa o Inno Setup para instalar os mesmos arquivos, excluindo o lançador legado, e verifica instalação, execução, reinstalação e desinstalação no runner Windows hospedado. O marcador chessking-installed.flag distingue a edição instalada. O módulo storage.cjs resolve a pasta persistente fora dos binários; na portátil mantém o caminho histórico. Não há migração automática nem updater.

A plataforma Android em `platforms/android/` empacota o Core diretamente via `scripts/build-android-assets.cjs` e adapta o provedor Local para um snapshot SQLite nativo, sem duplicar motores. O Host relacional continua no servidor Node; veja [Android](ANDROID.md).

## Fundação Live

`supabase/migrations/` contém a migração isolada; `server/live/foundation.cjs` é a orquestração confiável experimental, ainda sem endpoint; `scripts/check-live.cjs` é a sonda manual pública; `tests/live/` contém os testes SQL exclusivos de ambiente descartável. Nenhum deles é publicado no pacote Web estático.
