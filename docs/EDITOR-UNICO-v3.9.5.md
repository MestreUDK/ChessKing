# ChessKing v3.9.5 — Editor comum, segunda fase

## O que mudou

O módulo `modules/connectivity/manager-round.js` contém a apresentação das
mesas, seleção de resultado, estados de pendência, filtros, ações de mesa,
formulário de folga e prévia de conferência. O CSS é compartilhado.
PWA, Android e Desktop consomem os mesmos arquivos por meio do Core,
Host e Live. Os convidados Host também usam o mesmo componente.
As páginas de visualização não ganham ações de escrita.

No Local a seleção exige Salvar, como já acontece no Host e Live.
Seleções ainda não salvas são conservadas em memória enquanto o torneio,
rodada, confronto e resultado-base correspondem; podem ser descartadas.
A busca e filtro não escondem seleções. O Host mantém os controles das
mesas inalteradas montados e informa quando a mesa ou permissão muda.
O Live mantém a seleção e a revisão de origem para os comandos existentes.
O sistema continua distinguindo seleção, fila e resultado confirmado.

A conferência exibe as mesas antes de confirmar e solicita motivo
para reabrir. A opção de observação personalizada do Core continua
disponível localmente; não se inventa campo remoto sem suporte no protocolo.
O fechamento e a reabertura continuam sujeitos ao servidor e à revisão.
Os convidados com escopo parcial veem somente as mesas autorizadas.

## Homologação manual

1. Na PWA, crie torneio individual com 6 jogadores, gere a rodada,
   selecione 1-0 na mesa 1 sem salvar, escolha empate na mesa 2 e salve.
   Confira que a seleção da mesa 1 permanece. Teste filtro de pendentes,
   busca por nome com acentos, descarte e nova seleção.
2. Teste limpar um placar registrado, inverter cores de mesa pendente,
   folga do suíço e W.O. Teste mata-mata: W.O. duplo não aparece,
   empate exige decisão de avanço no formato aplicável.
3. Conferir: não confirmar uma rodada incompleta, marcar a confirmação,
   tentar alterar mesa protegida, reabrir com motivo, corrigir e reconferir.
4. Repita no Host por Android e Windows, com árbitro convidado em outro
   dispositivo, salvando mesas diferentes simultaneamente. Confirme o
   resultado oficial e a fila local. Teste árbitro com escopo parcial.
5. Repita no Live: organizer e convidado, com atualização automática,
   seleção não salva e reconexão. Não confunda seleção com resultado gravado.
6. Revise histórico de rodadas, todos-contra-todos e torneio coletivo.
   As ações coletivas específicas permanecem nos fluxos anteriores.

## Limites e próximos passos

Não há alteração no SQL ou no código da Edge Function. Não é necessária
nova publicação de backend. Os editores de configurações, equipes, histórico
detalhado de arbitragem, relatórios e a transição entre modalidades ainda
precisam de consolidação. A instalação real em Windows/Android e uso
com Supabase real exigem homologação do organizador.
