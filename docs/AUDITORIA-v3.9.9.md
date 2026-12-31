# ChessKing v3.9.9 — auditoria de paridade funcional

Base: repositório v3.9.8 fornecido pelo mantenedor, que autorizou avançar. O objetivo é um gerenciador com três modalidades de conectividade e não três autoridades de gravação simultâneas. A matriz considera código, testes e contratos; não equivale a homologação física. PWA clássica mantém JSON local, Host instalado mantém SQLite e Live mantém o banco remoto. Identidades e backups não são mesclados silenciosamente.

## Inventário atual

| Área | Local clássico (PWA) | Host / Local instalado | Live | Situação |
|---|---|---|---|---|
| Catálogo e identidade | JSON | SQLite | Conta | Catálogo agregado disponível; provedores mantêm identidades distintas |
| Criação, jogadores, equipes, regras | Componentes comuns | Componentes comuns | Componentes comuns | Testar formatos e limites |
| Rodadas, resultados, filtros, conferência | Motor e controles comuns | Motor e controles comuns | Motor e controles comuns | Proteger seleções e fila; não alterar fluxo aprovado em 3.9.7 |
| Classificação, cruzada, quadro visual, equipes | Interface comum | Interface comum | Interface comum | Revalidar CSV, PNG/SVG e impressão nativa |
| Premiações | Aba própria | Aba própria a partir de 3.9.9 | Aba própria | Grupos e colunas comuns; edição em lote de metadados ainda somente Local |
| Cadastro permanente | Histórico e Elo local calculados | Histórico e Elo local calculados | Histórico consultado sob demanda | Mesmo editor e filtros; Live ainda usa Elo base para inscrição, diferente do Elo local dos outros modos |
| Documentos, certificados | Motor comum | Motor comum | Motor comum | Projeto vinculado do Live corrigido; teste físico de impressão e downloads |
| Estatísticas | Recorte por torneio | Recorte por torneio | Recorte por torneio | Abrir seleção atual, manter escolha geral quando disponível |
| Eventos multicategorias, mapa global de mesas | Sim | Sim | Não | Lacuna de persistência/autorização na nuvem; não simular com agrupamento volátil local |
| Backup/recuperação | Completo e competição | Completo e competição | Competição + exportação separada de cadastro | Backup integral da conta, recuperação em lote e agrupamentos Live ainda não equivalentes |
| Encerramento e exclusão | Exclusão local | Encerramento, arquivo e exclusão | Arquivo e exclusão protegida | Diferenças intencionais por autoridade; portabilidade não transfere credenciais |
| Árbitros/espectadores | Não aplicável | LAN com escopo | Internet com escopo | PC/PT de árbitros Live alinhados; conferir isolamento, convites e latência com dispositivos reais |
| Navegação e aparência nativa | Interface web | Gerenciador comum e integração nativa | Página Live compartilhada | Ainda há diferenças de navegação/transporte; validar Android/Windows/PWA |
 
## Implementação desta etapa
- `manager-registry.js` concentra editor, filtro, rank, perfis e CSV. Exportação JSON preserva a origem; não foi introduzido importador de cadastro em lote.
- No Live, o histórico usa snapshots confirmados da conta, limitados a 50 torneios/32 MiB. O Elo base continua a ser a fonte de inscrição autorizada. O Elo local exibido é estimativo, não oficial, e não altera o cadastro. Abortamos a atualização da interface se a identidade ou o painel não estiver mais ativo.
- A premiação no Host fica separada da classificação; o atalho aparece no Modo Avançado ou quando habilitado. Os dados privados não são incluídos no painel LAN dos convidados.
- Corrigido o projeto dos documentos/estatísticas na instalação vinculada e o recorte de estatísticas individuais/coletivas.
- Não alterados SQL, Edge Function, formato de backup, filas, regras de emparelhamento, permissões nem workflows.
 
## Homologação do mantenedor
1. Atualize a versão e rode os testes integrados. Gere APK/Windows manualmente, se necessário; não há novo SQL ou deploy de Edge Function.
2. Nos modos Local, Host e Live, cadastre nome com acento, clube e Elo opcional; edite, arquive, filtre, reative e exporte CSV/JSON. Confirme que o CSV respeita o filtro e a arquivação não modifica torneios anteriores.
3. Inscreva um cadastro, finalize torneio individual e abra seu perfil. No Live, clique em Consultar histórico / Elo local; a consulta trabalha com dados confirmados da conta, não altera Elo base.
4. Ative Premiações; confira a seção independente do Host, filtro, grupos, CSV e impressão. Troque para torneio coletivo e confira que a seção individual desaparece.
5. Em torneios individuais e coletivos, abra estatísticas pelo atalho; compare o recorte selecionado. Abra documentos e certificados em Live com projeto vinculado e teste download e impressão.
6. Convide um árbitro para equipes no Live, confira PC/PT e confirme que cadastro privado e configurações de premiações não aparecem. Revalide a fila e o filtro Somente pendentes.
7. Teste o mesmo fluxo em PWA, Android e Windows.
 
## Validação automatizada

325 testes aprovados, sem falhas (316 anteriores e 9 novos); bundle Edge conferido sem alterações. A validação visual pelo navegador local não foi executada porque o executável Chromium não está disponível. APK, Windows e Supabase real permanecem para homologação do mantenedor.

## Antes da v4.0.0
Proposta v3.9.10: eventos multicategorias do Live com persistência por conta, vínculos de competições próprias, versões, RLS, operações protegidas e testes de isolamento; revisar metadados em lote, Elo de novas inscrições e recuperação de acervo. Depois, homologação conjunta, regressões, documentação e builds oficiais. Não afirmar que a paridade é completa até esses aceites.
