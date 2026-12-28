# v3.8.0 — dados, recuperação e participantes

1. Atualize o repositório. Aguarde os testes integrados Linux/Windows e PostgreSQL isolado.
2. No Supabase já configurado, aplique somente `supabase/migrations/202612280006_live_data.sql` e depois `supabase/tests/verify-data.sql`. Resultado: schema 6, protocol 1, phase data, collaboration/display/backup true.
3. Execute Publicar ChessKing Live (manual) e aguarde o GitHub Pages. Feche e reabra as abas para atualizar o cache até v3.8.0. Não limpe a fila nem o armazenamento de autenticação. Não altere Secrets e não compile Android/Windows.

## Testar
- Individual: incluir jogador, editar nome, turma, Elo, categoria, escola e idade; inscrição em lote (nome;Elo;club;categoria;escola;idade), pausa/ativação antes ou entre rodadas suíças, exclusão antes da primeira rodada; Elo inicial protegido após início.
- Equipes: incluir, editar e excluir equipe antes da primeira rodada; conferir que a edição fica bloqueada após início.
- Dados e backups: baixar JSON de torneio em andamento e finalizado; importar pelo Core Local sem sobrescrever outros torneios, e importar uma cópia no Live. Conferir nomes, resultados, classificação e rodadas. CSV de classificação e mesas atuais. O JSON exporta apenas estado confirmado, nunca dados ainda na fila.
- Importar somente backup ChessKing v10 com uma competição, individual ou coletiva, até 2 MiB. Cópia recebe nova identidade e mantém origem; não reutiliza convites, ACL, tokens, recibos ou Display. Arquivo contém informações pessoais de participantes e deve ser protegido. Não edite duas autoridades em paralelo e não espere sincronização automática entre cópias. Reimportação intencional cria outra cópia; reenvio na mesma aba após falha usa a mesma identidade. Após recarregar, confira catálogo antes de tentar novamente.
- Arquivar no catálogo, alternar para arquivados, abrir/exportar, desarquivar. Arquivo é organização do catálogo do dono; NÃO encerra a sessão, não revoga árbitros ou espectadores, nem bloqueia edição. Revogue separadamente se desejar encerrar acesso. Sem exclusão automática ou garantia de retenção do provedor.
- Conferir convites, placares simultâneos e Display da etapa anterior. Testar com organizador e árbitro; árbitro não pode importar, arquivar ou exportar backup.

## Limites
Backup de uma competição, não backup completo da conta. CSV de mesas atuais, não relatórios completos. Recuperação é cópia explícita, não restauração do banco ou dos recibos. Não há keep-alive nem promessa de disponibilidade; quando rede ou banco estiverem indisponíveis, não perder a fila existente e usar backup anterior se necessário. Ainda faltam as etapas documentadas em [Roadmap III](ROADMAP-III.md).
