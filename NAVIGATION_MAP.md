# Mapa de navegação — FLOW 5.2.1 → AUREA 6.0

Base preservada: `074bb637145ed41686c2f488c0ffe0b0c250088d`.
As dez entradas principais abrem páginas, hubs ou os diálogos existentes. Os
destinos secundários permanecem no serviço e nas funções anteriores. Partidas
ativas conservam os bloqueios de navegação e de assistência.

| Entrada anterior / recurso | Destino AUREA | Rota ou ação preservada |
|---|---|---|
| Início | Início | `home` |
| Jogar | Jogar | `play` |
| Chess Context | Chess Context → apresentação | `contextHub` |
| Partida surpresa | Chess Context → Surpresa | `training` → `context` |
| Bots | Jogar → Bots | `bots` → `openSetup('bot', id)` |
| Partida local | Jogar → Partida local | `local` |
| Chess960 | Jogar → Chess960 | `chess960` |
| Stockfish | Jogar → Stockfish | `engine` |
| Odds Chess | Jogar → Odds Chess | `odds` |
| Posição livre | Jogar → Posição livre | `custom` |
| Arena | Jogar → Arena | `arena` |
| Rivals | Jogar → Rivals | `rivals` |
| Context Mestres | Chess Context → Clássicas | `masters` |
| Context Defesa | Chess Context → Defesa | `defense` |
| Context Caos | Chess Context → Caos | `chaos` |
| Context Reviravolta | Chess Context → Reviravolta | `turnaround` |
| Context Tático | Chess Context → Tático | `tactical` |
| Context Reação | Chess Context → Reação | `reaction` |
| Context Mistério | Chess Context → Mistério | `mystery` |
| Context Real | Chess Context → Context Real | `real` |
| Context Decision | Chess Context → Decision | `decision` |
| Context Espelho | Biblioteca/histórico → ficha de origem | Ação Espelho existente |
| Problemas | Problemas | `puzzles` |
| Problemas competitivos/livres | Problemas → configuração de sessão | `startPuzzle` |
| Temas, dificuldades, favoritos e revisão de erros | Problemas → filtros | Opções existentes de problemas |
| Desafio diário | Problemas → Diário / cartão inicial | `daily` / `today` |
| Corrida tática | Problemas → Corrida | `race` |
| Sobrevivência | Problemas → Sobrevivência | `survival` |
| Fraquezas | Problemas → Fraquezas | `weak` |
| Revisão espaçada | Problemas / Aprender | `spaced`, Coach Memory e exercícios MIND |
| Academia | Aprender → Academia | `academy`, `lessonPage(id)` |
| Jornada | Aprender → Jornada | `journey` |
| Context Coach | Aprender → Context Coach | `coach` |
| Aberturas | Aprender → Aberturas | `openings` |
| Finais | Aprender → Finais | `ending` |
| Percepção e reconstrução | Aprender → Percepção | `blind` |
| Às cegas por SAN | Aprender → Percepção → Às cegas | `blindgame` |
| Meus treinadores / Creator | Aprender → Treinadores | `mindTrainers` |
| Meu aprendizado | Aprender → Meu aprendizado | `mindLearningNav` |
| Treino com coach | Aprender → Treino com coach | `mindEducationNav` |
| Análise livre / MultiPV | Análise | `analysis`, `openStudy` |
| Estudos / caderno | Análise → Estudos | `notebook`, IDs estáveis de estudos |
| Multiverse | Ficha de partida / revisão → ramificação | `branch`, ficha e comparações existentes |
| Revisão MIND | Histórico / atividades → partida | `MindReview.open`, três níveis de apresentação |
| Threat Vision, Why Not, Debate e ramificação | Revisão → Análise avançada | Mesmos handlers MIND |
| Second Chance, dicas e demonstração | Revisão guiada | Mesmos handlers MIND |
| Narração / voz / expressões | Revisão → controles de voz e personalização | MIND Narration, Speech e Expressions |
| Studio | Ficha de partida / revisão | `studio5`, PNG/JPEG/GIF/WebM existentes |
| Biblioteca | Biblioteca | Diálogo original, filtros e importação PGN |
| Universe | Biblioteca / arquivo vivo → Universe | `universe` |
| Histórico | Biblioteca → Histórico | Diálogo original de partidas e problemas |
| Exportação PGN | Ficha / estudo / revisão | Exportadores originais |
| Estatísticas | Estatísticas | `stats`, períodos, calendário e metas |
| Perfil / conquistas | Perfil | `profile`, conquistas anteriores preservadas |
| Backup e restauração | Perfil / Configurações → Dados | Formato ZIP e restauração existentes |
| Configurações | Configurações | Dez categorias; motor/Syzygy e FLOW preservados |
| Pesquisa Ctrl+K | Cabeçalho / Ctrl+K | Rotas, bots, temas, aulas, estudos, configurações e busca de partidas |

As entradas secundárias antigas mantêm seus IDs em um contêiner oculto para
compatibilidade, enquanto os hubs e a faixa contextual fornecem o acesso visível.
Nenhum usuário precisa acessar esse contêiner. Botões de módulos MIND conservam
seus handlers, catálogo e validações. Os testes de UI passaram a seguir os novos
caminhos visíveis, mantendo as verificações de comportamento.
