# Diretrizes de experiência

1. Preserve o contexto do tabuleiro. Início deve oferecer retomada primeiro, depois revisão vencida ou partida surpresa. A posição histórica avança apenas enquanto a miniatura está visível. O botão da miniatura pausa a prévia.
2. Mantenha o cálculo fora da escolha do jogador em uma partida. Mostre contexto histórico, comentários do motor e referências após o encerramento. No Blind, uma notação inválida deve conservar a máscara e uma revelação voluntária deve contar como ajuda.
3. No resultado, mantenha a mesma área clicável durante a chegada da análise. Diferencie encerrar sem resultado, abandonar, tempo, empate e mate. Separe revanche amistosa de rodada da competição.
4. Ofereça investigação antes de mostrar a solução no fluxo do Coach. Explique o critério geométrico, deixe o jogador responder e volte ao tabuleiro. Uma busca inconclusiva não avança a revisão espaçada.
5. Dê acesso livre às habilidades. Para cada indicador, apresente unidade, período, tamanho da amostra e origem. Nunca preencha uma mesa pendente com vitória estimada. O rating tático inicial é interno. As faixas dos bots são provisórias.
6. Guarde um caminho de volta. A linha alternativa nasce em uma nova sessão e o perfil conserva o original. As edições do estudo criam novas cópias. O histórico permite reabrir partidas e o usuário escolhe quando exportar.
7. Preserve silêncio, contraste, preferências de movimento e teclado. Não toque ambientes no início. Diminua interrupções em foco. Durante o Studio, mostre a prévia antes de salvar e deixe dados de identificação ocultos por padrão.
8. Para aceitar mudanças, repita os percursos em `tests/browser_alive.py` e os três roteiros históricos. Em Windows, confira o menu em 125% e 150%, saída de áudio física, tecla Esc, latência de arraste, recarga, consumo ao deixar a janela parada e recuperação de cópia. Esses ensaios físicos estão pendentes.
