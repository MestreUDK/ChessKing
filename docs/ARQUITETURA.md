# ChessKing — Organização do código (v3.1.1)

A aplicação continua estática, sem build, sem servidor obrigatório e sem dependências externas. O GitHub Pages serve a raiz do repositório. As páginas públicas e o manifesto permanecem nos mesmos endereços, preservando o escopo e a identidade da PWA.

| Local | Responsabilidade |
|---|---|
| `index.html` | Entrada do gerenciador |
| `display.html`, `documents.html`, `statistics.html` | Entradas públicas dos módulos de apresentação, documentos e estatísticas |
| `core/app.js` | Orquestração da interface e edição dos torneios |
| `core/engine.js` | Motor de competições individuais |
| `core/interface.js` | Preferências, quadros visuais e utilitários de interface |
| `modules/players/` | Cadastro permanente, Elo, categorias e premiações |
| `modules/teams/`, `modules/events/` | Competições coletivas e agrupamentos multicategorias |
| `modules/arbitration/` | Conferência, diagnóstico e auditoria |
| `modules/backup/`, `modules/exchange/` | Backup JSON e intercâmbio TRF/CSV |
| `modules/connectivity/` | Provedor local e transferência manual; veja [protocolo](PROTOCOLO.md) |
| `modules/display/`, `modules/documents/`, `modules/statistics/` | Lógica reutilizável e controladores das páginas auxiliares |
| `assets/css/`, `assets/icons/` | Estilos e ícones |
| `docs/`, `tests/` | Documentação e testes Node.js |
| `sw.js`, `manifest.webmanifest` | Cache offline e identidade da PWA |
| `.nojekyll` | Publicação estática direta no GitHub Pages |

Os scripts de lógica reutilizável conservam a exportação CommonJS/UMD existente, quando aplicável; as páginas carregam scripts clássicos na ordem das dependências. `core/app.js` continua sendo o controlador central: a reorganização não o divide nem converte a aplicação para módulos ES. Os caminhos dos scripts em HTML são relativos às páginas, não à raiz do domínio. As dependências locais de CommonJS são relativas ao arquivo que faz a importação.

O futuro ChessKing Host poderá reutilizar o motor e os módulos de validação de uma versão específica do Core. A mudança de caminhos não modifica o contrato de transferência v1, o backup JSON v10, os identificadores das competições nem a chave `chessking-v1`. O Host e o Live não são implementados nesta versão.

Ao acrescentar ou mover um recurso usado no navegador, ajuste os HTML correspondentes, o manifesto se necessário, a lista de cache em `sw.js` e os testes. Execute `node --test tests/*.cjs` a partir da raiz. Preserve os quatro endereços públicos e a identidade da PWA.
