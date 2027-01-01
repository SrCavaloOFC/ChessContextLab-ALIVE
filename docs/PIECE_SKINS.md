# Coleção de skins 6.1.10

Em **Configurações → Tabuleiro → Peças**, escolha uma skin ou abra **Ver skins das peças** para comparar as seis peças de ambas as cores. A configuração completa oferece prévia e só grava em **Salvar configurações**. No menu rápido, a troca é imediata; **Experimentar componentes** permite testar e cancelar. A escolha também pode ser salva nas combinações pessoais.

O Padrão (Lab), Silhueta, Marfim e azul e Entalhe continuam disponíveis. A preferência anterior é preservada. Os 14 conjuntos da 6.1.7 são Cristal, Trama, Corte Real, Ametista, Titânio, Nébula, Pérola, Oficina, Chamas, Sorrisos, Pixel, Pergaminho, Savana e Contorno. A 6.1.8 acrescenta Clássico Imperial, Jornal, Ouro Fosco, Cromo, Diversão, Oito Bits, Neon, Grafite Suave, Torneio e Traço Livre: 24 conjuntos e 288 imagens, além dos quatro estilos originais. Todas as imagens usadas pelo aplicativo são locais e funcionam sem internet.

A 6.1.10 acrescenta os três conjuntos completos criados e enviados pelo proprietário: **Contorno Autoral**, **Comemorativa** e **Bruxo**. A galeria passa a ter **27 conjuntos com 324 imagens**, além dos quatro estilos originais. São 36 PNGs transparentes, todos preservados byte a byte: Contorno Autoral e Bruxo em 1024 × 1024, Comemorativa em 2048 × 2048. Cada arquivo foi associado à sua peça e cor pelas pastas `brancas`/`pretas` e pelos nomes rei, rainha, torre, bispo, cavalo e peao, com conferência visual. Os hashes dos três RARs e de cada imagem constam no manifesto; nenhum complemento externo foi necessário. Os conjuntos anteriores, suas imagens e as preferências salvas permanecem iguais.

O RAR fornecido contém 546 arquivos: 168 imagens em 14 conjuntos completos, 350 imagens sem família completa confirmada, dez arquivos transparentes e 18 auxiliares (texturas, sombras, coordenadas e prévias de promoção). Conforme a escolha do proprietário, somente os conjuntos completos foram habilitados. O restante foi preservado e catalogado fora do aplicativo para completar depois, sem misturar estilos ou substituir peças ausentes.

`src-alive/resources/static/piece-skins.json` registra o SHA-256 do pacote, os nomes originais e o hash de cada imagem incorporada. Os nomes de exibição foram criados para organizar a coleção e não atribuem autoria nem licença aos desenhos. As imagens foram copiadas sem transformação.

Os onze ZIPs adicionais têm 121 imagens, onze por pacote, todos sem o cavalo branco. Os pacotes de 14-03-10 e 14-06-22 são iguais. Nove famílias foram identificadas por correspondência exata dos pixels de todas as onze imagens fornecidas com a fonte de cada conjunto; seus nove cavalos brancos foram obtidos da mesma família. O proprietário forneceu o décimo cavalo branco em PNG na pasta extraída do pacote de 14-04-55, completando Traço Livre. As imagens fornecidas mantêm os bytes originais, inclusive quando a extensão foi corrigida para representar o formato PNG real. O manifesto distingue arquivos enviados dos complementos e registra os endereços, dimensões e hashes.

| Nome no aplicativo | Família da fonte | Cavalo branco correspondente |
| --- | --- | --- |
| Clássico Imperial | classic | [wn.png](https://images.chesscomfiles.com/chess-themes/pieces/classic/150/wn.png) |
| Jornal | newspaper | [wn.png](https://images.chesscomfiles.com/chess-themes/pieces/newspaper/150/wn.png) |
| Ouro Fosco | club | [wn.png](https://images.chesscomfiles.com/chess-themes/pieces/club/150/wn.png) |
| Cromo | metal | [wn.png](https://images.chesscomfiles.com/chess-themes/pieces/metal/150/wn.png) |
| Diversão | 3d_chesskid | [wn.png](https://images.chesscomfiles.com/chess-themes/pieces/3d_chesskid/150/wn.png) |
| Oito Bits | 8_bit | [wn.png](https://images.chesscomfiles.com/chess-themes/pieces/8_bit/150/wn.png) |
| Neon | neon | [wn.png](https://images.chesscomfiles.com/chess-themes/pieces/neon/150/wn.png) |
| Grafite Suave | light | [wn.png](https://images.chesscomfiles.com/chess-themes/pieces/light/150/wn.png) |
| Torneio | tournament | [wn.png](https://images.chesscomfiles.com/chess-themes/pieces/tournament/150/wn.png) |

Traço Livre usa as onze imagens do pacote `imagens_2026-12-30T14-04-55.zip` e o arquivo `Ícone de Cavalo de Xadrez Branco em Vetor.png` fornecido pelo proprietário na pasta extraída correspondente. O cavalo tem resolução de 1254 × 1254; a exibição utiliza o mesmo espaço lógico das imagens de 150 × 150, sem modificar o PNG original nem reduzir as outras peças.

Os SVGs continuam como nós das peças; cada um contém a imagem do conjunto escolhido. Assim, arraste, promoção, capturas, animações e retorno de lances rejeitados usam o mesmo ciclo das peças anteriores. A seleção é gravada no perfil existente, inclusive em suas combinações e backups, sem alterar partidas ou rating.

Conjuntos com alturas diferentes usam largura lógica comum e base alinhada. A resolução em pixels não determina o tamanho no tabuleiro. O modelo 3D mantém a relação de tamanho entre rei, peão e demais peças, sem esticar cada imagem para preencher a casa.

`scripts/test-piece-skins.mjs` cobre integridade e decodificação dos 324 arquivos, PNG/WebP, resoluções diferentes, proporção e escala lógica comum, os dois menus, prévia/cancelamento, persistência, combinações, arraste legal/ilegal em todos os conjuntos, captura, roque, promoção, en passant, demonstração do treinador e layout estreito. A suíte faz parte da qualificação automática de cada candidato. O teste nativo WebView2 também decodifica as 324 imagens e verifica os conjuntos e suas proporções no tabuleiro.

O Context Studio incorpora os pixels locais nos SVGs usados pela exportação. Isso corrige peças que apareciam no tabuleiro, mas ficavam ausentes do PNG/GIF: imagens SVG carregadas como imagens não podem buscar referências externas relativas. A regressão verifica peões e cavalos dos 31 estilos no canvas, exporta PNG e GIF reais e confirma que partida e rating não mudam. O WebView2 também verifica os pixels do cavalo fornecido pelo proprietário no Studio.
