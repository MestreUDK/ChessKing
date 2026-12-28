# ChessKing Live 3.8.1 — gestão de torneios

Esta etapa amplia a interface Web Live (PWA). Usa os comandos administrativos já presentes no servidor e a mesma validação do Local/Host. Continua experimental; esquema 6 e protocolo 1, sem SQL adicional ou novo deploy da Edge Function. Não altera dados locais, configuração do Supabase, assinatura ou workflows de compilação.

## Atualizar
Aplique o ZIP de atualização sobre o repositório v3.8.0 mantendo os diretórios. Aguarde os testes integrados e a atualização do cache PWA. Windows e Android continuam com compilação manual; a integração nativa Live completa é uma etapa posterior.

## Roteiro de homologação
1. Crie um torneio suíço individual. Em Ajustes, edite nome, rodadas, cor inicial, K, folga e ordem dos desempates. Após iniciar, sistema/cor inicial ficam protegidos.
2. Cadastre número ímpar de jogadores; selecione uma folga solicitada antes da rodada. Teste emparceiramento manual, nomes repetidos, folga e troca de cores. Exceções de cor/folga exigem justificativa; confrontos repetidos são recusados.
3. Lance resultados, limpe um resultado confirmado, altere confrontos somente após limpar resultados, confira e reabra com motivo. Exija conferência antes de avançar. Desfazer última rodada requer confirmação e restaura solicitações de folga.
4. Consulte Histórico por rodada e jogador. No turno único/turno e returno, reabra uma rodada anterior se conferida e corrija seu resultado; no suíço histórico a correção direta é bloqueada para proteger os emparceiramentos.
5. Crie competição coletiva, ajuste escalações antes dos resultados, teste emparceiramento manual suíço, correções/limpeza de tabuleiro e desfazer última rodada. Histórico exibe partidas e desempenho individual. Ajustes coletivos apresentam as regras, sem um comando de edição geral.
6. Com dois dispositivos, abra um formulário e confirme uma alteração no outro. A operação estrutural da revisão antiga deve ser recusada; feche e reabra. Resultados já selecionados precisam ser gravados ou descartados antes de uma alteração estrutural.
7. Verifique que árbitros convidados continuam sem os controles administrativos. A ampliação de privilégios granulares, ocorrências e convites é a próxima etapa.

Todas as alterações passam pela fila e confirmação do servidor. Uma confirmação visual não equivale a uma gravação até o recibo chegar. Se a operação for bloqueada, confira a fila e descarte/atualize antes de tentar outra. 
