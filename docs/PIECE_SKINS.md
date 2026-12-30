# Coleção de skins 6.1.8

Em **Configurações → Tabuleiro → Peças**, escolha uma skin ou abra **Ver skins das peças** para comparar as seis peças de ambas as cores. A configuração completa oferece prévia e só grava em **Salvar configurações**. No menu rápido, a troca é imediata; **Experimentar componentes** permite testar e cancelar. A escolha também pode ser salva nas combinações pessoais.

O Padrão (Lab), Silhueta, Marfim e azul e Entalhe continuam disponíveis. A preferência anterior é preservada. Os 14 conjuntos da 6.1.7 são Cristal, Trama, Corte Real, Ametista, Titânio, Nébula, Pérola, Oficina, Chamas, Sorrisos, Pixel, Pergaminho, Savana e Contorno. A 6.1.8 acrescenta Clássico Imperial, Jornal, Ouro Fosco, Cromo, Diversão, Oito Bits, Neon, Grafite Suave e Torneio: 23 conjuntos e 276 imagens, além dos quatro estilos originais. Todas as imagens usadas pelo aplicativo são locais e funcionam sem internet.

O RAR fornecido contém 546 arquivos: 168 imagens em 14 conjuntos completos, 350 imagens sem família completa confirmada, dez arquivos transparentes e 18 auxiliares (texturas, sombras, coordenadas e prévias de promoção). Conforme a escolha do proprietário, somente os conjuntos completos foram habilitados. O restante foi preservado e catalogado fora do aplicativo para completar depois, sem misturar estilos ou substituir peças ausentes.

`src-alive/resources/static/piece-skins.json` registra o SHA-256 do pacote, os nomes originais e o hash de cada imagem incorporada. Os nomes de exibição foram criados para organizar a coleção e não atribuem autoria nem licença aos desenhos. As imagens foram copiadas sem transformação.

Os onze ZIPs adicionais têm 121 imagens, onze por pacote, todos sem o cavalo branco. Os pacotes de 14-03-10 e 14-06-22 são iguais. Nove famílias foram identificadas por correspondência exata dos pixels de todas as onze imagens fornecidas com a fonte de cada conjunto; seus nove cavalos brancos foram obtidos da mesma família. As imagens fornecidas mantêm os bytes originais, inclusive quando a extensão foi corrigida para representar o formato PNG real. O manifesto distingue arquivos enviados dos complementos e registra os endereços, dimensões e hashes.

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

O pacote `imagens_2026-12-30T14-04-55.zip` permanece separado: falta o cavalo branco e a família ainda não foi confirmada. Ele não aparece como conjunto completo no menu.

Os SVGs continuam como nós das peças; cada um contém a imagem do conjunto escolhido. Assim, arraste, promoção, capturas, animações e retorno de lances rejeitados usam o mesmo ciclo das peças anteriores. A seleção é gravada no perfil existente, inclusive em suas combinações e backups, sem alterar partidas ou rating.

Conjuntos com alturas diferentes usam uma escala comum e base alinhada. O modelo 3D mantém a relação de tamanho entre rei, peão e demais peças, sem esticar cada imagem para preencher a casa.

`scripts/test-piece-skins.mjs` cobre integridade e decodificação dos 276 arquivos, PNG/WebP, proporção e escala comum, os dois menus, prévia/cancelamento, persistência, combinações, arraste legal/ilegal em todos os conjuntos, captura, roque, promoção, en passant, demonstração do treinador e layout estreito. A suíte faz parte da qualificação automática de cada candidato. O teste nativo WebView2 também decodifica as 276 imagens e verifica os conjuntos e suas proporções no tabuleiro.
