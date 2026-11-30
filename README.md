# ♞ ChessKing — Gerenciador de Torneios de Xadrez

https://mestreudk.github.io/ChessKing/

**Versão 1.0.0 · PWA estática · Vinícius Oliveira Moraes © 2026**

Organizador de torneios escolares, amistosos e de clubes, inspirado no sistema suíço. Funciona em celular e computador, sem backend, sem dependências externas e sem conta.

## Publicação no GitHub Pages

1. Crie um repositório público, por exemplo `ChessKing`.
2. Extraia o ZIP e envie os arquivos da raiz (incluindo `index.html`, JS, CSS, manifest, ícones, `sw.js` e `.nojekyll`) para a branch `main`.
3. No GitHub, abra **Settings → Pages → Build and deployment → Deploy from a branch**.
4. Selecione `main` e `/ (root)` e clique em Save.
5. O endereço típico, caso use o repositório ChessKing, será `https://mestreudk.github.io/ChessKing/` (não publicado automaticamente).

Pode testar abrindo `index.html` localmente; para PWA/offline, use HTTPS ou um servidor local (`python -m http.server 8000`, depois `http://localhost:8000`). No Android, abra o site no Chrome e selecione Instalar aplicativo ou Adicionar à tela inicial. O primeiro acesso precisa de conexão; aguarde o carregamento completo.

## Uso

- Crie um torneio, selecione quantidade de rodadas automática ou manual.
- Cadastre nome, Elo inicial opcional e turma/clube. Inscrição em lote aceita `Nome;Elo;Turma`, um jogador por linha.
- Gere a primeira rodada. A ordem inicial usa Elo decrescente; empates e jogadores sem Elo seguem a inscrição. A cor inicial pode ser sorteada.
- Lance 1–0, ½–½, 0–1 ou W.O.; folgas recebem os pontos definidos nos ajustes. Só gere a próxima rodada após concluir a atual.
- Consulte classificação, tabela cruzada e histórico. Exporte CSV ou imprima/salve em PDF usando o diálogo do navegador.
- Corrija a última rodada diretamente; para corrigir rodadas anteriores, desfaça as posteriores (seus resultados serão apagados). Pause/reative participantes entre rodadas. Novas inscrições e alterações de Elo inicial ficam bloqueadas depois do início.
- Exporte backups JSON periodicamente. A importação cria cópias como novos torneios, sem sobrescrever existentes. Os dados ficam no armazenamento local do navegador; não há sincronização entre aparelhos.

## Motor e limitações

O motor é uma implementação independente e simplificada, não é o sistema Dutch oficial nem homologado pela FIDE. A primeira rodada divide a lista de Elo em duas metades; nas seguintes, busca pares sem repetição por pontuação semelhante, preferência de cor e distância na ordem inicial. Usa busca com retrocesso limitada a 90 mil nós. Tenta evitar três cores consecutivas e desequilíbrio maior que dois; se necessário, flexibiliza cores com aviso. Não força revanche se não encontrar solução. A folga prioriza jogadores de menor pontuação/ordem e que não receberam BYE ou vitória sem jogar. A sugestão de rodadas é ceil(log2(N)), limitada pela quantidade de oponentes possíveis (uma orientação, não garantia de solução). Suporta até 200 inscritos e 50 rodadas configuradas; emparceiramentos complexos podem exigir menos rodadas.

Buchholz, Buchholz Cut-1 e Sonneborn-Berger usam apenas adversários de partidas efetivamente jogadas, sem adversários virtuais nem ajustes oficiais de rodadas não jogadas. Vitórias por W.O. entram na contagem local de vitórias; a folga não. Classificação empatada em todos os critérios usa Elo inicial e ordem de inscrição. Δ Elo é estimativa local pelo fator K selecionado, com Elo inicial fixo; não é rating FIDE nem ranking persistente entre torneios. Não calcula variação de rating para partidas sem Elo informado, folgas ou W.O. Para torneios oficiais, use um motor homologado e regras oficiais de desempate.

Referências: [Regras suíças básicas FIDE](https://handbook.fide.com/chapter/C0401202507), [sistema Dutch](https://handbook.fide.com/chapter/C0403202602), [desempates](https://handbook.fide.com/chapter/TieBreakRegulations032026).

## Arquivos

`index.html` (interface), `style.css` (layout), `engine.js` (motor), `app.js` (gerenciamento), `manifest.webmanifest` e `sw.js` (PWA), ícones e `tests/engine.test.cjs` (testes locais com Node.js).

Executar testes: `node tests/engine.test.cjs`.
