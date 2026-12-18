# Chess Context Lab 5.0 ALIVE Alpha

Jogue offline no Windows x64. O aplicativo usa o tabuleiro, as peças, o cavalo e a paleta da 4.0 Alpha. No primeiro início há 5.004 partidas, 102.347 problemas e um rating tático interno inicial de 1.200. Seu histórico e seus estudos ficam na pasta local.

Esta distribuição é **Alpha**. Leia [o relatório](RELATORIO.md), [as limitações](KNOWN_ISSUES.md) e [os testes](TEST_REPORT.md). As capturas usam perfis de teste. A instalação nova não inclui os resultados desses perfis.

![Início da ALIVE com destaque histórico e acesso à Jornada](docs/home5.png)

## Trazer um perfil da 4.0 Alpha

1. No **Perfil** da instalação antiga, faça um backup. Guarde uma cópia fora da pasta. Feche o servidor com `Ctrl+C`. Se puder, termine antes a partida com relógio, pois o tempo continua a correr.
2. Extraia o ZIP da 5.0 em **uma pasta nova**, fora da pasta antiga. Rode `migrar_4_0.bat` **antes da primeira abertura de `iniciar.bat`**. Cole o caminho da pasta antiga `ChessContextLab` que contém `games` e `data`. Para uma instalação 3.0, use `migrar_3_0.bat` em seu lugar. Use somente uma origem confiável.
3. A cópia conserva os bancos, inclusive o histórico e os favoritos, e copia os PGNs. Os caminhos personalizados do motor e das tabelas são limpos por segurança. O assistente não funde dois perfis. Se a pasta de destino já tiver sido usada, extraia outra cópia em uma pasta vazia.
4. Após a confirmação, abra `iniciar.bat` na pasta nova. Aguarde a verificação, a cópia de segurança automática em `backups` e a atualização para o esquema 5. Confira o nome, rating, partidas, biblioteca, comentários e exercícios. Volte a configurar caminhos externos se preciso.
5. Conserve a versão original e os backups antigos. Para voltar à 4.0, abra a pasta anterior com os próprios dados. O banco atualizado e as novas sessões não são retrocompatíveis. Evite usar as duas versões ao mesmo tempo.

## Roteiro da ALIVE

### Da partida ao estudo

- Na tela inicial, acesse **Ver confrontos**. Escolha um rival e fixe-o se quiser. Sem seleção, o atalho usa o adversário do último resultado contra bots. A nova série começa em **Criar série**. O placar considera somente partidas com resultado. Uma revanche iniciada pelo resumo de uma competição é amistosa.
- Para jogar sem torneio, escolha **Jogar** e uma cor. O diálogo do adversário é opcional. Ao encerrar, o resultado oferece revisão, PGN, Studio e, se houver lances padrão, Multiverse. **Abandonar** registra derrota. Encerrar manualmente sem resultado conserva `*`.
- Depois da revisão, clique em um lance seu. Em **Investigar a posição**, assinale peças próprias atacadas e sem defesa, exceto o rei. Confirme mesmo se não encontrar nenhuma. O critério geométrico inclui o controle de peças cravadas. **Tentar outro lance** cria ou reutiliza um exercício pessoal, conferido pelo motor. O Coach aceita alternativas quando a busca sustenta a resposta.
- Abra **Jornada** e clique em **Investigação** ou **Revisão**. A área mostra tentativas, exemplos, dois períodos consecutivos de 30 dias e a explicação do critério. Um mesmo problema pode contribuir para mais de uma habilidade. Nenhuma ferramenta depende de desbloqueio.

![Árvore de habilidades após um exercício pessoal](docs/journey5.png)

- Volte à partida pelo histórico. Em **Multiverse**, escolha o momento anterior ao lance e jogue uma opção diferente contra o Stockfish. Você assume o lado da vez. A continuação padrão começa sem relógio. O resultado compara os dois lances e usa análises disponíveis. Se o lance da origem era do adversário, pode não existir uma avaliação individual dele. Clique em **Multiverse** outra vez para comentar, nomear, favoritar ou exportar a árvore. O PGN registra as linhas com lances. Um ramo sem lance permanece só no histórico local.
- No **Laboratório**, avance até a posição desejada, desenhe setas com o botão direito e use **Guardar estudo**. A cópia salva a linha até o cursor, suas marcações e o comentário. **Estudos** mostra os 100 registros mais recentes. Guardar outra versão cria uma nova cópia.

![Escolha de uma continuação na árvore](docs/tree5.png)

### Arena e temporadas

Inicie uma série de quatro jogos com cores alternadas ou um torneio de quatro participantes em três rodadas, todos contra todos. Escolha o relógio para suas partidas. O regulamento não permite desfazer nem reiniciar na competição. O menu de temporada agrupa pelo início na semana ISO, no mês ou por um nome de circuito. A ausência não desconta pontos e a data não expira uma competição.

Clique em **Jogar rodada** quando for sua vez. Nas demais mesas, use **Executar confronto**. Cada jogada legal é gravada. Após uma pausa ou interrupção, abra a mesma competição e retome a mesa pendente. Iniciar outro jogo pede pausa ao confronto automático. A tabela usa 1 por vitória e ½ por empate. Os melhores empatados compartilham o título somente após todos os resultados. É possível rever a partida ou baixar seu PGN. As temporadas resumem as 100 competições mais recentes.

![Tabela de uma série criada em perfil temporário](docs/arena5.png)

### Universe, Academia e Blind

**Universe** reúne os clássicos anteriores ao ano 2000. Filtre por período ou participante e confira fonte, evento e abertura. As quatro posições guiadas correspondem à Imortal de 1851, à Ópera de 1858, a Byrne–Fischer de 1956 e a Kasparov–Topalov de 1999. **Desafio** pede o lance histórico sob um objetivo específico. **Estudar** abre a partida inteira e **Jogar Context** seleciona a mesma fonte. O botão da miniatura na tela inicial pausa ou retoma a prévia.

![Recorte do arquivo de Morphy](docs/universe5.png)

**Blind** oferece visão relâmpago, memória de finais e reconhecimento do último lance. Selecione de 3 a 30 segundos ou encerre a observação cedo. Na memória, escolha uma peça e clique nas casas para recolocá-la. O X da paleta apaga. Nas perguntas, confira a explicação ao responder.

Em **Jogar às cegas**, configure um adversário, uma cor, quais peças ocultar e, se desejar, uma FEN. Digite SAN em inglês (`Nf3`, `O-O`) ou UCI (`g1f3`, `e7e8q`). O tabuleiro fica indisponível para entrada direta. A notação inválida mantém as peças ocultas. Revelar por três segundos, desfazer ou reiniciar registra ajuda. O painel separa esses resultados. O recurso é um exercício de memória em um aplicativo local. A posição existe no navegador para exibição temporária.

### Context Studio

Abra o Studio no resultado. Selecione um instante, tema, orientação, formato e largura. Nomes e rating vêm ocultos. O rating opcional é o tático atual do perfil. A precisão depende da análise. O comentário é opcional e separado da anotação privada. Confira a prévia antes de compartilhar.

PNG e JPEG usam larguras de 480 a 2.160 pixels. GIF e WebM reproduzem posições reais em sequência, com até 180 meios-lances por trecho. Na posição final, a exportação da animação volta ao início. Nos demais casos começa no cursor. O GIF usa paleta de 256 cores. O WebM depende de `MediaRecorder` e `captureStream`. Mantenha a janela visível durante a gravação. Fechar o diálogo cancela a geração. Não há upload nem trilha sonora incorporada.

![Cartão de uma posição escolhida no Studio](docs/studio5.png)




**Versão 2.0.** O assistente original `migrar_2_0.bat` continua disponível como alternativa para origens 2.0. Use apenas um assistente por instalação. Nesse caminho o migrador protege o banco anterior em `backups/anterior.sqlite3` durante a atualização de esquema. Partidas antigas sem tempos registrados ficam fora das médias correspondentes.

## Começar no Windows

1. Use o Windows 10 ou 11 **x64 Intel ou AMD** com um navegador atual, como Edge, Chrome ou Firefox. Reserve cerca de 1 GB livres para extração e preparação, além do espaço das suas coleções.
2. Clique com o botão direito no ZIP, escolha **Extrair tudo** e abra a pasta `ChessContextLab` extraída. Prefira uma pasta local curta na qual você possa gravar arquivos. Mantenha suas subpastas juntas.
3. Dê **dois cliques em `iniciar.bat`**. O programa verifica os componentes, prepara o motor e abre o navegador. Na primeira vez, aguarde a extração do Stockfish. O endereço padrão é [127.0.0.1:8765](http://127.0.0.1:8765).
4. Deixe a janela do servidor aberta enquanto joga. Para desligar, volte a ela e pressione `Ctrl+C`. Se houver análise em curso, o programa pode aguardar o fim da busca atual.

O pacote completo contém Python 3.13.12 portátil, a biblioteca `chess` 2.0.0, SQLite, Stockfish 17.1 oficial x64 e os recursos da interface. A instalação padrão funciona sem serviços externos. Você não precisa instalar Python no sistema, criar uma conta, usar hospedagem ou digitar comandos. O instalador não altera o PATH do Windows.

`instalar.bat` e `instalar_stockfish.bat` executam a mesma verificação sem abrir a mesa. Servem para preparar ou recuperar componentes antes de jogar. O instalador consulta o GitHub oficial apenas se faltarem tanto um motor funcional quanto o arquivo do motor em `packages`. Uma nova extração do ZIP completo também resolve essa falta sem download. Os scripts verificam os hashes SHA-256 do pacote de xadrez e do arquivo de instalação do motor antes de usá-los.

**Imagens de referência.** Algumas capturas das ferramentas herdadas mostram a interface anterior. Os atalhos de Jornada e do Studio aparecem nas capturas da ALIVE.


## Um primeiro treino na Alpha

1. Na instalação nova, clique em **Jogar agora**, selecione uma cor e jogue sem pistas. Ao terminar, veja o resultado no painel lateral. A revisão pode levar alguns minutos conforme o número de lances e o perfil do motor.
2. Selecione **Momentos decisivos** ou clique num lance seu. Leia a explicação e compare a resposta do adversário com a variante sugerida. O painel de momentos mostra até quatro erros, erros graves ou oportunidades marcadas. No jogo local de duas pessoas, a avaliação gráfica é das brancas e a precisão é conjunta.
3. Use **Transformar em exercício** num lance analisado do xadrez padrão. A posição anterior precisa ter pelo menos duas opções legais. O Stockfish precisa obter duas linhas de profundidade 10 ou superior, em uma busca de até dois segundos com alvo de pelo menos 14. Salvar duas vezes mantém um exercício por partida e lance.
4. Abra **Context Coach** e refaça o exercício sem ver a resposta. A página reúne exemplos reais de erros e oportunidades, os exercícios pessoais e a fila de revisões. Na amostra das últimas 100 sessões analisadas, o Coach considera apenas as individuais de xadrez padrão. Com menos de cinco partidas ele avisa que faltam dados. Os agrupamentos descrevem o que aconteceu no tabuleiro. Uma categoria pode representar só a fase da partida.
5. Abra **Histórico** para reencontrar um jogo, pesquisar nomes ou comentários, marcar favoritos na ficha, filtrar por modalidade, data ou resultado e exportar a página em PGN. O resultado também oferece revanche para partidas com configuração gravada. A reanálise bem-sucedida arquiva a revisão substituída. A interface exporta em JSON até 20 revisões anteriores.

![Revisão e criação de um exercício a partir de um lance real](docs/review5.png)

### Tomar decisões sem pista

Em **Jogar → Context Decision**, escolha um lance em uma posição retirada da biblioteca. Pode ser uma decisão tranquila. A comparação só aparece depois da escolha. Esse fluxo e os exercícios pessoais não alteram o rating.

O Stockfish procura a referência e compara as jogadas candidatas a partir da mesma posição. São duas buscas de até dois segundos cada, com alvo mínimo de 15. Linhas incompletas ou comparação abaixo da profundidade 10 deixam a decisão aberta. Em avaliações numéricas, uma diferença de até 35 cp é aceita, de 36 a 74 cp fica inconclusiva e a partir de 75 cp indica opção inferior. Para um mate favorável encontrado na referência, a opção precisa apresentar mate em prazo igual ou menor nessa busca. As linhas e a profundidade permitem conferir a indicação.

### Escolher uma partida

| Em Jogar | O que você vai encontrar |
|---|---|
| Context Mistério | Sorteio entre biblioteca geral, Defesa, Caos e Reviravolta. Nomes, resultado e critério aparecem na ficha final. |
| Context Defesa | No original, o rei fica em xeque e há diferença relevante entre duas respostas. |
| Context Caos | A partida de origem tem trocas, xeque e desequilíbrio material em posição ainda disputada. |
| Context Reviravolta | Uma resposta do adversário devolveu ao jogador a chance de igualar ou ficar melhor na busca de referência. |
| Context Mestres | Kasparov contra Topalov em 1999 e partidas importadas em que os dois cabeçalhos de título registram GM. |
| Context Real | Jogadores do Lichess. Se informar seu rating no Lichess, o sorteio exige uma diferença máxima de 150 pontos na cor escolhida. Em caso de seleção vazia, tente outro valor ou deixe o campo em branco. |
| Partida local | Dois nomes, um tabuleiro, opção de giro a cada turno e relógio compartilhado. O abandono se aplica à cor da vez. |
| Chess960 | Posição de 0 a 959 ou aleatória, contra um bot ou outra pessoa. Para rocar, mova o rei até a torre. A posição 518 tem o arranjo convencional. |

Para os três modos temáticos há doze seleções de cada cor por modo. A ficha final identifica a posição, o critério e duas candidatas da partida original. O botão que leva ao ponto só aparece se você o alcançou pelo mesmo caminho. A revisão do seu treino usa exclusivamente os lances disputados. Em uma revanche de modos com sorteio, a seleção pode mudar.

**Context Espelho** fica no painel de resultado de jogos padrão com lances ou nas fichas reveladas da Biblioteca. Para rejogar sua própria partida, importe o PGN, filtre pelo seu nome, revele as fichas, escolha Espelho e indique a cor que jogou. O adversário segue a linha até o primeiro desvio. O resumo mostra o resultado original, a extensão do trecho em comum e, se houver dois lances para comparar, o primeiro desvio. Em um registro local com dois jogadores salvo pelo Lab, o Espelho assume as brancas.

### Usar a Academia e as aberturas

A **Academia** traz oito aulas introdutórias e quatro reconstruções históricas. Leia a tarefa, resolva no tabuleiro e confira a explicação. O progresso é persistente. Cada posição ensina um objetivo específico, como fazer roque ou promover a torre.

Em **Aberturas**, siga os lances da biblioteca pelo tabuleiro ou pela lista. A frequência se refere às partidas que continuaram depois da sequência exata. Confira vitórias de brancas, empates e vitórias de negras. Uma amostra pequena pode distorcer as porcentagens. Salve a linha com cor e comentário no repertório. Salvar a mesma sequência atualiza a ficha. A lista traz até 100 linhas recentes. O explorador admite 80 meios-lances por sequência.

![Uma aula interativa da Academia](docs/lesson4.png)

### Controles e preferências

- **Ctrl+K** abre a busca. Durante o jogo, **F** ativa ou encerra a concentração. Você pode ocultar os lances e usar tela cheia. **Esc** cancela a seleção ou o premove antes de sair do foco. O navegador também pode usar Esc para sair da tela cheia.
- Com o tabuleiro em foco, mova o cursor pelas setas e confirme origem e destino com **Enter**. Fora dele, as setas navegam pela partida. Um × dá retorno visual de ação inválida.
- Em **Configurações**, experimente contraste reforçado, tamanho de texto, tamanho de tabuleiro, redução de movimento e os pacotes Context Original, Madeira, Clássico, Digital e Silencioso. Há opções de giro local, diálogos de bots, resumo semanal, agendamento de revisões, backup e análise automática.
- Em **Bots**, escolha dificuldade fixa ou adaptativa. A adaptação seleciona outro perfil antes de começar, sem mudar a força durante a partida. Rápida, normal e lenta consideram até 5, 10 e 20 resultados contra bots. Antes do terceiro resultado, a base é Casual. Depois disso, a faixa média arredondada sobe com 65% ou mais dos pontos e desce com 35% ou menos. Empate vale meio ponto. É possível pedir uma faixa acima ou abaixo. O ajuste geral de força do motor é independente. **Ver confrontos** consulta até 100 jogos e lista os oito mais recentes desse bot.
- Em **Problemas**, escolha uma sessão livre, com 5, 10, 25 ou 50 problemas ou personalizada de 1 a 500. O avanço automático após acerto é opcional. Erros, abandonos e dicas podem colocar um problema na revisão. A corrida, a sobrevivência e o estudo assistido ficam de fora. Os intervalos são de 1, 3, 7, 14 e 30 dias. Acerto sem dica avança um intervalo, salvo se demorar mais que 50 segundos mais a dificuldade dividida por 20. Dica ou erro retorna ao intervalo de um dia. A revisão não altera o rating.
- As divisões do rating tático interno são Bronze abaixo de 600, Prata a partir de 600, Ouro de 1.000, Platina de 1.400, Diamante de 1.800, Mestre de 2.200 e Titã de 2.600. São marcos pessoais. O piloto de calibração dos bots está em [TEST_REPORT.md](TEST_REPORT.md).

### Finais com Syzygy

Opcionalmente, selecione em **Configurações → Motor** a pasta local absoluta onde estão suas tabelas confiáveis `.rtbw` e `.rtbz`. No laboratório, use **Analisar** em uma posição de até sete peças sem direitos de roque. WDL é o resultado teórico para o lado a jogar com contador zerado. DTZ mede distância até um lance que zera o contador, com convenções da tabela. Não é distância até o mate. Confira a regra dos 50 lances se o contador real for diferente de zero. A contagem de arquivos não garante cobertura. A Alpha não distribui nem baixa as tabelas. Remova o caminho para desativar.



## Partidas

Na página inicial, **Jogar agora** abre o Context Original. **Jogar** leva à lista de modalidades. O ícone de menu recolhe a barra lateral ou abre o menu em telas estreitas. Há um perfil local por instalação.

### Context Original

- **Escolha a cor** ou use **Sortear**. Clique em **Jogar**. A opção padrão sorteia uma das partidas da biblioteca. As negras recebem o primeiro lance das brancas automaticamente.
- **Mova** por clique na origem e no destino, arraste ou toque. Para o roque, mova o rei duas casas. Na promoção, escolha uma das quatro peças. O tabuleiro destaca seleção, destinos legais, último lance e xeque.
- **O adversário** segue a sequência principal enquanto todos os lances coincidem. O primeiro desvio ou o fim do registro passa a vez do adversário ao Stockfish. Uma transposição posterior não reativa o registro. Nenhuma indicação dessa troca, avaliação ou sugestão aparece durante o treino normal.
- **Navegue** clicando na notação ou usando ←, →, Home e End. Uma posição anterior serve para consulta. Para continuar a jogar, volte ao último lance. Use **Girar** para mudar a orientação sem trocar a cor.
- **Desfazer** retira sua última jogada e a resposta correspondente. Se voltar à linha histórica, o adversário pode segui-la de novo. **Reiniciar** descarta os lances e mantém a partida e a cor. O programa pede confirmação.
- **Conclusão** ocorre por mate, empate ou **Encerrar e analisar**. A partida histórica pode ter terminado por abandono ou acordo. Seu treino continua se o tabuleiro ainda admitir jogo. A repetição tripla e a regra dos 50 lances são aplicadas automaticamente quando a posição efetivamente alcançada permite o empate. O encerramento manual fica registrado sem vitória atribuída.
- **Retomar** é automático ao reabrir o programa com um treino ativo. Há uma sessão ativa por instalação. Use uma aba de cada vez. Os lances são salvos localmente após cada turno processado.

### Outros modos

- **Context Tático** escolhe um dos quatro clássicos com combinação conhecida para a cor do jogador. Três linhas são de brancas e uma de negras. O instante da tática fica oculto. O motor passa a responder à posição real assim que a partida se desvia.
- **Context Reação** usa a seleção da biblioteca e troca para o motor a partir de um ponto variável da abertura. Ele escolhe entre alternativas ponderadas e pode coincidir com o registro.
- **Bots** oferece 31 personalidades, 12 estilos e sete faixas de força estimada, de iniciante a extremo. Os números indicam a ordem de dificuldade pretendida e não têm calibração oficial. A ficha mostra suas vitórias, empates, derrotas e encerramentos manuais. A estrela registra sua primeira vitória nesse confronto.
- **Stockfish** em Jogar usa o nível ajustado de 0 a 20. A opção **Força máxima** em Bots usa a melhor resposta do motor sem atenuação, dentro do orçamento de busca.
- **Treino de finais** começa numa das 16 posições do seletor. Pratique dama, torre, oposição com peão, dois bispos, torre com peão avançado ou bispo e cavalo. As brancas enfrentam o Stockfish. A dificuldade varia e a posição inicial pode levar a empate com defesa correta.

![Seleção de adversários](docs/bots.png)

Cada bot usa candidatos reais do Stockfish. A faixa de dificuldade limita o tempo, a profundidade e o número de candidatos. Entre os candidatos que passam pelo limite de perda em centipeões, a seleção pondera a diferença para a melhor opção e características como desenvolvimento, recaptura, cobertura e pressão perto do rei. Há variação entre partidas. Uma máquina mais rápida ou mudanças nos ajustes podem alterar sensivelmente a força real. Os estilos são tendências, sem garantia de um comportamento em cada partida.

### Tabuleiro e relógio

- Com o botão direito, clique numa casa para marcá-la ou arraste entre duas casas para criar uma seta. Use Shift, Alt ou Ctrl para variar a cor. Repita a anotação para apagá-la ou clique com o botão esquerdo para limpar.
- Com os premoves ativos, selecione origem e destino enquanto o adversário pensa. Uma seta roxa marca o lance antecipado. Ele só será executado se ainda for legal. Clique com o botão direito para cancelar. O premove de promoção usa dama.
- Escolha sem limite, 1+0, 2+1, 3+0, 3+2, 5+0, 5+3, 10+0, 15+10, 30+0, 60+30 ou personalizado. O primeiro número é o tempo inicial em minutos. O segundo é o incremento em segundos, somado após cada lance. A opção personalizada vai de 0,1 a 180 minutos e de 0 a 180 segundos de incremento.
- O servidor grava o saldo e o instante de início da vez. **O tempo continua correndo ao minimizar, recarregar e fechar a página.** A situação é conferida novamente ao retomar. Evite alterar o relógio do sistema. Em caso de interrupção do motor, use Tentar novamente. Desfazer recupera o saldo salvo antes daquele turno. Reiniciar restaura a duração inicial.
- Ao esgotar o tempo, o jogador perde, salvo quando a verificação de material insuficiente do adversário indica empate. A regra é baseada no material reconhecido pela biblioteca de xadrez. Posições mortas excepcionais por bloqueio podem exigir avaliação humana.

### Personalizar

Em **Configurações**, ajuste o motor, a aparência, a jogabilidade e o áudio. Salve os ajustes do motor no painel próprio. As demais abas compartilham o botão de salvar. O botão de alto-falante no topo silencia a interface. Os 22 efeitos sonoros são gerados localmente após a primeira interação. Há ajustes independentes por efeito, volume geral, lances e avisos. Se o sistema operacional pedir movimento reduzido, a movimentação das peças respeita essa preferência.

## Problemas e desafios

Em **Problemas**, escolha modalidade, tema, dificuldade, coleção e tempo. Escolha **Mistos** para sortear entre temas. A coleção inicial contém 102.347 posições do Lichess, 30.827 delas com mate na sequência. Use a estrela para marcar uma posição, inclusive enquanto resolve. O histórico permite refazer um problema em modo livre.

- **Competitivo** altera o rating na primeira tentativa elegível. **Livre** serve para praticar. Uma dica mostra a origem e outra revela o destino. Pedir a solução ou trocar um problema não concluído registra abandono. Abrir a análise com auxílio encerra a tentativa sem alterar o rating.
- **Corrida tática** mantém o mesmo prazo entre problemas por 1, 3, 5 ou 10 minutos. Também é possível escolher sem limite. Use Próximo ao terminar cada posição.
- **Sobrevivência** eleva a dificuldade a cada posição e termina ao alcançar o limite de erros escolhido (1 a 10) ou ao esgotar as posições mais difíceis da coleção.
- **Treino de fraquezas** começa depois de haver falhas registradas. Entre temas com erros, seleciona o menor valor de `(acertos recentes + 1) / (tentativas recentes + 2)` para até 20 tentativas de cada tema. A sugestão melhora com mais dados.
- Em **Desafio diário**, abra o dia marcado no calendário. A data local determina a posição por índice na lista de IDs ordenados. O sorteio fica gravado para aquela data, inclusive após importar mais problemas. A primeira solução sem motor no próprio dia registra o tempo e a sequência. Refazer ou completar dias passados serve para praticar. A sequência continua ativa até o fim do dia seguinte ao último acerto.
- **Estatísticas** separa partidas, modalidades táticas e categorias. **Histórico** lista partidas e tentativas em páginas de 20, com variação de pontos, data, dificuldade e tempo. **Perfil** reúne nome, avatar, recordes, 15 conquistas e exportação de um resumo em JSON.

![Exemplo de posição da coleção e dica de origem](docs/problema.png)

### Rating interno

Esta é uma adaptação local de Elo para problemas. Os resultados não equivalem a ratings do Lichess, Chess.com ou FIDE. Partidas contra bots e treinos Context recebem estatísticas separadas.

Com rating atual `R`, dificuldade do problema `D` e número de dicas `h`, a expectativa é `E = 1 / (1 + 10^((D − R) / 400))`. O fator K é 32. O ajuste é arredondado ao inteiro mais próximo e o piso do rating é 100.

| Resultado competitivo | Variação antes do arredondamento |
| --- | --- |
| Acerto | `32 × (1 − E) × 0,4^h` |
| Erro ou tempo esgotado | `−32 × E` |
| Abandono ou solução revelada | `−32 × E × 0,65` |

Somente a primeira tentativa registrada para aquele ID pode pontuar, se for competitiva e sem motor. Assim, resolver primeiro em modo livre também impede pontuar por memorização. O gráfico mostra até 120 resultados competitivos recentes. O histórico preserva todas as tentativas. A taxa de acerto geral inclui repetições, desistências e modos de prática, exceto estudo assistido. Uma posição pode contar em mais de uma categoria.

### Quando há outra solução

Após verificar a legalidade, o programa aceita a continuação da base. Para um lance diferente, solicita ao Stockfish uma busca restrita às duas candidatas. O alvo é pelo menos profundidade 16 e o orçamento é de pelo menos 1,5 s, mesmo no perfil econômico. A busca termina no primeiro limite atingido. A nota mostra a profundidade alcançada e as avaliações do lado que resolve.

- Para mates em até três, quando a busca indica outra linha vencedora dentro do prazo, o programa também verifica as possíveis defesas até um limite de 18.000 nós. Se a verificação não confirmar, a tentativa fica inconclusiva. Para mate, a variante alternativa precisa terminar em mate no tabuleiro dentro do prazo restante. Uma busca sem mate pode ser inconclusiva. Não dar mate no último lance, permitir mate contra si ou encontrar um mate apenas fora do prazo com profundidade suficiente são motivos de recusa.
- Para outros problemas, com profundidade efetiva de pelo menos 10, uma perda de 100 cp ou mais, ou a queda de pelo menos +1,00 para igualdade ou desvantagem, indica falha. Dentro de 30 cp da referência, a opção precisa manter pelo menos +1,00 ou, se a referência for menor, pelo menos −0,25. Quando a referência ganha material, procura-se ganho material na continuação alternativa ou mate a favor.
- Se o motor não responder, faltar continuação ou o resultado ficar na faixa incerta, o tabuleiro permanece aberto. O lance inconclusivo por si só não gera erro. O relógio de modalidades cronometradas continua valendo. Uma alternativa aceita substitui a continuação da tentativa. O exercício original permanece intacto.

Essas regras combinam buscas finitas e critérios do Lab. Uma variante principal mostra a continuação encontrada, sem esgotar todas as defesas possíveis. As linhas de referência da coleção foram reproduzidas para verificar a legalidade. Não houve nova prova de otimalidade de cada solução.

### Importar mais posições

Use **Problemas → Importar CSV** com o arquivo UTF-8 descompactado, separado por vírgulas, de até 2 GiB. A [base de problemas do Lichess](https://database.lichess.org/#puzzles) é distribuída sob CC0. Descompacte `.zst` antes da importação. Para uma coleção maior que o limite, divida o CSV preservando o cabeçalho em cada parte. Reserve espaço para o arquivo temporário, o banco e os índices.

Use o modelo em `puzzles/lichess.csv`. Os campos obrigatórios são `PuzzleId`, `FEN`, `Moves` e `Rating`. Recomenda-se incluir `Themes` e `GameUrl`. A FEN precede o lance que cria a oportunidade. A primeira jogada em UCI é aplicada antes de mostrar o problema. Seguem-se o lance do aluno, a resposta e assim por diante, terminando com o aluno. A importação ignora linhas inválidas, IDs repetidos e duplicatas de posição com a mesma linha. Confie apenas em bases de procedência conhecida.

Os temas combinam etiquetas de origem e critérios locais. Garfos também entram em ataque duplo. Ganho de material compara o saldo inicial e final. Sobrecarga é uma inferência a partir de um desvio no qual um defensor abandona uma peça em seguida capturada. São filtros de estudo e podem conter classificações discutíveis. Quando disponível, o link da partida original abre o Lichess e requer internet. A posição, a solução e a análise funcionam offline.

## Como interpretar a revisão

O programa reproduz a sequência real e analisa as posições com o Stockfish em força máxima. O progresso inclui a posição inicial e cada meio-lance. Clique nos nomes para abrir a ficha original e conferir quando o motor passou a jogar. **Histórico** reabre treinos concluídos, inclusive depois de reiniciar o computador.

1. Selecione uma jogada sua na lista. A revisão mostra o que você jogou, o melhor lance encontrado, a profundidade alcançada, as avaliações antes e depois, a perda e a continuação principal sugerida.
2. Clique em **Ver melhor lance no tabuleiro**. A seta aparece na posição anterior ao seu lance. Use o mesmo controle para voltar. Você também pode percorrer os lances do adversário e clicar no gráfico.
3. Valores positivos favorecem **a sua cor**, mesmo de negras. A linha central do gráfico representa igualdade. A escala vertical comprime valores extremos. Um valor de +1,00 corresponde a 100 centipeões (cp) na escala de avaliação do motor. Isso não garante a captura literal de um peão.
4. `M+2` indica mate encontrado a seu favor em dois lances. `M-2` favorece o adversário. A posição terminal usa o resultado do tabuleiro. Quando houver mate em uma das avaliações, a comparação fica fora da média em cp. Um mate perdido ou permitido pode ser grave mesmo com uma média baixa.
5. Selecione **Ver próxima** para visitar oportunidades sinalizadas. Para executar outra busca, altere a profundidade na engrenagem e use a seta circular de **Reanalisar**. Uma análise interrompida ao fechar o servidor pode ser refeita pelo histórico.

![Avaliação do Stockfish e seta na posição anterior ao lance do usuário](docs/analise.png)

A barra lateral do tabuleiro acompanha a avaliação da posição selecionada. Use **Comparar variantes** em um lance seu para explorar uma linha salva. **Explorar posição** abre uma cópia no laboratório. **Exportar PGN** salva a partida jogada. **Cancelar análise** interrompe a busca em andamento.

### Laboratório de análise

Abra **Análise** para jogar livremente com ambos os lados. As avaliações do laboratório são sempre das brancas. Selecione **Analisar** para receber linhas com profundidade efetiva. Passe o mouse sobre uma linha para ver a seta e clique para entrar na variante. Você pode voltar à linha original ou à variante anterior. Use as setas, Home e End. As alterações no laboratório não modificam a partida registrada.

Em **Editor**, escolha uma peça ou a borracha e clique nas casas. Defina a vez e os direitos de roque antes de aplicar. Para definir en passant e contadores, use uma FEN completa. A área **FEN e PGN** aceita texto e arquivo PGN, lê a linha principal da primeira partida e exporta a linha atual. Exporte a variante antes de sair se quiser guardá-la.

![Laboratório com linhas reais do Stockfish](docs/laboratorio.png)

### Critérios de classificação

A busca fornece lances, variantes e avaliações. O aplicativo calcula a diferença entre a avaliação anterior e a posterior na sua perspectiva. Limita a perda mínima a zero e registra perda zero em cp quando você fez a primeira escolha do motor. Buscas independentes podem oscilar mesmo nesses casos.

| Indicador | Critério do aplicativo |
| --- | --- |
| ★ Melhor lance | Primeira escolha da busca |
| ✓ Preciso | Outra opção, até 30 cp de perda |
| ?! Imprecisão | De 31 a 80 cp |
| ? Erro | De 81 a 160 cp |
| ?? Erro grave | Acima de 160 cp, perder um mate encontrado ou permitir um mate antes ausente |
| ◆ Oportunidade | Há uma alternativa que merece revisão. Abra o lance para ler o motivo |

A detecção de oportunidades é uma **heurística sobre variantes reais**. Para um lance diferente da escolha principal, destaca mate perdido, queda de vantagem de pelo menos +1,00 para menos de +1,00 ou possível ganho material. Os dois últimos sinais exigem perda de pelo menos 80 cp ou erro grave. Para o material, compara o saldo nas duas últimas posições de até dez meios-lances da variante principal com o saldo da continuação jogada, incluindo a captura ou promoção original. Peão vale 1, cavalo e bispo 3, torre 5 e dama 9. Uma variante curta pode ocultar uma recaptura. Confirme as indicações com busca mais profunda. O programa não promete detectar todos os temas táticos nem prova que uma variante seja forçada.

A **precisão estimada** é a média de `100 × exp(−perda_em_cp / 180)` nos seus lances. Nas comparações sem perda numérica por haver mate, atribui-se zero a erro grave e 100 aos demais. O painel usa a média das partidas analisadas. Essa aproximação interna é sensível à profundidade e não reproduz pontuações de outras plataformas. Uma oferta de material, por si só, não recebe classificação especial.

## Biblioteca e importação

A instalação limpa contém 5.004 partidas. As 5.000 partidas públicas extras estão em `collections/real.pgn`. A coleção inicial preserva os quatro registros de `games/classicos.pgn` com seus cabeçalhos e fontes. Use **Biblioteca** para importar um ou vários arquivos `.pgn` descompactados. O aplicativo mostra quantos registros adicionou, ignorou e reconheceu como duplicados.

- **Mais filtros** permite buscar texto em evento, abertura e resultado. Se quiser ver a partida antes de jogar, selecione **Revelar fichas para estudo**. Use **Reproduzir** para ver a linha no laboratório e **Pausar** para analisar. O botão **PGN** exporta a linha principal com cabeçalhos básicos.
- Pesquise por parte do nome de qualquer jogador, ano e intervalo de lances. A busca ignora maiúsculas e acentos. Para uma quantidade exata, use o mesmo mínimo e máximo. A contagem vai pelo número do último lance, ainda que somente as brancas tenham jogado nele.
- Clique em **Buscar**. Escolha um número anônimo ou sorteie entre os resultados, selecione sua cor e clique em **Jogar**. Filtros muito específicos podem permitir deduzir a partida. Para a maior surpresa, mantenha a biblioteca completa.
- O limite do envio pela interface é de 2 GiB por arquivo. Para coleções maiores, coloque os PGNs em `games/imported` com o servidor fechado e reinicie. A primeira indexação pode demorar. Os arquivos inalterados não são relidos a cada início. Reserve espaço para a cópia e o índice SQLite.
- Funciona com UTF-8, UTF-8 com BOM, UTF-16 com BOM e Windows-1252. Use uma linha em branco entre partidas. Só entra a linha principal de xadrez padrão a partir da posição inicial. Comentários e variantes secundárias ficam preservados no PGN, fora da reprodução. Registros vazios, posições iniciais diferentes, variantes incompatíveis, lances nulos e erros de leitura reconhecidos são ignorados.
- A identidade de uma partida combina os dois nomes, a data e a sequência de lances. Reimportar os mesmos dados não multiplica os registros. Quando há novidades, o programa guarda o PGN integral em `games/imported` sob um nome derivado do conteúdo.

A notação dos lances segue o padrão internacional do PGN. `K` representa rei, `Q` dama, `R` torre, `B` bispo e `N` cavalo. `x` indica captura, `+` xeque e `#` mate.

## Configurar o motor

O padrão usa até duas threads, 128 MB de hash e nível 10 para o adversário ajustável. A seleção de um perfil preenche os campos. Confirme as mudanças para aplicá-las.

| Perfil | Threads, até | Hash | Profundidade | MultiPV | Tempo por posição |
| --- | ---: | ---: | ---: | ---: | ---: |
| Econômico | 1 | 32 MB | 10 | 1 | 450 ms |
| Equilibrado | 2 | 128 MB | 14 | 2 | 1.200 ms |
| Alto desempenho | 6 | 768 MB | 18 | 3 | 3.200 ms |
| Análise profunda | 10 | 2.048 MB | 24 | 4 | 12.000 ms |

Os perfis **Torneios** e **Calibração** preenchem respectivamente 2 e 1 threads, 128 e 32 MB de hash, profundidades 14 e 12, duas variantes e 400 e 100 ms. O processo de revisão limita o hash a 512 MB e usa até quatro threads. As mesas automáticas da Arena têm orçamento próprio. O piloto de calibração é executado separadamente pela linha de comando.

Em **Personalizado**, use de 1 a 32 threads, limitado ao que o sistema informa, 16 a 4.096 MB de hash, profundidade de 6 a 32, MultiPV de 1 a 5, tempo de busca de 80 a 30.000 ms, nível de 0 a 20 e ajuste de bots de −2 a +2 faixas. A memória total inclui motor e redes neurais. A força máxima, a revisão e o laboratório usam nível 20. Em revisão individual, as múltiplas variantes são calculadas quando é a sua vez. O adversário comum usa até 350 ms. Bots têm limites individuais e reduzem o tempo em função do relógio.

Para um Ryzen 7 9800X3D com 32 GB, comece em **Alto desempenho** para revisões e reserve **Análise profunda** para posições selecionadas. A recomendação considera os recursos disponíveis, sem medição neste modelo de processador. O motor não fica buscando em repouso.

Para usar outro Stockfish, indique no campo de executável da aba Motor ou em `STOCKFISH_PATH` o caminho completo de um executável UCI de confiança, incluindo a extensão `.exe`. Deixe as redes externas que ele exigir na pasta do binário. O programa também procura em `engine`, no PATH e nas pastas Stockfish de Program Files e LocalAppData. Um motor só aparece como pronto depois da identificação UCI, da verificação das opções e de uma resposta ao comando de prontidão.

## Dados, cópias de segurança e diagnóstico

1. Em **Perfil**, escolha **Criar e baixar backup**. O programa grava `backups/Lab-*.zip` e oferece download. Guarde uma cópia fora da pasta da instalação. O arquivo inclui os bancos SQLite e as partidas PGN.
2. Para restaurar em outra instalação, inicie o aplicativo uma vez e coloque o ZIP confiável na subpasta `backups`, criando-a se necessário. Preserve o nome original `Lab-AAAAMMDD-HHMMSS-microssegundos.zip`. Abra novamente o Perfil.
3. Encerre partidas e análises. Selecione a cópia, escolha **Restaurar ao reiniciar** e confirme. Feche o servidor com `Ctrl+C` e execute `iniciar.bat`. A restauração verifica os bancos e salva uma cópia do estado anterior. Aponte novamente o caminho de um executável personalizado se necessário.

O backup diário opcional é feito ao abrir o aplicativo quando ainda não há um ZIP do dia. Não há exclusão automática. Controle o espaço em disco. A restauração pela interface aceita apenas backups confiáveis das versões 3, 4 e 5 com até 50.000 entradas e 4 GiB descompactados. Para perfis maiores, conserve uma cópia manual da pasta inteira com o servidor parado.

A restauração substitui os dados em uso. Uma cópia inválida pode impedir a abertura antes da troca. Com o programa fechado, renomeie `data/restaurar.json` para cancelar um pedido pendente. Mantenha espaço livre para a extração e a cópia anterior.

| Caminho | Conteúdo |
| --- | --- |
| `data/training.sqlite3` | Configurações, partida ativa, histórico e análises |
| `data/tactics.sqlite3` | Banco consultado dos problemas e índices de temas e força |
| `puzzles` e `collections` | Dados originais, coleções ampliadas e índices para novas instalações |
| `data/library.sqlite3` | Índice local dos PGNs |
| `games` | Clássicos e cópias importadas |
| `engine/sf171` | Pacote oficial extraído pelo instalador |
| `runtime` e `packages` | Python portátil, biblioteca de xadrez e distribuição do motor |
| `server.py`, `training.py`, `library.py` e `stockfish.py` | Servidor local, sessões, PGN e integração UCI |
| `tactics.py`, `opponents.py`, `lab.py` e `progression.py` | Problemas, bots, relógios, análise livre e progressão |
| `static` | Tabuleiro, controles, ícones e fonte local |
| `tests` e `AUDITORIA.md` | Procedimentos e resultados da verificação |

Com o programa fechado, copie `data` e `games` para preservar seus dados. O índice é cumulativo. Retirar um arquivo do disco não remove automaticamente os registros já indexados. Para reconstruir o índice, feche o servidor, faça backup de `data`, renomeie somente `library.sqlite3` e abra o programa de novo. Os números da biblioteca poderão mudar. Os treinos concluídos mantêm a própria ficha.

**O navegador não abriu.** Deixe o servidor aberto e acesse o endereço mostrado na janela. Com a porta padrão ocupada, o servidor escolhe outra porta local. Confira o endereço na janela e consulte `logs/lab.log` se houver falha. Uma segunda instância do Windows na mesma pasta é bloqueada. Se precisar de outra porta, abra o Prompt de Comando na pasta do aplicativo e execute as duas linhas abaixo.

```bat
set CHESS_CONTEXT_PORT=8766
iniciar.bat
```

**Falha de instalação ou motor indisponível.** Confira se extraiu a pasta completa, se há permissão de escrita e se o sistema é x64. Execute `instalar_stockfish.bat`. Se o problema acontecer durante a partida, corrija a instalação e use **Tentar novamente**. Uma falha na revisão permite reanálise posterior. O aplicativo não inventa uma resposta do motor.

**Programa lento.** Diminua profundidade, threads ou hash. A revisão usa um segundo processo limitado. Pause uma mesa automática ou cancele uma revisão se a CPU estiver ocupada.

**Privacidade.** O servidor escuta apenas em `127.0.0.1`. Não exige conta. Os dados locais ficam em texto legível pelo seu usuário do sistema. O PIN ou a senha do Windows e as permissões da pasta continuam importantes em computadores compartilhados.

Leia `AUDITORIA.md` para conferir o escopo dos testes, incluindo as limitações de validação no Windows. As atribuições e licenças estão em `LICENSE.txt` e nos pacotes de terceiros.
