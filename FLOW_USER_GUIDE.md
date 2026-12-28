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
