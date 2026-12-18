# Diagnóstico anterior à implementação de ALIVE

A ferramenta de anexos limitou a 32 MiB a leitura do novo ZIP. A base de trabalho é a cópia intacta da distribuição de mesmo nome da entrega anterior, com SHA-256 `163def4da11239cacd0c469e53efeafb83754e04f72dd7fe1a619c5169318cae`. Não foi comprovada a igualdade com um eventual novo conteúdo do reenvio. Conservamos o ZIP e uma árvore de referência separada. O inventário de 128 arquivos inclui tamanho, hash, definições Python, contagem de linhas dos fontes e verificação de CRC dos pacotes ZIP e wheel. Consulte `docs/inventario-4.json`.

## Constatações

- A referência passou nos 70 testes em 20,426 s no Linux com chess 2.0.0, Stockfish 17.1 e o par de tabelas de teste KQvK. O acervo inicial possui 5.004 jogos, 102.347 problemas, 16 finais, oito aulas e 31 adversários mais o motor integral. Os índices de distribuição e o lote tático inicial passaram na verificação de integridade SQLite.
- A aplicação serve arquivos locais e JSON no loopback. O preparador confere os componentes distribuídos. A interface se apoia em JS nativo, uma fonte local, peças vetoriais e 17 sinais sintetizados. Os scripts, a arquitetura e a licença da 4.0 suportam a evolução incremental. Não há perfil pessoal nesta distribuição.
- `renderBoard` descarta todos os botões e SVGs a cada pintura. Os cálculos de arraste consultam o elemento sob o cursor em cada evento. Capturas criam uma segunda peça temporária na casa. Uma rotação de tabuleiro ou uma atualização sem alteração de posição pode cortar o movimento, perder foco ou deixar uma animação velha sobre uma nova. Há ainda recriação do histórico e da identificação dos jogadores. Separar os nós persistentes dos efeitos transitórios.
- O motor tem uma trava em todas as buscas. O fluxo de revisão dispara uma thread por partida e serializa as buscas no mesmo processo da partida. Configuração de análise e de jogo podem alternar o mesmo hash. O processamento síncrono de alguns exercícios ocupa a trava do treinador. A partida em andamento precisa de prioridade. Há validação por ID e versão no adversário adiado, mas ela não se estende a todas as transições do laboratório e do painel. Há duas implementações de seguimento da linha histórica.
- A função de relógio depende da data do sistema para retomada. Mantê-la coerente durante recargas, premoves e jogadas adiadas é mais importante que a animação. O cadastro de exercícios não participa da fila de revisão. O Coach mostra a melhor resposta antes de o jogador experimentar. O histórico de confrontos é curto e a tela inicial repete as mesmas opções. A divisão usa o rating tático. O piloto de 18 jogos não mede Elo humano.
- A restauração confere arquivos e origens e o esquema de treino está na versão 4. Há importadores incrementais, PGN principal e calendário local. Preservar os identificadores e comparar o conteúdo de tabelas após uma atualização de uma cópia. Medir a reconstrução da grade, o tempo de resposta e o cancelamento de análise. Repetir os testes de navegador e do pacote Windows com Wine. As conclusões sobre áudio e monitores físicos exigem validação humana.

## Referências públicas e escolhas de projeto

Consulta de páginas de recursos e apresentações públicas, sem acesso a contas ou medições nas plataformas. Não foram importados materiais dessas páginas.

| Fonte consultada | Princípio usado |
|---|---|
| [Chess.com, jogar contra o computador](https://www.chess.com/play/computer) | O tabuleiro é o foco. Revanche e histórico do adversário devem ficar perto do resultado. |
| [Lichess, recursos](https://lichess.org/features) e [estudos](https://lichess.org/study) | Voltar à posição de origem e explorar linhas sem perder o jogo real. |
| [Chessable](https://www.chessable.com/) | Responder antes de rever e retornar depois de um intervalo. |
| [Aimchess](https://aimchess.com/) | Derivar uma próxima ação de uma partida do próprio jogador, mostrando a amostra. |
| [ChessTempo](https://chesstempo.com/) | Separar treino de tática, finais e cálculo e manter a prática livre. |
| [Dr. Wolf](https://www.learnchesswithdrwolf.com/) | Oferecer perguntas graduais sobre uma posição anterior e uma nova tentativa. |

Prioridade de implementação nesta cópia de trabalho. Primeiro a proteção dos bancos, a grade persistente e o motor. Em seguida conectar treino, histórico, progresso, competição e exploração por ações que levem diretamente ao tabuleiro. O desenho continuará em grafite, menta e Manrope, com o símbolo e as peças originais.
