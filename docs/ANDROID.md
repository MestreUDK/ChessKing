# ChessKing Android — v3.6.0 (base física v3.5.11)

A edição Android Host abre o Gerenciador relacional SQLite também offline, com rede LAN opcional. A edição Cliente, sem runtime embarcado, mantém o Core clássico offline e o cliente LAN. Ambas funcionam sem GitHub Pages, Termux ou conta. O snapshot JSON do Local clássico permanece no SQLite nativo privado para migração, sem gravações pela edição Host. Android 8.0 (API 26) ou superior, com Android System WebView atualizado.

**Limites:** o Local clássico usa snapshot; o novo Gerenciador usa o banco relacional do Host. Não copie arquivos .db entre plataformas. Migração por backup JSON, com prévia. A autoridade do torneio permanece no dispositivo que o hospeda. O Gerenciador no celular é experimental e depende do runtime incluído no APK e do aplicativo aberto; a rede privada é necessária somente para colaboração LAN. O modo Live/Supabase permanece no roadmap; a integração será revalidada no Desktop e Android.

## Gerar APK pelo GitHub Actions

1. A v3.5.11 foi homologada no Android. Para gerar nova distribuição manualmente, atualize o repositório com a v3.6.0; não há necessidade de compilar nesta fase de fundação Live.
2. Em Actions, escolha **Compilar ChessKing para Android** → Run workflow. O workflow instala explicitamente o SDK e as ferramentas Android 35; não depende de sdkmanager pré-instalado no runner. As compilações Android e Windows são manuais; somente os testes compartilhados são disparados por commits.
3. Mantenha incluir_host marcado para gerar a variante experimental Host (ARM64; x86_64 também se marcar testar_emulador). A primeira compilação cross-platform pode demorar bastante; se não conseguir compilar, desmarque incluir_host para gerar o cliente e envie o log da etapa runtime. Se já configurou os quatro secrets de assinatura, use a variante release com a mesma chave da instalação; opcionalmente marque testar_emulador, que executa testes de SQLite, isolamento e carregamento do Core em API 35.
4. Baixe ChessKing-v3.6.0-Android-Host-release (ou Host-debug, ou Cliente conforme as opções), extraia o arquivo APK e confira SHA256SUMS.txt. Instale no aparelho. O Android pode pedir autorização para instalar a partir da origem escolhida.
5. Não desinstale uma versão que contém torneios sem primeiro exportar backup JSON e validar a cópia fora do aplicativo.

O APK debug é assinado com a chave temporária do runner. Novos builds debug podem ter chaves diferentes e não instalar por cima. Para preservar atualizações contínuas é recomendável configurar a chave permanente **antes de começar a cadastrar dados reais**.

## Assinatura própria (opcional, recomendada para continuidade)

Em computador confiável com Java instalado, gere uma chave permanente usando keytool:

```sh
keytool -genkeypair -v -keystore chessking-release.jks -alias chessking -keyalg RSA -keysize 3072 -validity 10000
```

Guarde o arquivo e senhas em local seguro, com backup. Nunca faça commit da chave nem das senhas. No GitHub, Settings → Secrets and variables → Actions, crie quatro repository secrets:

- ANDROID_KEYSTORE_BASE64: conteúdo do arquivo JKS codificado em Base64 (sem quebra de linha; no PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes((Resolve-Path 'chessking-release.jks')))`).
- ANDROID_STORE_PASSWORD: senha do keystore.
- ANDROID_KEY_ALIAS: alias, exemplo chessking.
- ANDROID_KEY_PASSWORD: senha da chave (se for PKCS12 normalmente é a mesma do keystore).

Com os quatro definidos, o workflow produz APK release assinado com a chave do mantenedor, não um release publicado automaticamente. O identificador br.com.mestreudk.chessking permanece estável; versionCode deriva do package.json. Para atualizar um APK instalado, use a mesma chave e versão superior; APK debug e release não são intercambiáveis. Play Store/AAB é etapa posterior.

## Dados e recuperação

- O organizador cria e edita torneios offline; o SQLite fica na área privada do aplicativo. Não é necessária permissão de armazenamento ampla. A permissão INTERNET é usada pelo cliente LAN; o Core continua isolado e offline.
- No Local clássico, o tamanho máximo do snapshot é 32 MiB. Se uma gravação falhar, o Core exibe aviso e permite exportar JSON para recuperação.
- Em Dados e backups, exporte o arquivo e escolha pasta pelo seletor do Android. Confirme que o arquivo realmente foi salvo; o lembrete de backup do Core não comprova que o seletor foi concluído.
- Para migrar do Windows: exporte backup JSON do Gerenciador, copie o arquivo para o telefone, importe e confira prévia. Para voltar ao Windows: exporte JSON do Android e importe em Dados e relatórios → Importar competições. A edição simultânea das duas cópias não é sincronizada.
- Não limpe os dados do aplicativo nem desinstale sem backup. A chave de assinatura não é chave de criptografia dos torneios.
- Para impressão/PDF, o app abre o serviço de impressão do Android (disponibilidade depende do aparelho). O Local clássico exporta HTML/CSV/PNG/SVG/TRF/JSON pelo seletor; o Gerenciador oferece downloads HTTP autorizados de JSON/CSV e impressão, mas ainda não salva blobs/PNG. Arquivos acima de 32 MiB não são aceitos pela ponte nesta etapa.

## Roteiro de teste em aparelho

- Instalar APK e abrir em modo avião, sem carregar o site anteriormente.
- Criar suíço com quatro jogadores, gerar rodada, salvar placares; fechar/reabrir, verificar SQLite (no app, os placares permanecem).
- Importar backup JSON do PC e conferir classificação; exportar do aparelho, abrir o arquivo no PC e importar em uma instalação de teste.
- Conferir inscrições em lote, Simples/Avançado, equipes, eventos, cadastro e TRF.
- Abrir documentos, estatísticas e telão; testar voltar, rotação, impressão/PDF, exportações e cancelamento do seletor de arquivo.
- Atualizar APK com mesma assinatura sem desinstalar e verificar dados.
- Testar acesso Host LAN conforme o roteiro abaixo. Testar também hospedagem pelo telefone conforme o roteiro abaixo; Live ainda pendente.

## Desenvolvimento

Java 17, Android SDK 35, Android Gradle Plugin 8.7.3 e Gradle 8.9. Em platforms/android: `gradle :app:assembleDebug`; o build usa Node para gerar os recursos offline a partir da raiz. Não copie os módulos manualmente. `gradle :app:connectedDebugAndroidTest` com um emulador ou aparelho de teste conectado. O build Cliente não exige runtime por arquitetura; a edição Host incorpora o runtime Node compilado para as ABIs selecionadas pelo workflow.

Esta base deve passar pelos testes no aparelho antes de ser considerada estável. A alternância LAN/Local foi aprovada pelo mantenedor na v3.5.3. A paridade visual e funcional completa ainda está pendente (ver PARIDADE-UNIFICACAO.md).

## Cliente Host na rede — v3.5.1

1. Abra o ChessKing Desktop aprovado no computador e ative a colaboração LAN.
2. Autorize um árbitro e a visualização. No celular conectado à mesma rede privada ou hotspot, abra o APK e toque **Host na rede**.
3. Cole o link de convite completo (o papel vem do link) ou informe o IPv4 e porta LAN mostrados pelo Host, escolha Árbitro, Espectador ou Telão e depois informe o código curto na página. Se omitir a porta, usa 8081. Não use a porta administrativa 8080.
4. Os painéis remotos são os mesmos servidos pelo Host. A gravação permanece no SQLite do organizador; nenhum snapshot Local é sobrescrito. Teste edição simultânea de mesas diferentes, reabertura conforme privilégios e revogação.
5. Use **Local** ou Voltar do aparelho para esconder o painel remoto sem destruir o WebView. Toque Host na rede novamente para retomar. Teste perda temporária de Wi-Fi, rotação, ida ao segundo plano e reconexão. Recarregar não equivale a revogar o acesso.
6. Antes de encerrar o acesso, confirme a fila e os recibos no Host. Se o Android encerrar o processo, a credencial em memória/sessionStorage pode ser perdida; a fila persistida não é prova de gravação. Confira o histórico com o organizador e solicite novo convite se necessário. Não limpe dados do aplicativo para solucionar problemas de acesso.

O cliente aceita endereços IPv4 RFC1918 (10/8, 172.16/12, 192.168/16), HTTP, portas 1024–65535 e caminhos /, /arbiter, /display. Não recebe domínios públicos, DNS, IPs públicos ou a interface administrativa. O acesso usa HTTP sem criptografia e sem autenticação de transporte; use somente um Host e rede confiáveis. O WebView do cliente não recebe ponte nativa e bloqueia navegações fora da origem selecionada; o Core conserva o filtro de assets. Isso não constitui uma VPN ou firewall de rede. Não exponha o Host na internet.
    
## Gerenciador unificado — v3.5.3

A edição Host abre diretamente o Gerenciador no endereço loopback privado, sem exigir Wi-Fi ou internet. O banco existente em `files/host-data/chessking-host.db` permanece intacto. Use **Rede → Ativar Host na rede** e selecione um IPv4 privado. Para voltar ao Local, use **Rede → Desativar rede**; a base, os torneios e os convites persistem. O processo é reiniciado de forma controlada, com verificação de fila e restauração offline caso a abertura da LAN falhe. O administrador continua protegido por cookie aleatório e sem ponte JavaScript. O cliente de outro Host continua separado.

**Dados antigos:** toque **Dados antigos → Migrar para o Gerenciador** (rede desativada). Confira a prévia e confirme. Competições com identidade/origem já existente são preservadas, nunca sobrescritas; se houver versões divergentes, exporte o backup antigo e analise manualmente as cópias. O snapshot antigo não é excluído; use **Exportar backup antigo** para guardá-lo. A edição Cliente, sem runtime, continua usando o Local clássico e pode exportar para a edição Host.

**Teste:** instale sobre a v3.5.2 com mesma assinatura, em modo avião confira os antigos torneios Host, crie um torneio, registre placares e reabra. Migre dados antigos e repita a migração para verificar que não duplica. Ligue Wi-Fi/hotspot, ative LAN, registre placares simultâneos e desative LAN; confira o mesmo torneio no Local. Teste relatório e impressão via Rede, exportação JSON/CSV, cliente remoto e interrupção/reabertura. O app não promete manter o servidor ativo indefinidamente em segundo plano.

## Hospedar torneio neste celular — histórico v3.5.2

1. Instale a variante Host assinada com sua chave existente. Ligue o Wi-Fi ou hotspot e mantenha a tela aberta. Não é preciso internet nem computador para hospedar após a instalação.
2. Toque Host na rede → Hospedar neste celular. Selecione o IPv4 mostrado (prefira a interface Wi-Fi/hotspot). Confirme. O Gerenciador original abre no painel protegido local.
3. Crie uma competição, inscreva jogadores, gere rodadas, convide árbitros e espectadores. Em outro dispositivo na mesma rede, abra o link exibido pelo Host ou use o código curto na tela de acesso. A porta administrativa 8080 não é exposta na LAN; a porta 8081 é a dos participantes.
4. Registre resultados simultâneos, confira resultados, teste privilégios, revogação, fila, telão e reconexão. Confirme o backup JSON/CSV pelo seletor de arquivos; para importar dados antigos do Core Android, exporte um JSON no modo Local e importe no Gerenciador. Não edite cópias em paralelo.
5. Volte ao Local e abra o Host novamente; pare pelo botão Parar Host depois de conferir os resultados e filas. Reabra o mesmo endereço e confirme os torneios e convites persistidos. Desligar/religar a rede pode mudar o IP: pare e reinicie e compartilhe o endereço novo.
6. Teste Wi-Fi e hotspot separadamente (isolamento de clientes, IPs e restrições de fabricantes podem impedir acesso). Não exponha portas à internet.

O banco relacional fica em files/host-data/chessking-host.db na área privada. O runtime processa as mesmas operações do Desktop. O painel do organizador usa um cookie aleatório HttpOnly e a porta loopback; a LAN é vinculada ao IPv4 privado selecionado. O processo recebe EOF do pai ao parar, fecha conexões e SQLite; se não fechar no prazo, é encerrado. O APK mantém a tela ligada enquanto hospeda, mas Android pode suspender/matar o processo ao ir para segundo plano. Nenhuma promessa de serviço persistente, hot-swap de redes ou retomada automática nesta versão. Backups, CSV e importação pelo seletor estão integrados; QR exibido pelo painel, salvamento de blobs/PNG, impressão e migração direta entre os bancos ainda pendentes.

## Runtime e compilação

A variante Host compila Node 24.24.0 upstream para Android API 26 com NDK r28c, verifica SHA-256 da distribuição de código-fonte, arquitetura ELF, intérprete Android e alinhamento de 16 KiB, e inclui o executável e licenças dentro do APK assinado. Não baixa nem executa binários após a instalação. O Android não é plataforma oficialmente suportada pelo Node; esta receita é experimental e ainda necessita confirmação no GitHub Actions e aparelho. Os dois jobs manuais preparam runtime e APK separadamente; o APK só é produzido com runtime se a primeira etapa tiver passado. Cache por ABI e receita evita recompilação em builds subsequentes. Nenhum build Windows ou Android no push.

Referências: https://github.com/nodejs/node/blob/main/BUILDING.md#android ; https://developer.android.com/about/versions/10/behavior-changes-10#execute-permission ; https://developer.android.com/guide/practices/page-sizes

A validação em emulador opcional executa o binário Node e SQLite; ela não comprova hotspot físico. O APK cliente funciona sem o binário. Não publique como versão estável antes de aprovar a execução no aparelho e o roteiro de recuperação.

**Correção de compilação da v3.5.2:** no ARM64, a receita compila a implementação de cpufeatures do próprio NDK e comprova a resolução de `android_getCpuFeatures` em uma pequena ligação de teste antes de compilar Node. O objeto é passado somente ao linker dos alvos Android (incluindo openssl-cli); ferramentas do host permanecem separadas. A alteração da receita invalida o cache anterior. A compilação completa e a execução no aparelho ainda precisam ser confirmadas.

**Segunda correção de compilação v3.5.2:** o log #6 confirmou que cpufeatures passou, mas o linker do gerador de snapshots V8 (mksnapshot) não encontrou as implementações de tratamento de sinais de WebAssembly. A receita aplica ao código upstream verificado uma adaptação que desativa somente a otimização de traps por sinais e o caminho do simulador correspondente, conservando as verificações explícitas de limites do V8. O Host usa JavaScript e SQLite, não depende dessa otimização. O gerador é compilado primeiro; o runtime completo só é empacotado se todas as verificações passarem. O runner do runtime fica fixado em Ubuntu 24.04, e ccache preserva objetos de compilação por ABI mesmo em falhas normais; não há garantia de reaproveitamento de todos os objetos, sobretudo após mudanças de compilador/código. A execução completa e em aparelho permanece pendente. Referência upstream: https://github.com/nodejs/node/issues/36287.

**Terceira correção de compilação v3.5.2:** o runtime ARM64 foi gerado com sucesso na execução #7, incluindo validação ELF, SHA-256 e cache final. A etapa Java falhou devido à colisão entre `android.webkit.CookieManager` e `java.net.CookieManager` em HostPanel.java. A correção utiliza imports explícitos, mantendo autenticação e limpeza de cookies no WebView. A receita do runtime e o workflow permanecem idênticos para preservar a chave do cache ARM64. A geração do APK e o teste físico do Host continuam pendentes.

## Exportações e impressão no Gerenciador (v3.5.7)

Os botões de CSV, TRF, HTML, SVG e PNG solicitam ao servidor privado um ticket temporário de download. O Android abre o seletor de destino; cancelar não altera a competição. Arquivos gerados: até 8 MiB, reduza o intervalo ou o logotipo se necessário. JSON de torneio/evento/acervo usa a rota de backup existente (limite de 32 MiB no seletor). Imprimir / PDF nos relatórios aciona o diálogo do Android; a opção Imprimir do menu nativo também permanece disponível. Testar em aparelho antes de liberar.


### Menu nativo compacto (v3.5.9)

Toque em **Rede e ferramentas ▾** no topo do Android. O menu reúne ativar/desativar rede, conectar a outro Host, imprimir/salvar PDF, recarregar, voltar ao início e migrar/exportar dados antigos. O status nativo de rotina fica oculto porque o gerenciador já indica o modo de rede; mensagens de erro e operações em andamento continuam aparecendo. Ajustes do torneio, backup e exclusão estão no painel compartilhado.
