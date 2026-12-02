# ♞ ChessKing — Segundo Roadmap Oficial

**Estado atual:** v2.1.0 implementada; próximas etapas planejadas. Testes práticos da versão continuam recomendados.

## Objetivo geral

O segundo roadmap tem como foco expandir o ChessKing sem sacrificar a praticidade do uso diário no celular.

A diretriz principal passa a ser:

> **Simples para quem precisa de pouco. Completo para quem precisa de muito.**

## Princípios do Roadmap II

- **Mobile first:** priorizar uso em celular.
- **Offline first:** o organizador deve continuar podendo trabalhar localmente e sem internet.
- **Dois modos de interface:**
  - **Modo Simples:** foco em Jogadores, Rodadas, Classificação/Tabela cruzada e exportações essenciais.
  - **Modo Avançado:** acesso aos módulos e ferramentas adicionais.
- **Mesmos dados, mesma aplicação:** não haverá duas versões separadas do ChessKing; os modos alternam a interface, não o banco.
- **Compatibilidade:** preservar backups e torneios anteriores.
- **Privacidade:** atenção especial a dados de menores em torneios escolares.

## Estrutura pretendida dos modos

### Modo Simples

Indicado para o uso cotidiano e rápido do organizador.

**Navegação principal implementada:**

- Jogadores
- Rodadas
- Classificação

**Acesso secundário:**

- Tabela cruzada e quadro visual (na Classificação)
- Ajustes (engrenagem)
- Backup (em Ajustes)

As abas opcionais e o cadastro permanente podem ser ativados pelo seletor de modo. A preferência é local e independente do armazenamento dos torneios.

### Modo Avançado

Indicado para eventos maiores, torneios formais ou uso colaborativo.

**Módulos existentes e futuros:**

- Cadastro permanente
- Premiações
- Arbitragem
- Intercâmbio
- Painel público (v2.3.0)
- Estatísticas (v2.7.0)
- Administração colaborativa (v2.8.0)

## Recurso implementado na v2.1.0 — Quadro visual do torneio

A visão gráfica está disponível em **Classificação → Quadro visual** e na Tabela cruzada. Funciona nos cinco formatos, com seleção de intervalo e exportação PNG/SVG, sem depender de internet. Só mostra rodadas geradas, e as chaves eliminatórias são dinâmicas. Para imagens grandes, use intervalos menores.

### Comportamento por formato

- **Eliminatória simples/dupla:** exibição em forma de chave.
- **Sistema Suíço:** panorama por rodadas, mostrando confrontos, BYE/folgas e progresso dos jogadores.
- **Todos contra todos:** visão geral das rodadas e dos confrontos já realizados.

### Objetivos do quadro visual

- oferecer um panorama geral dos competidores;
- facilitar a leitura da progressão do torneio;
- servir como opção de visualização/exportação;
- complementar a classificação e a tabela cruzada;
- poder ser usada futuramente no painel público e no modo telão.

## Planejamento por versão

| Versão | Planejamento |
|---|---|
| **2.0.x** | Estabilização, correções e melhorias pontuais |
| **2.1.0** | Implementada — seletor de Modo Simples/Modo Avançado; personalização básica da navegação; quadro visual do torneio (chave/panorama) |
| **2.2.0** | Banco de dados em nuvem e sincronização opcional, preservando o modo local/offline |
| **2.3.0** | Painel público, QR Code e modo telão |
| **2.4.0** | Fichas, relatórios e certificados em PDF |
| **2.5.0** | Torneios por equipes |
| **2.6.0** | Eventos com múltiplas categorias independentes |
| **2.7.0** | Estatísticas avançadas, histórico de confrontos e comparações |
| **2.8.0** | Administração e arbitragem colaborativa com permissões |
| **3.0.0** | Consolidação do Roadmap II e revisão geral da plataforma |

## Observações

- A distribuição das funcionalidades por versão é uma proposta inicial e pode ser ajustada.
- O segundo roadmap foi iniciado na v2.1.0 por decisão do desenvolvedor. Próxima etapa: v2.2.0.
- Nenhum item deste documento substitui a necessidade de testes práticos em eventos reais.
- Recursos que dependem de internet devem permanecer opcionais, sem remover o uso local da aplicação.
