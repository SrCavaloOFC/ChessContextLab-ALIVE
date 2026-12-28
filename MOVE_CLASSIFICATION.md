# Classificação e precisão internas

Todas as avaliações MIND usam a perspectiva das brancas. Para classificar uma jogada, a expectativa é convertida para a cor que jogou. Mate e posições terminais têm precedência sobre WDL. WDL do motor estima resultados sob seu modelo de jogo; não é probabilidade exata para uma pessoa.

Expectativa `E`: vitória terminal = 1, derrota = 0, empate = 0,5; mate a favor/contra = 1/0; com WDL, `(vitórias + empates/2)/(vitórias+empates+derrotas)`; sem WDL, `1/(1+exp(-cp/240))`, com cp limitado a ±10000. Para negras usa-se `1-E`. A perda é `max(0,E_antes-E_depois)`.

| Condição, em ordem | Categoria |
|---|---|
| Único lance legal | Forçado |
| Mate favorável deixa de ser confirmado, mate adversário passa a ser confirmado, ou perda ≥ 0,22 | Erro grave ?? |
| Perda ≥ 0,11 | Erro ? |
| Perda ≥ 0,045 | Imprecisão ?! |
| Primeira escolha da busca, sem perda acima | Melhor ★ |
| Perda ≤ 0,005 e perda cp ≤ 15 | Excelente ! |
| Perda ≤ 0,015 | Muito bom |
| Demais | Bom ✓ |

O lance inicialmente indicado pelo motor pode ser reclassificado se uma busca posterior encontrar uma consequência grave. Não zeramos artificialmente a perda para esconder essa instabilidade. A etiqueta de vantagem desperdiçada exige expectativa anterior ≥ 0,85 e posterior < 0,60.

Profundidade mínima das avaliações ≥14 gera confiança moderada; abaixo disso, preliminar. Posições terminais não reduzem artificialmente a profundidade a zero para classificar o lance que as alcançou. Confiança alta não é alegada. A busca refinada preserva a classificação anterior e mudanças são indicadas na interface.

Precisão por cor: `100 * média(exp(-5 * perda_de_expectativa))`. Não é a fórmula do Chess.com, não mede Elo humano e não confunde resultado com compreensão. Média cp omite avaliações de mate.

Why Not/Second Chance comparam o lance escolhido e a referência na mesma busca MultiPV restrita. Perda até 0,015 é aceita; entre 0,015 e 0,04 é inconclusiva; ≥0,04 é inferior. Profundidade <10 é inconclusiva. Mates alternativos equivalentes são aceitos. Não há categoria Brilhante, Teórico ou Defesa extraordinária atribuída sem detector/evidência suficiente.
