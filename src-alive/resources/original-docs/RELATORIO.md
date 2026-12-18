# Chess Context Lab 5.0 ALIVE Alpha

**Distribuição portátil para Windows x64.** Esta Alpha permite sair de uma partida contra um rival, investigar uma posição real, comparar uma continuação, guardar um exercício e exportar o resultado. O percurso foi executado de ponta a ponta. O documento mestre contém recursos adicionais que continuam pendentes.

Para instalar ou migrar, siga [o guia](README.md). Para avaliar os resultados, consulte [testes e medições](TEST_REPORT.md), [limitações](KNOWN_ISSUES.md) e [arquivos alterados](docs/ARQUIVOS.md).

## Base e preservação

A ferramenta de anexos não permitiu ler o ZIP reenviado acima de 32 MiB. Foi usada a cópia da 4.0 Alpha guardada da entrega anterior nesta conversa, com 106.059.962 bytes e SHA-256 `163def4da11239cacd0c469e53efeafb83754e04f72dd7fe1a619c5169318cae`. A igualdade com o reenvio não pôde ser verificada. A base foi inventariada e testada separadamente antes da alteração. Eventuais mudanças externas feitas após aquela entrega não estão comprovadamente nesta versão.

Foram preservados o símbolo do cavalo, a Manrope, o grafite e a menta, os SVGs, a roda Python de xadrez, o motor e o runtime originais. Permanecem Context Original, Espelho, Mistério, Mestres, Real, Reação, Tático, Defesa, Caos, Reviravolta, duas pessoas, Chess960, finais, repertório, laboratório, relógios, análise e arquivo de revisões, problemas, desafios diários, histórico, perfil, backup, restauração e importação. A distribuição parte das coleções existentes. Os 124 jogos de calibração ficam em um arquivo de evidência separado, sem entrar no histórico do jogador.

## Matriz de entrega

Cada linha delimita o que o estado cobre. Testado significa que a operação passou no ensaio descrito para o ambiente indicado. Uma área com escopo maior aparece em linha própria.

| Fase e entrega | Estado | Evidência ou fronteira |
|---|---|---|
| 0 · Inventário, verificação da 4.0 e regressão | Implementada e testada | 128 arquivos inventariados, 70 testes de referência e três roteiros de interface |
| 0 · Cópia e atualização de perfil | Implementada e testada | Esquema 5, origem de teste criada pela 4.0, recusa de destino ocupado, backup e recuperação |
| 1 · Grade persistente e movimento | Implementada e testada | 64 casas preservadas, mesmo SVG no lance simples, arraste, roque, promoção, captura e teclado |
| 1 · Som, foco, aparência e ambientes | Implementada parcialmente | 22 efeitos, volume por categoria, chuva e ruído suave opcionais, preferências visuais e movimento reduzido. Faltam cenários sonoros e avaliação humana |
| 1 · Navegação, início e resultado | Implementada e testada | Retomada, destaques locais, atalhos, pesquisa, revanche, revisão e exportação |
| 1 · Isolamento da revisão e filas | Implementada e testada | Processo independente sob demanda, capacidade, prioridade, tarefas obsoletas e cancelamento |
| 1 · Ajuste fino de CPU, memória e processos | Implementada parcialmente | Perfis e limites fixos. Faltam controle global dinâmico e medição no Ryzen do usuário |
| 2 · Journey e aprendizagem adaptativa | Implementada parcialmente | Dez habilidades, evidências e sugestão por regras. Falta currículo abrangente com acompanhamento longitudinal |
| 2 · Coach e revisão pessoal | Implementada e testada | Investigação de alvos, nova tentativa, alternativas do motor, cinco intervalos e controle de agendamento |
| 2 · Revisão espaçada de todos os conteúdos | Implementada parcialmente | Tática e exercícios pessoais. Repertório, percepção, aulas e demais conteúdos ainda não partilham uma agenda geral |
| 3 · Rivais e personalidades | Implementada parcialmente | Preferência, placar, sequências, marcos e última partida, expressão e diálogo opcionais. Falta memória estratégica individual duradoura |
| 3 · Calibração estatística de força | Em desenvolvimento | 31 perfis e 62 pares contra uma referência. Amostra insuficiente para homologar níveis ou ordenar os bots |
| 3 · Série, todos contra todos e mesa automática | Implementada e testada | Pontuação real, alternância de cores, suspensão, persistência, PGN e encerramento da série |
| 3 · Temporadas e títulos | Implementada sem validação completa | Agrupamento semanal, mensal ou por circuito e contagem por pontos. Falta acompanhar ciclos longos e viradas de calendário |
| 3 · Suíço, eliminatórias e Arena Chess960 | Não implementada | A Arena oferece dois regulamentos de xadrez padrão |
| 4 · Multiverse | Implementada e testada | Alternativa jogável, origem intacta, árvore aninhada, comparação, nome, comentário, favorito e PGN com variantes |
| 4 · Estudos | Implementada parcialmente | FEN, linha até o cursor, marcações e comentário persistem. Faltam capítulos e organização avançada |
| 5 · Universe e Academia | Implementada parcialmente | Quatro clássicos guiados, sete notas biográficas, 12 aulas interativas, filtros, Context e estudo. Falta ampliar o acervo por era |
| 6 · Percepção e jogo às cegas | Implementada e testada | Relâmpago, reconstrução de final, reconhecimento de sequência, partida por SAN ou UCI, máscara e ajuda contabilizada |
| 6 · Cálculo mental e respostas inesperadas | Implementada parcialmente | Context Decision e investigação trabalham escolhas e ameaças. Faltam módulos de cálculo de várias jogadas e surpresa defensiva |
| 7 · Studio e replays | Implementada e testada | Prévia, posições, giro, tema, campos opcionais, PNG, JPEG, GIF e WebM em Chromium |
| 7 · Modelos completos de relatórios e edição de vídeo | Não implementada | Há um modelo de partida adaptável e replay discreto. Faltam composição multiquadro, gráficos avançados e áudio no vídeo |
| 8 · Odds, FEN e Chess960 | Implementada e testada | Dez remoções permitidas, validação de posição e modo Chess960 anterior |
| 8 · Fairy-Stockfish, demais regras e IA local configurável | Não implementada | Nenhum novo binário ou modelo incluído |
| 9 · Acessibilidade e homologação Windows | Implementada parcialmente | Navegador automatizado e binários Windows via Wine. Ainda faltam Windows nativo, leitores de tela, monitor e som físicos |

## Decisões de implementação

- A evolução continua na arquitetura local da 4.0. A barra lateral recebeu só Jornada. Os demais destinos ficam no início, na busca e na navegação da Jornada.
- O segundo motor foi limitado a quatro threads e 512 MB de hash no processo de revisão. A fila aceita 24 itens aguardando. Revisões compartilham o trabalhador com confrontos entre bots. A calibração ocorre fora da aplicação.
- A prioridade pedagógica usa contagens observáveis, com janelas móveis de 30 dias. Abaixo de cinco amostras aparece um aviso. As regras podem ser revistas sem migrar resultados fictícios. As comparações de habilidade não pretendem avaliar força federativa.
- A série usa quatro partidas. A liga usa quatro participantes e títulos compartilhados nos empates. A ausência não penaliza. A mesa automática salva cada lance e fica pendente se interrompida.
- Os novos treinos com estado inicial alterado e o jogo às cegas ficam fora da estatística geral de partidas. A ajuda no Blind tem registro independente. Os desafios históricos conferem uma jogada do PGN. Escolhas alternativas podem ser válidas no xadrez.
- O Studio gera cartões no navegador e usa as APIs disponíveis para vídeo. O limite de 180 meios-lances vale por trecho animado. Nome e rating vêm ocultos.
- A migração 4.0 exige destino novo. A sessão preservada inclui o relógio original. O pacote distribuído não traz perfil pessoal, logs, backups ou análises do ensaio.

## Resultados e continuidade

Os 83 testes passaram no Linux e com o pacote Windows via Wine. Os quatro roteiros de interface também passaram. O comparativo da atualização de tabuleiro sem troca de posição registrou mediana de 3,4 ms na base e 0,1 ms nesta compilação. A página inicial demorou mais no ensaio isolado. A medição não garante uma taxa de quadros física.

Os principais problemas corrigidos foram a recriação das casas e peças, a espera da partida pelo motor da revisão, a edição duplicada do diálogo de variantes, a perda do comentário exportado, a numeração com as negras na vez e a quebra dos nomes das habilidades em tela estreita. A próxima verificação de lançamento deve ocorrer em Windows nativo. [Plano](DEVELOPMENT_PLAN.md), [progresso](PROGRESS.md), [arquitetura](ARCHITECTURE.md), [sistema visual](DESIGN_SYSTEM.md), [experiência](EXPERIENCE_GUIDELINES.md) e [próximos passos](NEXT_STEPS.md) registram o trabalho para continuação.
