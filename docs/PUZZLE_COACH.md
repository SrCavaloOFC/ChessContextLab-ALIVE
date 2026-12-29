# Treinador visual de problemas — 6.1.3

A primeira abertura apresenta Helena Ward como treinadora disponível por
padrão. Uma escolha anterior válida é mantida. O jogador pode confirmar esse
nome ou escolher outro treinador do catálogo existente; a escolha fica nas
preferências MIND e pode ser trocada no próprio problema ou em Meus treinadores.
A apresentação inicial não bloqueia a partida e deixa de aparecer após a
confirmação. Mesmo sem confirmar, um treinador identificado acompanha o treino.

Após um lance inferior, o treinador apresenta o nome completo das peças e as
casas: por exemplo, “o adversário move o bispo de c8 para a6 e captura o cavalo
do seu lado”. SAN e avaliações numéricas continuam nos detalhes da análise.
O texto é derivado de movimentos legais e da variante do motor. Uma captura
isolada não é anunciada como perda forçada; o saldo descrito pertence à linha
mostrada, incluindo suas trocas. Análise inconclusiva permanece identificada.

## Demonstração no tabuleiro

O treinador mostra a tentativa e a resposta adversária, com setas e animação
FLOW. A faixa “Demonstração do treinador · hipótese” e o botão “Voltar à
tentativa” ficam junto ao tabuleiro. É possível pausar, avançar etapas, voltar
e reproduzir novamente. A variante correta do problema não é revelada.

A demonstração usa outra superfície de apresentação sobre o mesmo espaço do
tabuleiro. A FEN real, os lances aceitos, o token, a primeira pontuação e a
posição de tentativa permanecem intactos. Jogadas ficam bloqueadas enquanto a
demonstração está aberta. Voltar, girar ou sair remove essa superfície e libera
a posição real, sem exigir que o jogador reconstrua a linha.

Em problemas sem relógio, a apresentação automática vem habilitada e pode ser
desligada no cartão do treinador. Ela retorna à tentativa após a explicação.
Em treinos cronometrados, a demonstração é opcional e o relógio continua correndo;
não existe pausa nem restituição oculta de tempo.

Feedback salvo na 6.1.2 recebe os passos visuais ao ser retomado. Não há mudança
no esquema dos bancos, nova tentativa ou segunda cobrança por essa conversão.
Os treinadores, retratos, configurações e motor são os existentes. O pacote de
áudio permanece inalterado.

## Validação

`test-puzzle-coach.mjs` verifica escolha e persistência, resposta legal com
nomes completos, setas e captura, demonstração automática, manutenção do
primeiro lance, promoção, feedback antigo, navegação, giro, redimensionamento,
decisões contextualizadas e tela de 390px. A suíte entra na prova FLOW da
homologação instalada, mantendo as oito provas de publicação. O teste nativo
WebView2 também escolhe um treinador e demonstra a resposta antes de retomar a
mesma combinação. Todos os perfis de teste são temporários.

Publicação primeiro no canal Testes. Oficial continua dependendo da aprovação
do proprietário para o candidato exato.
