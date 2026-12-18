# Sistema visual · ALIVE Alpha

A referência continua em `static/style.css`, `portal.css` e `experience.css`. A extensão usa `alive.css`. O símbolo em `knight.svg`, as peças e as formas dos avatares em `art.js` e `portal.js` e a Manrope local mantêm a identidade do aplicativo.

| Papel | Cor padrão | Uso |
|---|---|---|
| Fundo | `#101417` | Janela, fundo dos cartões do Studio |
| Superfície | `#1a2024` | Painéis de partida e ferramentas |
| Superfície elevada | `#252d32` | Controles e habilidades |
| Borda | `#30393e` | Separação de grupos |
| Texto | `#f0f4f4` | Conteúdo principal |
| Texto auxiliar | `#a0adb4` | Legendas e origem de dados |
| Menta | `#76e1c4` | Ação principal, seleção e progresso |
| Casas | `#e2ebe1` e `#548078` | Contraste do tabuleiro Jade |
| Atenção | `#ffca77` e `#ff9286` | Avisos e perdas |

Use títulos claros, uma ação predominante por tarefa, ícones com nomes acessíveis e texto para qualquer distinção por cor. Evite esconder o tabuleiro atrás de diálogos longos. As miniaturas e os cartões usam as mesmas silhuetas do jogo. A exportação permite alternar Jade e Nogueira e girar a posição.

A escala de interface parte de 14 px e títulos principais de 25 a 32 px. Espaços de 6 a 12 px agrupam controles e de 16 a 30 px separam áreas. O mapa usa três caminhos em paralelo e painel de detalhes lateral. Em telas estreitas o painel passa para baixo e a situação completa aparece na habilidade escolhida. O menu lateral recolhe em larguras menores.

O movimento completo usa transições de 110 e 190 ms e duração de peça ajustável. Os níveis menores reduzem a duração ou a desligam. `prefers-reduced-motion` tem prioridade. Reações do bot usam expressões simples. Som e diálogo têm controles próprios. Verifique textos longos, alto contraste e áreas de toque em cada tela nova.
