# Integração e segurança — ChessKing v3.3.2

## Estado atual

O código do Host v0.4.3-dev foi incorporado ao ChessKing v3.2.0; a interface administrativa ainda é separada. A maturação desta fase inclui convites, permissões, Display, SSE, concorrência por partida, comprovantes idempotentes e fila local. A nova interface usa HTML/CSS/JavaScript sem frameworks externos e mantém os componentes de edição montados ao alternar abas. Isso prepara a reutilização futura, não constitui ainda uma distribuição unificada.

A v3.2.0 foi aprovada pelo mantenedor. A v3.2.1 incorpora a camada de confirmação de operações sem alterar o banco ou o formato dos arquivos. Preserve toda a pasta data e a origem do navegador ao trocar o pacote portátil. Na v3.3.0 o Host cria torneios individuais e serve a interface Local completa. O SQLite recebe a coluna aditiva creation_hash. Preserve backups antes de migrar e não use versões antigas sobre o banco atualizado.

## Proteções e limites

- Administração apenas em 127.0.0.1, validação de Host e Origin, CSRF nas alterações; porta de rede separada e permissões verificadas no servidor. Outros processos locais ainda são considerados confiáveis.
- Credenciais aleatórias, expiração, revogação, hashes, limitação de tentativas; SSE sem credenciais na URL e sem conteúdo privado nos avisos.
- Limites de cabeçalhos, conexões HTTP e SSE, tamanho dos corpos e tempo de requisição. Não garantem resistência a uma rede hostil ou ataque de negação de serviço.
- SQLite com WAL, synchronous FULL e transações de resultado/revisão/auditoria/comprovante. Verificações no início recusam falhas de estrutura e vínculos; não substituem backups ou validação semântica dos campeonatos. Encerramento normal fecha os canais e o banco, com prazo para conexões remanescentes. Queda de energia, falha de disco e encerramento forçado ainda podem causar perda ou indisponibilidade; preserve backups com o processo desligado.
- Não é uma auditoria externa, teste de invasão ou garantia de ausência de vulnerabilidades. Não abra portas do roteador, não desative o firewall nem use rede pública. Atualize o runtime oficial e a distribuição regularmente.

## HTTPS local: decisão técnica

O Node pode servir HTTPS, mas um certificado autoassinado não será automaticamente confiável nos celulares. IPs privados dinâmicos complicam a identidade do servidor, a distribuição da autoridade de confiança e a validade dos certificados. Aceitar avisos de certificado ou desativar a validação não é uma solução segura. Uma janela própria também não protege, por si só, o tráfego LAN dos árbitros e espectadores. Avaliar TLS com uma autoridade local e processo explícito de confiança, ou uma estratégia de identidade e emparelhamento validada para Windows/Android; preservar compatibilidade com navegadores e QR. Nesta versão não há TLS nem configuração automática do firewall. Utilizar somente rede privada confiável.

## Critérios para iniciar a migração

1. Validar a interface v0.4.3 nos aparelhos reais: abas, fila, avisos, preservação de rascunhos, troca de sessão, exportações, revogação e recuperação.
2. Preservar snapshots dos dois repositórios e os backups de dados. Não arquivar o Host antes de verificar equivalência funcional e recuperação de campeonatos antigos.
3. Incorporar o servidor e os módulos compartilhados ao repositório principal, mantendo os endereços do GitHub Pages, a PWA independente e a separação entre armazenamento local e servidor autoritativo. Evitar chamadas HTTP de uma origem HTTPS; servir a interface completa pelo próprio Host quando em colaboração.
4. Criar/adaptar comandos autenticados para criação direta de torneios e cadastros, sem permitir sobrescrita integral e silenciosa dos dados do servidor. Preservar permissões, revisões, recibos e auditoria. Transferência JSON permanece como recuperação/migração opcional, não como fluxo obrigatório futuro.
5. Reutilizar a interface em janela própria no Windows e WebView no Android. Testar seleção nativa, arquivos, clipboard, rotação, armazenamento, rede e ciclo de vida. A compilação Windows continuará via GitHub Actions; Android dependerá de validar runtime/SQLite e serviço em primeiro plano. Árbitros e espectadores continuarão usando o navegador.
6. Após validação cruzada, consolidar a distribuição integrada e decidir sobre arquivamento do repositório auxiliar. Manter modo offline e nenhum custo recorrente obrigatório de hospedagem.

## Migração prática para v3.3.2

- Pare o Host antigo e faça backup da pasta `data/` inteira. Extraia o novo artefato em outra pasta, copie `data/` para ela e abra o novo `ChessKing-Host.exe`. O caminho continua o mesmo e a migração SQLite acrescenta backup_source_id e backup_receipts automaticamente, além das tabelas anteriores. Não retorne para uma versão anterior usando o mesmo banco atualizado. Não execute dois servidores usando o mesmo banco simultaneamente.
- Mantenha o mesmo endereço e porta quando possível, para preservar a origem do armazenamento no navegador. A fila e as credenciais no navegador não estão no SQLite: confirme/descartar conscientemente operações pendentes antes da mudança. Exporte backup JSON do Core antes de atualizar a PWA.
- A chave `chessking-v1`, o escopo PWA, o formato de backup v10 e o protocolo de transferência v1 permanecem. Não há migração automática entre origens ou sincronização bidirecional.
- Atualize apenas o repositório ChessKing principal; preserve o ChessKingHost independente como referência. A criação direta individual e coletiva está disponível na v3.3.1. A janela própria e o Live seguem planejados.

A importação JSON de 3.3.2 é não destrutiva, com prévia, confirmação e recibo. Para migração exata de administração, o backup integral de data desligado continua obrigatório.
