# MIND 5.1 — arquitetura e auditoria

A base é a edição ALIVE 5.0 Rust/Tauri v2 publicada no commit `be2d842`. A atualização preserva o identificador `lab.chesscontext.alive`, o executável, o perfil em AppData e a identidade do instalador ALIVE para permitir atualização no mesmo produto. A janela e a interface identificam a edição MIND Desktop Edition. A versão Python MIND anterior foi examinada como referência e não é executada nem distribuída pelo novo aplicativo.

Antes das alterações foi criado um Git bundle da base e um worktree na branch `codex/mind-context-coach`. O usuário não precisa importar novamente seus dados para atualizar 5.0 → 5.1. A migração faz backup SQLite antes de criar as tabelas MIND. A instalação pessoal do host não é usada pelos testes.

## Componentes

| Camada | Fonte | Responsabilidade |
|---|---|---|
| Shell desktop | src-alive/src/main.rs | Tauri v2, WebView2, janela, navegação local, ciclo de vida |
| Serviço | crates/alive-core/src/server.rs | HTTP em loopback, origem/cabeçalho, limite de corpo, fila serial |
| Motor | crates/chess-core/src/engine.rs | UCI, processos em Job Object, MultiPV, WDL, cancelamento, Syzygy |
| Revisão MIND | crates/alive-core/src/mind.rs | análise rápida/refinada dos dois lados, cache com histórico, investigação, persistência |
| Semântica | mind_semantic.rs | fatos do tabuleiro, ataques geométricos e trocas locais explicitamente delimitados |
| Classificação | mind_classification.rs | expectativa, mates, categorias e confiança |
| Personalidades | mind_coaches.rs / mind_coaches.json | ordenação de evidências, perguntas e abordagem didática |
| IA opcional | mind_local_ai.rs | seleção de IDs de evidências pelo Ollama local, validação e fallback |
| Superfície | static/mind.js, mind-plus.js, mind.css | revisão dedicada, tabuleiro incremental, exercícios, treinadores, narração |
| Persistência | mind_schema.sql | revisões, cache, notas, tentativas, exercícios, treinadores e planos |

O cálculo pesado usa o escalonador de revisões existente. Uma análise MIND e uma revisão tradicional não executam simultaneamente nessa fila. Estudos, partidas, revisão e síntese compartilham orçamento de threads de cálculo, processos de motor e hash em resource_budget.rs. Filas possuem prioridade e cancelamento. Esse orçamento não limita RSS total, GPU nem programas externos. O provedor local é limitado a uma consulta de cada vez e adia a fila de revisão enquanto está ativo.

## Recursos confirmados na base

| Área preservada | Evidência direta |
|---|---|
| Bots, Stockfish, jogos locais, históricos, Original, Mistério, Reação, finais, relógios e Chess960 | game.rs, chess.rs, catalog.json; teste API percorre modalidades, 32 bots e 16 finais |
| Journey, Rivals, Universe, Multiverse, Context Coach legado | experience.rs, experience.js, alive.js |
| Arena e temporadas | arena.rs, experience.rs |
| Blind e reconstrução | experience.rs, experience.js |
| Studio e exportação audiovisual legada | static/studio.js |
| Academia, Estudos, abertura e repertório | experience.rs, static/study.js |
| Problemas, desafio diário, rating, corrida e sobrevivência | tactics.rs, schema.sql |
| Estatísticas, conquistas, histórico | stats.rs, game.rs |
| Temas, peças, sons, animações, configurações | static/style.css, art.js, boardfx.js, resonance.js, surface.js, prefs SQLite |
| Instalador, migração e backup | tauri.conf.json, db.rs, tools.rs, scripts de homologação |

Não foram encontrados Fairy-Stockfish, regras de variantes não ortodoxas ou contas competitivas humanas online. A revisão aceita Standard e Chess960. Não são anunciadas variantes não suportadas. A análise tradicional continua acessível pelo botão Análise avançada.

O manifesto ALIVE registra a base histórica. O relatório de preservação MIND compara os recursos atuais com esses hashes: coleções, fontes, peças e arte original são mantidas. Integrações em index.html/alive.js/studio.js e correções de nomes ausentes em app.js/experience.js são alterações explícitas; hashes históricos não são substituídos.
