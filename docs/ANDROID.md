# ChessKing Android — v3.5.1 experimental

Esta etapa entrega a base do aplicativo Android instalado. Empacota diretamente os arquivos do Core Local existentes; não depende de GitHub Pages, internet, servidor externo, Termux ou conta. O banco SQLite nativo privado mantém um snapshot JSON compatível com o Core, com gravação condicional (CAS) transacional. Os módulos de documentos, estatísticas e telão consultam a mesma origem. Tema e preferências de interface continuam no armazenamento privado do WebView. Android 8.0 (API 26) ou superior, com Android System WebView atualizado.

**Limite desta etapa:** usa o editor Local clássico, não a interface Gerenciador Host do Desktop. O banco não é o banco relacional do Host; não copie arquivos .db entre plataformas. A autoridade permanece no aparelho que edita. Migração por backup JSON, com prévia. O celular pode participar de sessões hospedadas em outro dispositivo. Ainda não pode hospedar o servidor, criar convites ou atuar como administrador relacional. O modo Live/Supabase permanece no roadmap; a integração será revalidada no Desktop e Android.

## Gerar APK pelo GitHub Actions

1. Atualize o repositório com a v3.5.1.
2. Em Actions, escolha **Compilar ChessKing para Android** → Run workflow. O workflow instala explicitamente o SDK e as ferramentas Android 35; não depende de sdkmanager pré-instalado no runner. As compilações Android e Windows são manuais; somente os testes compartilhados são disparados por commits.
3. Se já configurou os quatro secrets de assinatura, use a variante release com a mesma chave da instalação; opcionalmente marque testar_emulador, que executa testes de SQLite, isolamento e carregamento do Core em API 35.
4. Baixe ChessKing-v3.5.1-Android-debug (ou release se a assinatura estiver configurada), extraia o arquivo APK e confira SHA256SUMS.txt. Instale no aparelho. O Android pode pedir autorização para instalar a partir da origem escolhida.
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
- O tamanho máximo do snapshot é 32 MiB. Se uma gravação falhar, o Core exibe aviso e permite exportar JSON para recuperação.
- Em Dados e backups, exporte o arquivo e escolha pasta pelo seletor do Android. Confirme que o arquivo realmente foi salvo; o lembrete de backup do Core não comprova que o seletor foi concluído.
- Para migrar do Windows: exporte backup JSON do Gerenciador, copie o arquivo para o telefone, importe e confira prévia. Para voltar ao Windows: exporte JSON do Android e importe em Dados e relatórios → Importar competições. A edição simultânea das duas cópias não é sincronizada.
- Não limpe os dados do aplicativo nem desinstale sem backup. A chave de assinatura não é chave de criptografia dos torneios.
- Para impressão/PDF, o app abre o serviço de impressão do Android (disponibilidade depende do aparelho). Exportações HTML/CSV/PNG/SVG/TRF/JSON passam pelo seletor de destino; arquivos acima de 32 MiB não são aceitos por essa ponte nesta etapa.

## Roteiro de teste em aparelho

- Instalar APK e abrir em modo avião, sem carregar o site anteriormente.
- Criar suíço com quatro jogadores, gerar rodada, salvar placares; fechar/reabrir, verificar SQLite (no app, os placares permanecem).
- Importar backup JSON do PC e conferir classificação; exportar do aparelho, abrir o arquivo no PC e importar em uma instalação de teste.
- Conferir inscrições em lote, Simples/Avançado, equipes, eventos, cadastro e TRF.
- Abrir documentos, estatísticas e telão; testar voltar, rotação, impressão/PDF, exportações e cancelamento do seletor de arquivo.
- Atualizar APK com mesma assinatura sem desinstalar e verificar dados.
- Testar acesso Host LAN conforme o roteiro abaixo. Não testar hospedagem pelo telefone nem Live; ainda pendentes.

## Desenvolvimento

Java 17, Android SDK 35, Android Gradle Plugin 8.7.3 e Gradle 8.9. Em platforms/android: `gradle :app:assembleDebug`; o build usa Node para gerar os recursos offline a partir da raiz. Não copie os módulos manualmente. `gradle :app:connectedDebugAndroidTest` com um emulador ou aparelho de teste conectado. O build não exige bibliotecas nativas por arquitetura; WebView e SQLite vêm do sistema.

Esta base deve passar pelos testes no aparelho antes de ser considerada estável. A integração da autoridade relacional do Host no Android exige uma avaliação separada do runtime Node/SQLite e ciclo de vida do servidor.

## Cliente Host na rede — v3.5.1

1. Abra o ChessKing Desktop aprovado no computador e ative a colaboração LAN.
2. Autorize um árbitro e a visualização. No celular conectado à mesma rede privada ou hotspot, abra o APK e toque **Host na rede**.
3. Cole o link de convite completo (o papel vem do link) ou informe o IPv4 e porta LAN mostrados pelo Host, escolha Árbitro, Espectador ou Telão e depois informe o código curto na página. Se omitir a porta, usa 8081. Não use a porta administrativa 8080.
4. Os painéis remotos são os mesmos servidos pelo Host. A gravação permanece no SQLite do organizador; nenhum snapshot Local é sobrescrito. Teste edição simultânea de mesas diferentes, reabertura conforme privilégios e revogação.
5. Use **Local** ou Voltar do aparelho para esconder o painel remoto sem destruir o WebView. Toque Host na rede novamente para retomar. Teste perda temporária de Wi-Fi, rotação, ida ao segundo plano e reconexão. Recarregar não equivale a revogar o acesso.
6. Antes de encerrar o acesso, confirme a fila e os recibos no Host. Se o Android encerrar o processo, a credencial em memória/sessionStorage pode ser perdida; a fila persistida não é prova de gravação. Confira o histórico com o organizador e solicite novo convite se necessário. Não limpe dados do aplicativo para solucionar problemas de acesso.

O cliente aceita endereços IPv4 RFC1918 (10/8, 172.16/12, 192.168/16), HTTP, portas 1024–65535 e caminhos /, /arbiter, /display. Não recebe domínios públicos, DNS, IPs públicos ou a interface administrativa. O acesso usa HTTP sem criptografia e sem autenticação de transporte; use somente um Host e rede confiáveis. O WebView do cliente não recebe ponte nativa e bloqueia navegações fora da origem selecionada; o Core conserva o filtro de assets. Isso não constitui uma VPN ou firewall de rede. Não exponha o Host na internet.
    
## Avaliação do runtime para hospedar no Android

O Host existente usa Node 22, node:sqlite (DatabaseSync), HTTP, eventos, criptografia e filesystem. O SQLite Java do Core Android é um snapshot CAS e não é substituto direto do banco relacional do Host. Um servidor móvel exige runtime Node compatível por ABI, dependências verificadas, integração de processo/serviço Android, encerramento seguro, controle da atividade em segundo plano, endereço de hotspot e testes de transações e recuperação no aparelho. Reimplementar as regras do Host em Java criaria outra autoridade e riscos de divergência. Nesta etapa não há binários Node Android nem servidor local novo; a investigação/integração permanece no marco 3.5.2. 
