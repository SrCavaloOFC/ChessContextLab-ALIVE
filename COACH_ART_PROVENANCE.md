# Retratos e expressões MIND

O atlas original `src-alive/resources/static/mind-coaches-atlas.png` permanece
inalterado e fornece o estado neutro. As oito variações ficam no mesmo diretório,
como `mind-coaches-<estado>.png`: focused, explaining, surprised, pleased,
concerned, investigating, reflecting e demonstrating.

Ferramenta: **image_gen integrada**, em modo de edição, com o atlas original
como alvo de cada chamada. Não foi usada API paga via CLI, nem recorte ou
alteração programática das imagens. Os arquivos finais foram copiados para o
projeto. Foram inspecionados visualmente antes de integrar. Dimensões, tamanhos
e SHA-256 estão em `data/mind-expression-assets.json`.

Prompt de identidade e composição usado nas edições: preservar os doze
personagens fictícios na ordem original; a mesma grade de quatro colunas por
três linhas, com células em quartos e terços exatos; idade, etnia, gênero,
formato do rosto, cabelo, óculos, barba, roupas, mãos, enquadramento, fundo
azul-petróleo e luz de contorno menta; manter o estilo pictórico realista.
Alterar apenas a expressão facial. Robô na segunda linha/segunda coluna deve
continuar geométrico e robótico, com olhos menta. Sem texto, bordas, margens,
objetos extras ou personagens adicionais. Composição 4:3 até as bordas.

Complementos de expressão usados nos prompts:

| Estado | Instrução facial |
| --- | --- |
| focused | Concentrated attention, slightly lowered/knit brows and intent eyes, relaxed closed mouth, calmly studying a difficult chess position. Robot: focused narrower eye aperture. |
| explaining | Patient explanation: engaged attentive eyes, softer lifted brows, slightly open mouth as naturally explaining a chess idea. Calm competent expression, no broad theatrical smile. Robot: small robotic mouth opening and alert open mint eyes. |
| surprised | Subtle authentic positive surprise: raised brows, wider eyes, mouth slightly parted. Avoid exaggerated fear, shouting, or comedy. Robot: wider eye apertures and slightly open mechanical mouth. |
| pleased | Warm restrained approval: small satisfied smile, gently softened eyes, relaxed brows. Avoid broad identical toothy grins. Robot: subtle upward mouth contour and relaxed mint eye apertures. |
| concerned | Thoughtful concern: brows gently raised and pinched at inner edges, slightly tightened mouth corners, empathetic concern rather than anger or scolding. Robot: subtly tilted inner eye apertures and closed mouth. |
| investigating | Curious analytical investigation: one brow subtly raised, questioning eyes, thoughtful closed mouth, slight inquisitive head inclination within the original crop. Not anger. Robot: slightly asymmetric eye aperture. |
| reflecting | Calm reflection: gaze slightly down and to the side, relaxed eyelids and brows, gently pursed thoughtful lips. No sleep or sadness. Preserve hand poses. Robot: eyes angled slightly down and peaceful mechanical mouth. |
| demonstrating | Patient instruction: engaged gaze slightly down-right toward a nearby variation, confident encouraging half smile, gently lifted brow, mouth slightly open. Preserve hands/body; add no pointing hand or prop. Robot: gaze slightly down-right and gently open mechanical mouth. |

A seleção visual não altera a classificação nem a evidência enxadrística.
Avatares enviados pelo usuário permanecem estáticos; a expressão é descrita
pelo contexto, sem substituir sua imagem. Treinadores criados a partir de uma
base usam a identidade visual e as expressões dessa base. Desativar expressões
usa o retrato neutro original. O carregamento é local e sob demanda, com o
original como fundo de reserva durante o carregamento da variação.
