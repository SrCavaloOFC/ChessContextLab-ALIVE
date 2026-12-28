# FLOW 5.2 — movimentos, som e bots

Use a engrenagem próxima ao tabuleiro para alterar tema, peças, tamanho, volume,
sons, movimento, coordenadas, destinos legais e comentários. As alterações rápidas
são salvas imediatamente. A revisão MIND também oferece esse acesso.

Em Configurações → FLOW, escolha movimento Instantâneo, Competitivo, Clássico,
Natural, Suave, Cinemático ou Personalizado. O perfil personalizado usa a duração
da aba Som e animação, de 0 a 500 ms. Redução de movimento do Windows é respeitada.
A prévia guiada permite testar e4, d5 e exd5 sem alterar sua partida.

Ritmo dos bots e duração de animação são opções separadas. Sem relógio, o bot pode
responder instantaneamente ou preparar a apresentação por um intervalo escolhido.
O indicador distingue cálculo de preparação. Com relógio, a apresentação é
instantânea e a espera estética é desativada: o relógio do backend continua correndo
normalmente, sem descontos ou reembolsos escondidos.

Os pacotes Clássico, Madeira, Competitivo, Moderno e Minimalista usam sons originais
locais; Original mantém o sintetizador anterior; Silencioso desliga os efeitos.
Cada pacote pode ser ouvido antes de salvar. Há volumes próprios para lances,
capturas, alertas, resultados, revisão, interface e desafios, além do volume geral.
Eventos combinados priorizam mate e tratam captura com xeque em um único efeito.

Ative comentários dos bots na aba Jogo e escolha a frequência em FLOW. As frases
usam o que aconteceu na partida, sem oferecer a melhor jogada. O reconhecimento
de confrontos usa dados locais reais. Ele pode ser desativado ou reiniciado sem
apagar seu histórico. Os níveis dos bots são estimativas internas, sem equivalência
oficial demonstrada com Elo humano.

Setas, Home e End navegam na revisão; quando o foco está numa casa, as setas movem
o foco entre casas. Espaço inicia/pausa a reprodução quando aplicável, R gira o
tabuleiro e F mantém o atalho anterior de foco. Escape cancela seleção/premove ou
fecha o diálogo. Digitação em campos e editores não aciona esses atalhos.

Se um premove deixar de ser legal, será descartado na vez seguinte. Trocar de
página, girar, redimensionar ou cancelar uma reprodução invalida apresentações e
sons antigos. As peças e os lances salvos continuam sob validação do Rust.

## Refinamento 6.1.1

Na engrenagem, escolha uma mesa pronta ou uma combinação pessoal. Essa escolha abre uma **prévia**, sem alterar a partida ou as preferências salvas. **Aplicar** confirma todos os componentes em uma gravação; **Cancelar** descarta a experiência. Restaurar padrão também abre uma prévia. Fora dessa sessão explícita, os componentes rápidos continuam salvando ao mudar.

Expanda “Salvar e organizar combinações” para dar nome à mesa atual, renomear ou remover uma seleção. Remover a combinação em uso mantém os componentes atuais. Os dados ficam no perfil e nos backups existentes. Tema da aplicação, volume geral, força e ritmo dos bots são independentes dos presets.

Entalhe é uma família adicional. Preciso usa a translação atual; Tátil tem elevação mínima e acomodação breve; Expressivo acrescenta acentos curtos. Os perfis de duração não mudam. Movimento reduzido e apresentação instantânea desativam os acentos. A prévia inclui promoção em dama, torre, bispo ou cavalo, com cancelamento.

Na revisão MIND, **Começar antes da decisão** abre uma ramificação até três lances completos antes do ponto selecionado. A linha histórica continua enquanto coincidir; desvios recebem respostas legais do Stockfish. O exercício é assistido e mantém o vínculo com o original. Ao terminar, compare no MIND, reveja a origem ou guarde o ponto na repetição espaçada atual.

Mistério não anuncia se existe uma combinação. Após encerrar, a referência contextual é revelada e a sua decisão pode ser aberta no MIND. A partida histórica não é um gabarito único; uma análise insuficiente permanece inconclusiva. Não há novo rating competitivo.
