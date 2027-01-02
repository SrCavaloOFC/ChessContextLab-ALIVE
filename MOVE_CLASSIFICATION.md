# Classificação e precisão internas

Todas as avaliações MIND usam a perspectiva das brancas. Para classificar uma jogada, a expectativa é convertida para a cor que jogou. Mate e posições terminais têm precedência sobre WDL. WDL do motor estima resultados sob seu modelo de jogo; não é probabilidade exata para uma pessoa.

Expectativa `E`: vitória terminal = 1, derrota = 0, empate = 0,5; mate a favor/contra = 1/0; com WDL, `(vitórias + empates/2)/(vitórias+empates+derrotas)`; sem WDL, `1/(1+exp(-cp/240))`, com cp limitado a ±10000. Para negras usa-se `1-E`. A perda é `max(0,E_antes-E_depois)`.

| Condição, em ordem | Categoria |
|---|---|
| Único lance legal | Forçado |
| Mate favorável deixa de ser confirmado, mate adversário passa a ser confirmado, ou perda ≥ 0,22 | Erro grave ?? |
| Perda ≥ 0,11 | Erro ? |
| Perda ≥ 0,045 | Imprecisão ?! |
| Primeira escolha da busca, sem perda acima | Melhor ! azul |
| Perda ≤ 0,005 e perda cp ≤ 15 | Excelente ★ verde |
| Perda ≤ 0,015 | Muito bom |
| Demais | Bom ✓ |

O lance inicialmente indicado pelo motor pode ser reclassificado se uma busca posterior encontrar uma consequência grave. Não zeramos artificialmente a perda para esconder essa instabilidade. A etiqueta de vantagem desperdiçada exige expectativa anterior ≥ 0,85 e posterior < 0,60.

Profundidade mínima das avaliações ≥14 gera confiança moderada; abaixo disso, preliminar. Posições terminais não reduzem artificialmente a profundidade a zero para classificar o lance que as alcançou. Confiança alta não é alegada. A busca refinada preserva a classificação anterior e mudanças são indicadas na interface.

Precisão por cor: `100 * média(exp(-5 * perda_de_expectativa))`. Não é a fórmula do Chess.com, não mede Elo humano e não confunde resultado com compreensão. Média cp omite avaliações de mate.

Why Not/Second Chance comparam o lance escolhido e a referência na mesma busca MultiPV restrita. Perda até 0,015 é aceita; entre 0,015 e 0,04 é inconclusiva; ≥0,04 é inferior. Profundidade <10 é inconclusiva. Mates alternativos equivalentes são aceitos. Não há categoria Brilhante, Teórico ou Defesa extraordinária atribuída sem detector/evidência suficiente.

## 6.1.12 · cobertura das áreas de análise

Análise livre, PGN por texto/arquivo, Estudos, pós-partida e análise avançada usam `analysis-coach.js`. Context Studio usa a mesma evidência na posição selecionada e na prévia. MIND, revisão rápida/guiada e variantes mantêm o adaptador existente. Não há indicadores de qualidade nem explicações deste analisador em partidas, bots, problemas ou treino em andamento.

`classifyStudy` valida FEN, variante e linha legal (até 1000 meios-lances), prepara um contexto efêmero e usa a mesma fila serial, evidência e classificação Rust de `classifyMove`. Não salva uma sessão de jogo, resultado, tentativa ou rating. A seleção tem prioridade sobre o restante da linha, calculado progressivamente. Número do lance, UCI, FEN e fingerprint são conferidos antes da apresentação. Cancelamento e preparação usam gerações distintas para tolerar HTTP fora de ordem. Expiração do token de uma análise concluída permite preparar outra tarefa, aproveitando o cache de avaliações.

`blunder` mantém limiares e significado; o nome exibido passa a **Capivarada ??**. O critério de apresentação é `ccl-review-visual-2`; `!!` e `!!!` continuam Brilhante e Super brilhante. Revisões antigas são reprojetadas para exibição, sem sobrescrever a evidência armazenada. O critério de Super brilhante continua `ccl-super-1`.

## 6.1.11 · representação visual única

O desenvolvimento 6.1.11 continua o código atual do aplicativo, cuja última distribuição publicada é `ccl-v6.1.10-official`, commit `eeb64e686ae8b99cdbfe13ff22804f183d200f49`. Nenhum retorno a `main`. A versão em desenvolvimento é a base solicitada pelo proprietário; a publicação desta atualização é somente em Testes.

`mind_visual.rs` projeta o classificador existente e suas provas, sem mudar limiares, precisão, rating ou recompensas. Critério visual `ccl-review-visual-1`; regras/cache `mind-evidence-8`. O objeto `entry.visual` contém qualidade objetiva, distinção, categoria principal, símbolo, recurso, cor, justificativa, confiança, estágio, orçamento efetivo e referência de abertura. O SHA da revisão visual exclui tempo/nós para evitar repetir efeitos em atualizações equivalentes. A versão anterior continua nos registros; a invalidação usa outra chave, sem apagar o PGN ou o banco pessoal.

| Categoria | Ícone fornecido | Cor / símbolo |
|---|---|---|
| Melhor | 16 | Azul ! |
| Brilhante | 02 | Turquesa !! |
| Super brilhante | 05 | Rosa !!! |
| Excelente | 03 | Estrela verde |
| Muito bom | 04 | Positivo verde |
| Bom | 06 | Check verde |
| Teórico confirmado | 09 | Livro bege |
| Imprecisão | 11 | Amarelo ?! |
| Erro | 14 | Laranja ? |
| Erro grave | 15 | Vermelho ?? |
| Forçado / defesa extraordinária existente | 08 | Seta verde, com nome acessível distinto |

Os demais originais permanecem arquivados, sem criar taxonomias ou classificar empates como qualidade. Os 15 PNGs originais estão em `resources/classification-icons/originals`; derivados 64/128/256 preservam alfa e símbolo. Recorte, margens e hashes constam em `static/review-icons.json`. Esta é uma convenção própria do CCL, separada de SAN/NAG.

Precedência: imprecisão/erro/erro grave e forçado impedem distinções conflitantes; em seguida Super brilhante > Brilhante > defesa extraordinária > qualidade básica. Teoria confirmada pode ocupar a categoria principal de uma qualidade comum; nunca encobre perda relevante ou substitui melhor/forçado. A referência permanece informação complementar em todos os casos. Cada entrada soma uma vez no resumo principal; categorias suportadas sem ocorrências mostram zero.

## Teoria por transição

`mind_openings.rs` reaproveita as 3.865 referências CC0 já distribuídas. Para confirmar teoria, exige a chave posição anterior + UCI legal + posição posterior, replayada dos TSV locais. A posição canônica inclui peças, turno, direitos e en passant legal; omite contadores para aceitar transposições. Não infere movimentos futuros do nome de uma variante. Chess960 não recebe uma referência Standard. Coincidência isolada com uma posição aparece como **Posição de abertura reconhecida**, sem confirmação de lance teórico.

## Super brilhante · ccl-super-1

É um detector intencionalmente restrito de oferta material com compensação adiada e uma estratégia de mate certificada em até **cinco meios-lances** desde a oferta. Não é um detector geral de todos os sacrifícios excepcionais.

Os requisitos são conjuntivos:

1. Lance legal, não terminal, com alternativas legais; oferta de peça que não seja rei/peão, promoção ou roque. Dá xeque e admite aceitação real da peça, com oferta líquida maior que o material inicialmente capturado.
2. Passagem refinada, profundidade mínima 14 na comparação existente, primeira escolha da busca, perda de expectativa ≤0,015 e nenhuma qualidade negativa/forçada. Sem empate reclamável nem horizonte da regra dos 50 lances comprometido.
3. Árvore AND/OR verifica todos os lances de defesa da estratégia. Na oferta aceita, déficit material ≥200 cp, continuação vencedora única dentro do horizonte e manutenção do déficit após essa continuação. Não basta recuperar imediatamente a oferta.
4. Exige também múltiplas defesas verificadas (incluindo recusa quando legal) **ou** uma segunda oferta material na continuação precisa, capturada em todas as respostas legais.
5. Todas as outras jogadas iniciais são testadas no mesmo horizonte. Outro mate nesse horizonte, resposta que refute o mate, orçamento incompleto ou cancelamento impedem !!!. Não se excluem vitórias alternativas mais longas.

A prova enumera defesas, linhas SAN/UCI/FEN, aceitações/recusas, alternativas iniciais, material, continuação precisa, nós, limites e profundidades. Um mate em dois fica no detector anterior; um mate mais longo não é promovido por comprimento. O detector anterior `mind_special.rs` permanece intacto.

Triagem precede a árvore. Limite adicional: metade dos milissegundos pedidos por posição, entre 30 e 250 ms; até 50 mil nós (100 mil nos perfis com pelo menos 200 ms de prova). O primeiro limite atingido interrompe, sem prêmio parcial. Não cria motor paralelo nem altera o limite de recursos global. Ausência de !!! significa apenas não confirmação por esse critério. Refinamento pelo mesmo motor não é confirmação independente; tempo, profundidade e nós não são pontuação de genialidade ou dificuldade humana.

## Contexto e interação

Classificação só na revisão de partidas encerradas, incluindo importadas. `mind-move` calcula o lance selecionado com prioridade; a revisão completa cede a fila entre lances e retoma com os resultados preservados. Perfil rápido fornece evidência preliminar; o refinado pode reclassificar. Cache válido evita repetir buscas. A meta de 1–2 s é uma meta de feedback, sem prazo falso; cálculo frio/fila podem ultrapassá-la. A interface mantém **Analisando** e navegação livre.

`reviewLine` valida variantes de até 64 meios-lances a partir de uma posição da partida. `classifyMove` reconstrói o histórico real da continuação antes de analisar; não usa a qualidade original. As continuações ficam identificadas e selecionáveis durante a sessão de revisão. Não grava uma partida, não registra tentativa/rating e não muda o PGN. Respostas são vinculadas a visualizador, contexto, histórico, FEN e critérios. Navegação/fechamento cancelam a seleção antiga; caches de avaliações legais permanecem utilizáveis.

Na variante, o indicador de material usa a posição exibida. Reanalisar refaz somente o lance selecionado com o perfil escolhido, mantendo o resultado refinado anterior durante o cálculo. Cancelar busca pausa essa seleção sem apagar sua evidência nem cancelar a revisão da partida original. Reanalisar retoma o cálculo; nenhum desses controles altera os lances ou resultados originais.

A insígnia pertence ao destino do lance selecionado. Em roque, inclusive Chess960, o destino é o do rei, calculado no backend, não o segundo quadrado da codificação UCI960. O início do efeito aguarda a chegada FLOW. Atualização, treinador, giro, redimensionamento e revisão do mesmo payload não repetem a animação. Revisitas são silenciosas por padrão; existe preferência para repeti-las. Movimento reduzido apresenta a marca estática. Socrático e tentativas ocultam cartão, ícones, títulos e contadores até a revelação pertinente. Demonstrações e variantes sem análise não herdam marca original.

No socrático, revelar uma posição libera somente sua classificação na lista e no tabuleiro. O resumo e o gráfico completos continuam ocultos para preservar os lances seguintes; sair para Revisão completa restaura a visão geral. A casa marcada tem descrição acessível, removida junto da insígnia quando a evidência volta a ficar oculta.

PGN original permanece integral em `original_pgn`, incluindo variantes e comentários. NAGs/comentários da linha principal são metadados de origem separados, nunca provas do motor. Há exportação original e exportação anotada distintas. A interface escapa os comentários como texto.

## Verificação reproduzível

`test-review-classifications.mjs` usa Stockfish real e navegador, e `review-classifications-oracle.py` reconstrói independentemente as árvores com [python-chess](https://pypi.org/project/chess/1.11.2/). O oráculo refaz mates e alternativas, confere todas as defesas legais, SAN/FEN, material e precisão; não importa o detector Rust. Exemplos positivos de ambas as cores vêm da biblioteca offline existente (054S8 e 0Jwxz). `mind_super` também testa orçamento insuficiente, cancelamento, qualidade conflitante e ofertas não confirmadas. `mind_openings` testa transposição e posição reconhecida sem transição confirmada.

Os resultados efetivos ficam nos relatórios gerados, vinculados aos hashes do código e executável. Os novos testes integram a rodada instalada dentro da prova FLOW, preservando todas as oito provas obrigatórias de publicação, atualizador, dados, assinatura e aprovação. WebView2 verifica a coerência das três superfícies, destino, ausência de repetição e ausência de marca na posição inicial/partida normal. Publicar primeiro em Testes; Oficial exige aprovação posterior do proprietário.
