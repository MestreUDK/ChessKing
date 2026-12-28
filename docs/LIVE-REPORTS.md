# ChessKing Live 3.8.3 — relatórios e cadastro permanente
Aplique sobre o schema 007 aprovado. A migração 008 é aditiva. Nenhum torneio, convite ou resultado será apagado.

## Implantação
1. Faça backup do projeto. Envie o ZIP de atualização ao GitHub, mantendo os caminhos. Aguarde testes integrados e PostgreSQL. Não use o Live durante a implantação.
2. Execute uma vez `supabase/migrations/202612280008_live_registry.sql` e depois `supabase/tests/verify-registry.sql`. Deve retornar OK, schema 8.
3. Execute manualmente Publicar ChessKing Live (deploy-live). Não altere secrets. Reabra a PWA até aparecer v3.8.3. Em Dados e backups, verificar conexão deve mostrar schema 8.
4. Não gere APK ou Windows neste estágio; o build segue manual.

## Homologação
- Cadastro permanente no catálogo: criar, editar, pesquisar, arquivar, reativar. Outro organizador e um árbitro não podem consultar esses dados. Use a inscrição por cadastro e teste o vínculo/desvínculo de um participante já existente; não altera o Elo inicial nem os resultados. Um cadastro arquivado não pode ser inscrito/vinculado novamente. Os nomes/Elos já inscritos são snapshots históricos. O Elo base é manual; as estatísticas calculam a evolução estimada sem sobrescrevê-lo.
- Premiação: grupos geral, categoria, escola, clube e idade; configurar quantidade, ordenar, exclusividade e colunas. Conferir classificação e exportar CSV, inclusive após conclusão. Aplicam-se os mesmos critérios do Local. Equipes mantêm as premiações coletivas da central de documentos.
- Dados e backups: classificação CSV completa, rodadas CSV, participantes e tabela cruzada individuais; metadados e TRF16/26 (subconjunto, não homologado FIDE). Guardar JSON para restauração completa. O TRF não preserva chaves eliminatórias.
- Documentos: abrir via Dados e backups e gerar súmulas, listas, certificados e demais modelos existentes do Local. Personalizar instituição, assinaturas e logotipo; imprimir/PDF ou baixar HTML. O relatório consulta dados confirmados da conta organizadora, não o armazenamento Local. Voltar ao Live pelo link.
- Estatísticas: abrir pelo catálogo para histórico de torneios próprios e arquivados ou pelo torneio para recorte individual/coletivo. Perfil, comparação, grupos e CSV reutilizam o motor comum. Histórico geral limitado a 50 torneios/32 MiB de snapshots; acima disso use a competição específica. Não mescla contas ou projetos. A ordem das cópias por identidade é estável, não cronológica; o motor deduplica origens concluídas.
- Cadastro opera até 5.000 registros por conta, com busca e exibição de 150 por recorte. O cadastro independente não é incorporado integralmente em backup de torneio; somente vínculos e snapshots daquele torneio. Exporte o cadastro separado em JSON para consulta/guarda (restauração em lote ainda não implementada). Registros importados permanecem vinculados ao backup original, sem criação silenciosa de cadastros na conta.
- Retenção: arquivamento reversível; sem exclusão automática de dados. Acompanhe limites do projeto Supabase; verifique disponibilidade na área Dados e backups. Não foi criado keep-alive automático nem promessa de disponibilidade contínua.

A próxima etapa é a integração Live nas plataformas nativas e revisão de paridade, não uma homologação automática dos recursos em um ambiente real.
