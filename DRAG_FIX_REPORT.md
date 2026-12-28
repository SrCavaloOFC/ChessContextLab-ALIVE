# Correção de arraste — AUREA 6.0

Um lance legal pelas regras pode ser rejeitado pelo problema ou pelo objetivo da aula. A interface mantinha o SVG da peça na posição solta durante a requisição. Quando a resposta conservava a mesma FEN, nenhum novo quadro era apresentado e o estado visual de arraste permanecia ativo. O tabuleiro lógico estava correto; outra interação podia fazê-lo reaparecer na origem.

A correção encerra o arraste depois da resposta dos modos auxiliares. Quando o lance foi aceito, a apresentação normal já assumiu a peça. Quando foi rejeitado, foi inconclusivo ou houve erro, a peça retorna à casa lógica. Cada arraste recebe uma identidade para impedir que uma resposta antiga cancele um arraste novo. Cancelamento e perda de captura do ponteiro usam a mesma devolução, respeitando as preferências de movimento.

`scripts/test-drag-recovery.mjs` reproduziu o defeito antes da correção: a aula rejeitou `a1b1`, manteve a FEN, e a verificação da posição visual expirou. O teste cobre rejeições reais de aula e de problema, respostas controladas de problema, falha HTTP, final de torres com captura rejeitada, repetições, cancelamento, perda de captura, novo arraste durante a devolução e roque aceito. A posição visual é verificada pela geometria da peça, sem clicar novamente na origem.

A homologação nativa contém verificações adicionais de FEN, identidade SVG, posição visual após quatro rejeições e roque aceito. O teste nativo prepara o SVG arrastado e usa HTTP real; o teste de integração executa o arraste completo com o mouse no navegador.

Validação local concluída: 21 grupos de regressão específicos de arraste; seis suítes existentes (ALIVE, falhas de resposta, AUREA, movimento, configurações/áudio e concorrência); cinco verificações do aplicador; homologação WebView2 no executável de produção com os recursos corrigidos; e homologação WebView2 no executável de teste recompilado com as novas verificações de rejeição. As duas homologações nativas terminaram sem erros de interface. Os comprovantes ficam no pacote da correção.

O pacote específico desta correção substitui somente `app.js`, `flow-motion.js` e `flow-ui.js`. O aplicador verifica o hash do executável 6.0, os três arquivos originais e os arquivos novos antes de escrever; exige o aplicativo fechado e salva um backup verificado. Uma instalação diferente é recusada. Histórico, partidas, preferências e bancos de dados ficam fora do conjunto de arquivos do pacote.

Para uma instalação 6.0 compatível, execute o aplicador PowerShell incluído no pacote, com o aplicativo fechado. Não é necessário executar novamente o instalador. Esta é uma correção local específica; os canais online de teste e produção solicitados pelo usuário ainda precisam ser implementados e homologados separadamente.
