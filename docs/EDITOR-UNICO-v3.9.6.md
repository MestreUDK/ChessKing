# ChessKing v3.9.6 — Editor comum, terceira fase

Local clássico, Host e Live usam o mesmo módulo manager-settings.js e CSS.
A criação permite selecionar individual/equipes e os campos mudam conforme
o formato. A validação individual usa o construtor do Core. A criação Host
mantém a tentativa persistente e o Live mantém seu identificador de operação.
Os ajustes individuais usam os mesmos critérios, modelos, predefinições,
reordenação, calendário automático e confirmação de mudanças após iniciar.
As operações continuam submetidas à autoridade e revisão de cada provedor.
Não há modificação de schema, Edge Function ou configuração pública.

Cadastro coletivo: um integrante por linha (vírgulas podem fazer parte do nome),
contagem de titulares e reservas, filtro por nome, capitão ou integrante,
edição antes de começar e escalação sem repetir o mesmo atleta. No Local
clássico, a exclusão coletiva passa à aba Ajustes. As regras coletivas
permanecem definidas na criação, sem novo comando remoto.

## Homologação manual
1. Em Local, Host e Live, crie torneio individual suíço automático e manual.
   Teste todos contra todos e eliminatórias; verifique os campos automáticos.
2. Abra Ajustes, altere nome, modelo, ordem dos desempates e K; confira se
   reabrir mantém os valores. Após gerar a rodada, formato e cor devem ficar
   protegidos e a alteração de regras deve exigir confirmação.
3. Crie torneio de equipes a partir do mesmo formulário. Cadastre dois
   titulares e um reserva por equipe, inclua um nome com vírgula, busque pelo
   nome do reserva, edite antes de começar e gere a rodada.
4. Abra a escalação, teste a troca por reserva e rejeição de atleta repetido.
   Após lançar um resultado, a escalação deve continuar protegida.
5. Reabra torneios existentes e confira a persistência. Teste em modo claro
   e escuro, em Android e Desktop. Compile somente quando quiser validar
   a entrega nativa: os workflows de empacotamento são manuais.

Próxima fase: classificação, premiações, relatórios e documentos comuns.
