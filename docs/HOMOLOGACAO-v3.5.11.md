# ChessKing v3.5.11 — Final Pré-Live (homologada pelo mantenedor)

Confirmação posterior: o mantenedor aprovou a v3.5.11 tanto no Android quanto no Desktop. Documento preservado como histórico de aceite.

## Base e escopo
- Android v3.5.10 aprovado pelo mantenedor; Desktop v3.5.9 aprovado pelo mantenedor.
- A versão atual não inicia o Live, não contém configuração Supabase e não altera o esquema SQLite, o backup JSON v10 ou a transferência v1.
- Windows e Android Host usam o mesmo painel organizador e motor. PWA continua offline e compartilha lógica, identidade visual, exportações e estilos, mas ainda tem seu próprio editor. A convergência total dos controles DOM é um trabalho incremental.
- A assinatura Android, o runtime existente e as compilações manuais foram preservados. Não desinstale a aplicação para atualizar; faça backup antes.

## Testes de aceite
1. Atualize o repositório; aguarde Testes. Windows e Android não devem gerar artefatos por push.
2. Compile manualmente o Android Host e o Windows Setup, confirme v3.5.11 e dados anteriores.
3. Crie evento com duas categorias (uma com seis participantes), ambas começando pela mesa 1. Use a distribuição automática e confirme o início da segunda categoria na mesa 4. Acesse cada torneio pelo evento; imprima somente o evento selecionado.
4. Compare CSV de classificação e tabela cruzada do mesmo torneio na PWA e no Gerenciador. Confira dados com acentos, aspas, números decimais, fórmulas tratadas como texto e critérios de desempate.
5. Imprima/salve PDF de rodada, classificação, evento e classificação individual por tabuleiro. Confira tema claro no papel, ocultação dos controles, texto, nome dos participantes e todas as páginas.
6. Em Ajustes → Dados e backups, solicite backup geral, confira o JSON fora do aplicativo e confirme a gravação. Verifique o aviso não bloqueante, opção de desativar lembrete e retorno após novas mudanças/tempo. O lembrete conta mudanças observadas entre consultas e não confirma o download automaticamente.
7. Com conferência obrigatória, tente gerar rodada sem finalizar/conferir todas as anteriores; depois confira e tente novamente. Repita uma disputa de seleção de placar simultânea e teste fila/reconexão, convites e permissões.
8. Compare PWA, Android e Windows no mesmo torneio e tema. Faça testes de arquivo/exclusão apenas com torneio de teste; confira restauração, exportação e migração de dados antigos. Preserve um backup separado.
9. Confirme que servidor LAN não está acessível pela internet, que modo Local funciona sem rede e que não existe opção Live falsa.

## Portão de aceite
A suíte automatizada cobre motor, contratos, permissões, integridade, HTTP, distribuição Web/Android e relatórios. Não substitui teste físico dos APK/Setup, aparência, impressão e compartilhamento. Após homologação, marcar a tag v3.5.11 e iniciar v3.6.0 (fundação Supabase em ambiente de desenvolvimento, com RLS, autenticação, persistência e comandos transacionais; sem credenciais privilegiadas em cliente). A versão 3.6.1 deverá entregar as primeiras sessões Live experimentais.
