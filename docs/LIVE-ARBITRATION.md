# ChessKing Live 3.8.2 — arbitragem
Aplique somente sobre o schema 006 aprovado. A migração 007 é aditiva; não apaga torneios, membros nem resultados. Convites antigos continuam funcionando por link e começam com somente o privilégio de lançar resultados.

## Implantação
1. Faça backup do projeto e mantenha a versão anterior disponível.
2. Envie o pacote de atualização ao GitHub. Aguarde o workflow de testes integrado, incluindo o job PostgreSQL. Não use o Live durante a atualização.
3. No SQL Editor do Supabase execute `supabase/migrations/202612280007_live_arbitration.sql` uma única vez, somente após os testes passarem.
4. Execute `supabase/tests/verify-arbitration.sql`. Deve retornar OK e schema 7.
5. Execute manualmente Publicar ChessKing Live (deploy-live). Não altere secrets existentes.
6. Reabra a PWA e confirme versão 3.8.2; em Dados e backups, verificar conexão deve exibir schema 7.

## Testes em dispositivos
- Convidar um árbitro com permissões padrão. O link (24 h), QR e código (15 min) ficam ocultos; só são mostrados/copiados no momento da emissão. O código CK de 12 símbolos aleatórios exige configurar o mesmo projeto Supabase primeiro. O QR do link leva essa configuração pública. O código suporta seis tentativas por minuto por identidade. Não publique links/códigos de árbitros.
- Marcar todos os privilégios. Em equipes, apenas os compatíveis aparecem habilitados; selecionar intervalo desabilita ações que exigem todas as mesas. Um convidado sem privilégios fica com leitura do escopo.
- Testar duas mesas independentes, correções autorizadas e bloqueadas, conferência/reabertura, geração, avanço em eliminatórias, restrição por mesa e revogação de acesso.
- Editar permissões durante lançamento em outro aparelho: a revisão aumenta e protege contra gravações obsoletas. O árbitro atualizado recebe nova lista de permissões e precisa conferir seleções antigas.
- Registrar, resolver e reabrir ocorrências individuais. O organizador consulta as 200 operações e eventos de acesso mais recentes, sem hashes ou códigos. A auditoria preserva o nome do árbitro nos novos recibos. Em recibos anteriores à migração, o nome atualmente vinculado à identidade pode diferir do histórico.
- Testar expiração e revogação do código e link; cada convite tem uma única identidade de destino. Depois de expirar o código, o link ainda pode funcionar até a expiração normal.
- Testar cópias/backup e Display já existentes. Não é necessário gerar Windows ou Android nesta etapa.

O código não substitui a identidade Auth: o servidor ainda verifica a identidade e as permissões; rate limit por identidade, não por IP, e 60 bits aleatórios. O limite de 100 convites por torneio permanece. A autorização granular não delega administração de participantes, configurações, backup ou auditoria global.
