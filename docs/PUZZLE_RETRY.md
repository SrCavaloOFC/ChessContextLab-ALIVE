# Retentativa de problemas — 6.1.2

Nos problemas normais e nas decisões contextualizadas, um lance inferior mantém
o exercício aberto. O tabuleiro volta apenas o lance rejeitado, preservando os
lances corretos, a resposta adversária, o identificador e a posição atual.
O botão de próximo problema aparece após a conclusão, não após o erro.

O feedback descreve a consequência da jogada com uma variante legal e a
avaliação do Stockfish. Mate em um e empates imediatos são conferidos pelas
regras do tabuleiro. A continuação correta não é revelada no feedback de erro.
Uma variante calculada não representa uma prova de todas as defesas. Se a
busca for inconclusiva, não é registrada uma derrota por essa jogada; o usuário
pode tentar outra opção ou escolher **Analisar mais esta jogada**.

A busca inicial tem orçamento curto. O tempo total também depende da posição,
da fila do motor e do computador. A análise adicional é explícita; respostas
repetidas usam cache apenas na mesma posição e configuração.

A primeira pontuação continua valendo uma única vez. Resolver após receber
feedback é treino assistido: não transforma o erro inicial em vitória com rating
nem cobra novamente pela repetição. Nas decisões pessoais, esse acerto não é
contado como reconhecimento independente na repetição espaçada. Relógios,
prazos e erros de séries não são reiniciados pela retentativa.

Uma decisão contextualizada mantém a mesma posição durante suas tentativas.
Se a resposta HTTP se perder, uma nova tentativa manual com o mesmo lance pode
recuperar o feedback em cache, sem duplicar seu registro. Nos problemas com
vários lances, a revisão da posição continua obrigatória para impedir respostas
antigas de sobrescrever o progresso.

Tentativas antigas salvas como erradas podem usar **Continuar desta posição**,
mantendo o prefixo aceito e a pontuação já registrada. A atualização não muda o
esquema dos dados nem substitui partidas, preferências ou histórico pessoal.

## Verificação

`node scripts/test-puzzle-retry.mjs` executa nove grupos com perfil temporário:
mate em um, combinação de dois lances, retomada legada pela interface, promoção
arrastada com avanço automático ligado, perda da resposta HTTP, decisão pessoal,
retorno inconclusivo com análise adicional, série cronometrada e ganho material
avaliado pelo Stockfish sem objetivo de mate. O teste nativo
WebView2 também verifica a combinação e o retorno da peça. A suíte participa da
homologação de cada instalador no GitHub, dentro da prova FLOW já exigida.

Os testes usam cópias isoladas dos bancos; nunca o perfil do jogador. A versão
deve ser publicada primeiro no canal Testes. A promoção para Oficial continua
dependendo da aprovação do proprietário. O pacote de áudio não é alterado.
