# Coleção de skins 6.1.7

Em **Configurações → Tabuleiro → Peças**, escolha uma skin ou abra **Ver skins das peças** para comparar as seis peças de ambas as cores. A configuração completa oferece prévia e só grava em **Salvar configurações**. No menu rápido, a troca é imediata; **Experimentar componentes** permite testar e cancelar. A escolha também pode ser salva nas combinações pessoais.

O Padrão (Lab), Silhueta, Marfim e azul e Entalhe continuam disponíveis. A preferência anterior é preservada. Os 14 novos conjuntos completos são Cristal, Trama, Corte Real, Ametista, Titânio, Nébula, Pérola, Oficina, Chamas, Sorrisos, Pixel, Pergaminho, Savana e Contorno. Todas as imagens são locais e funcionam sem internet.

O RAR fornecido contém 546 arquivos: 168 imagens em 14 conjuntos completos, 350 imagens sem família completa confirmada, dez arquivos transparentes e 18 auxiliares (texturas, sombras, coordenadas e prévias de promoção). Conforme a escolha do proprietário, somente os conjuntos completos foram habilitados. O restante foi preservado e catalogado fora do aplicativo para completar depois, sem misturar estilos ou substituir peças ausentes.

`src-alive/resources/static/piece-skins.json` registra o SHA-256 do pacote, os nomes originais e o hash de cada imagem incorporada. Os nomes de exibição foram criados para organizar a coleção e não atribuem autoria nem licença aos desenhos. As imagens foram copiadas sem transformação.

Os SVGs continuam como nós das peças; cada um contém a imagem do conjunto escolhido. Assim, arraste, promoção, capturas, animações e retorno de lances rejeitados usam o mesmo ciclo das peças anteriores. A seleção é gravada no perfil existente, inclusive em suas combinações e backups, sem alterar partidas ou rating.

`scripts/test-piece-skins.mjs` cobre integridade e decodificação de 168 arquivos, os dois menus, prévia/cancelamento, persistência, combinações, arraste legal/ilegal em todos os conjuntos, captura, roque, promoção, en passant, demonstração do treinador e layout estreito. A suíte faz parte da qualificação automática de cada candidato. O teste nativo WebView2 também decodifica as 168 imagens e verifica os conjuntos no tabuleiro.
