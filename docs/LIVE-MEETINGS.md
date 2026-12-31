# ChessKing 3.9.10 — eventos multicategorias Live

## Atualização do mantenedor
1. Aplique o ZIP de atualização à raiz do repositório v3.9.9. Não remova o banco existente nem altere as variáveis públicas/segredos.
2. No projeto Supabase já configurado, execute somente `supabase/migrations/202612310010_live_meetings.sql` no SQL Editor. A migração 010 pressupõe 001–009 aplicadas, é transacional e executada uma vez. Faça backup antes.
3. Execute `supabase/tests/verify-meetings.sql`. Esperado: OK — Live eventos multicategorias, isolamento e privilégios; protocolo 1, schema 10, phase meetings, meetings true, colaboração true.
4. Confirme os testes normais do GitHub Actions (incluindo PostgreSQL isolado). Não execute os arquivos de tests/live no projeto de produção.
5. Execute manualmente **Publicar ChessKing Live (manual)**, workflow deploy-live.yml, no commit 3.9.10. Não há novo segredo ou variável. A Edge Function anterior continua compatível com 010; o novo painel precisa da versão atualizada da função.
6. Atualize a PWA e gere Android e Windows manualmente, quando desejar. Compilação e release não disparam por push.

## Fluxo de teste
- Organizador: abra Meus torneios, conecte-se ao Live e clique em Eventos multicategorias · Live.
- Crie um evento, associe um torneio individual e um coletivo, salve. Volte após sair e entrar na conta: o evento persiste no Supabase.
- Abra o evento; consulte o mapa com dados confirmados. Até 50 competições por agrupamento; até 200 agrupamentos por conta. A consulta sob demanda é limitada a 32 MiB e não sincroniza alterações automaticamente; use Atualizar mapa.
- Ajuste o início de cada intervalo, ou use Distribuir mesas. Sobreposições aparecem explicitamente e bloqueiam CSV de mesas. O mapa usa as últimas rodadas disponíveis, sem mudar números internos, emparelhamentos ou resultados. A capacidade reserva mesas conforme o motor comum; novas inscrições podem alterar intervalos.
- Confira nomes repetidos (possíveis homônimos) e vínculos por cadastro; CSV de premiação identifica situação final ou parcial. Abra uma competição pelo painel e volte ao catálogo.
- Edite o mesmo evento em dois dispositivos: edição concorrente com versão obsoleta deve falhar, sem sobrescrever a revisão mais recente. Cancele e atualize o evento para recuperar.
- Com outra conta ou árbitro, confirme ausência de acesso aos agrupamentos alheios. A RPC de gravação é exclusiva da Edge Function com ator validado por Auth; tabelas privadas têm RLS sem políticas de acesso direto. Chaves estrangeiras impedem vínculo com torneios de outra conta ou tipo divergente.
- Exclua somente o agrupamento e confirme que suas competições permanecem. A exclusão definitiva de um torneio arquivado exige desvinculá-lo de todos os eventos. Nenhum resultado é apagado por editar/excluir agrupamento.

## Limites e continuidade
- O painel associa apenas torneios Live da própria conta, não transfere dados Local/Host e não permite autorizar árbitros para um agrupamento; os privilégios continuam por competição.
- Relatórios CSV usam instantâneos por competição, não uma transação global simultânea. Não representam classificação definitiva quando há rodadas abertas.
- Backups individuais existentes continuam válidos. Backup/restauração integral de agrupamentos e conta Live, equivalência do Elo de inscrição, metadados em lote e impressão dedicada do mapa ficam para a consolidação posterior.
- Testes Node e verificação do bundle Edge executados no ambiente de desenvolvimento; PostgreSQL/Supabase real, renderização em navegador e compilação dos APK/Windows requerem homologação. O CI contém testes SQL adicionais.

