# Auditoria de entrega do Chess Context Lab 3.0

## Resultado

As duas execuções da suíte automatizada passaram nos 37 testes. A segunda utilizou os executáveis de Windows sob Wine. O teste da interface 3.0 também passou com os dois servidores. **Ainda falta validar o aplicativo em uma instalação nativa do Windows 10 ou 11 e no Ryzen 7 9800X3D do usuário.**

| Execução | Ambiente | Resultado observado |
| --- | --- | --- |
| Regras, persistência, integração e motor | Linux x64, Python 3.12.14, chess 2.0.0 e Stockfish 19 | 37 de 37 em 32,975 s |
| Mesma suíte com o pacote portátil | Wine 10.0, Python 3.13.12 x64, SQLite 3.50.4, chess 2.0.0 e Stockfish 17.1 x64 | 37 de 37 em 115,629 s |
| Fluxo histórico da versão anterior | Playwright e Chromium 156 em Linux | Passou em sete larguras de 320 a 1.920 px |
| Fluxos novos | Chromium 156 em Linux, conectado ao servidor Linux e depois ao de Windows via Wine | Passaram nas duas execuções. Sete áreas verificadas em seis larguras de 320 a 1.440 px |
| Primeira abertura da aplicação | Cópia extraída em caminho com espaço, preparação local e `cmd /c iniciar.bat` no Wine | O instalador identificou Python, SQLite e Stockfish. A página inicial e as APIs responderam em 127.0.0.1 |

Os tempos são observações deste ambiente, com carga variável. O processo Windows emitiu avisos de emulação e cache de fontes do Wine. A abertura automática do navegador foi desativada nos testes com `CHESS_CONTEXT_NO_BROWSER=1`. O Chromium foi aberto pelo Playwright. Não foi testado o duplo clique no Explorer, nem a associação do navegador padrão.

## Base da atualização

O trabalho partiu do ZIP da distribuição 2.0 preservado no mesmo ambiente. O SHA-256 da base é `e7b3219b0a2fdb678f1982286a9148008040811c12f7351e4da27092f726939f`. O limite de 32 MiB para leitura do novo anexo impediu comparar esse reenvio byte a byte. Eventuais alterações particulares no reenvio não puderam ser verificadas. Os bancos pessoais ficam fora da distribuição.

O projeto mantém o pacote portátil, o Stockfish oficial para Windows, a biblioteca chess, os quatro PGNs originais, a tipografia, os desenhos das peças e a lógica de treinamento existente. O arquivo `LICENSE.txt` reúne origens e licenças. O navegador recebe recursos locais. O acesso à partida original de um problema é opcional e externo.

## O que foi verificado

| Área | Evidência e limites |
| --- | --- |
| Partidas e regras | Partida completa com mate, desvio de uma linha oculta, continuidade após o último lance, jogada ilegal, quatro escolhas de promoção, subpromoção a cavalo, captura en passant, roque, repetição tripla, desfazer e reiniciar. Verificações adicionais com FEN confirmaram afogamento, material insuficiente e regra dos 50 lances. |
| Context | Reprodução de lance histórico sem revelar a ficha, passagem ao motor após desvio, revisão do jogo efetivamente disputado, Context Tático de negras e mudança de origem da resposta em Reação. |
| Relógios | Incremento, retomada do saldo após reabrir o banco e recarregar a página, recomposição ao desfazer, reinício, derrota por tempo e empate por tempo quando o adversário tem apenas o rei. Alguns prazos foram antecipados nos bancos temporários para acionar as regras. |
| Bots | Os 31 perfis e o Stockfish sem atenuação devolveram um lance legal na posição de teste após 1. e4. Conferidos 32 nomes e avatares distintos, oito grupos, 12 estilos além do motor, resposta assíncrona, premove e registro da derrota por abandono. Não houve torneio de calibração de força. |
| Finais | As seis FENs são válidas, não terminais e admitem resposta legal do Stockfish. Uma busca adicional com Stockfish 19, profundidade efetiva 16, encontrou igualdade em Oposição e vantagem das brancas nos demais casos. Nenhuma conclusão de vitória forçada foi inferida desses valores. |
| Problemas | O teste percorreu as 2.048 linhas do CSV, validou posição, lances, preparação e mates, comparou as linhas com o índice e conferiu presença dos 26 filtros temáticos. Testou importação, linha inválida, duplicidade, favoritos, dicas, revisão, solução, repetição, bloqueio de lance ilegal e sugestão por fraqueza. |
| Alternativas | No problema Lichess `00l3p`, a referência é `f5f4` e `f5g4` também dá mate. O segundo lance foi aceito com busca real. `f6g8` foi recusado. Uma FEN de teste com rei e dama confirmou um segundo mate em dois, com resposta e continuação. Houve também teste de alternativa sem mate, busca inconclusiva e falha deliberada de motor. |
| Rating e diário | Conferidos cálculo com dicas, abandono, repetição, estudo assistido, manutenção de rating e recorde, desafio determinado pela data, sequência, persistência após reinício, prática em data anterior e bloqueio de data futura. As sequências longas foram avaliadas com datas construídas para o teste. |
| Corrida e sobrevivência | Prazos de 1, 3, 5 e 10 minutos e série ilimitada. O prazo se mantém ao trocar de posição. Conferidos limite de erros, progressão de dificuldade e recordes. O teste da terceira falha alimenta diretamente o registro dos resultados da série. |
| Análise | Integração UCI, alteração de configurações, revisão de mate perdido e de ganho material, reanálise, persistência, MultiPV com três candidatas, profundidade alcançada, navegação, cancelamento de busca livre, recuperação do motor, editor, FEN e exportação e leitura de PGN. |
| Interface | Clique, arraste, toque emulado, retorno de lance ilegal, setas, marcações, giro, transições, captura, roque e promoção. O teste instrumenta chamadas reais à API de animação e confirma a opção de desligá-las. As verificações de largura medem transbordamento horizontal. Não substituem testes de fluidez em monitores e telas físicas. |
| Som | Os 17 efeitos foram renderizados em `OfflineAudioContext`. Cada um produziu sinal não nulo e amostras distintas. Silêncio e volume geral zero produziram sinal nulo. Não foi feita avaliação auditiva por pessoas. |
| Perfil e recuperação | Nome, avatar, gravação de preferências, histórico, criação, download, integridade e restauração de backup, nova cópia anterior à restauração e preservação de favoritos. A cópia de segurança não autoriza a execução automática de um caminho de motor personalizado. |
| Migração | Banco temporário com esquema 2.0 e partida ativa, cópia em destino novo, recusa de sobrescrita, integridade da origem, cópia de segurança, versão 3, retomada e reabertura. Em uma segunda verificação, um banco de teste produzido pela 2.0 manteve os dois registros de partida com suas análises byte a byte, a biblioteca de cinco partidas e os quatro parâmetros antigos do motor. |
| Uso local | As requisições observadas nas duas rotinas de navegador ficaram no servidor local. A preparação usou o pacote de Stockfish incluído. Um pedido de origem externa foi bloqueado pelo servidor. Este teste não equivale a uma máquina física com adaptador de rede desligado. |

### Coleção e desempenho

A seleção distribuída contém 2.048 problemas reais do CSV público do Lichess, com dificuldades de 400 a 2.786. A amostra foi selecionada entre os primeiros 38.500 registros consultados, com mais de 40 tentativas registradas na origem, popularidade de pelo menos 88 e desvio de rating de até 100. Foram priorizadas diversidade de temas e posições introdutórias. Não é uma amostra representativa da distribuição de força do Lichess.

- Em `tests/volume.py`, 25.000 PGNs sintéticos de teste, com 15.738.890 bytes no total, foram indexados em 12,354 s. A consulta por ano, nome e número de lances encontrou os 500 registros esperados.
- Numa importação separada dos primeiros 25.000 problemas reais da base consultada, entraram 25.000 registros em 12,617 s. Na mesma sessão, com cache aquecido, 500 sorteios mistos levaram cerca de 0,007 s e 100 sorteios de garfos intermediários cerca de 0,007 s.
- Não foram carregadas as bases integrais de milhões de registros. Os tempos de importação e busca crescem conforme o armazenamento e os filtros. A tabela de estatísticas agrega o histórico local a cada consulta. Grandes históricos pessoais podem aumentar o tempo de abertura do painel.

## Como reproduzir

No Prompt de Comando do Windows, na pasta extraída, execute as linhas seguintes. As rotinas criam bases temporárias. O teste de volume é opcional.

```bat
runtime\python.exe -B preparar.py
runtime\python.exe -B -m unittest discover -s tests -v
runtime\python.exe -B tests\volume.py
```

Os testes de navegador requerem um ambiente de desenvolvimento separado com Python compatível, chess 2.0.0, Playwright e Chromium. O navegador e o Wine não são dependências da aplicação distribuída. Com um Stockfish acessível, indique o executável de confiança em `STOCKFISH_PATH` quando necessário.

```text
python tests/browser.py
python tests/browser_v3.py
```

As imagens em `docs` mostram sessões de teste. Datas, nomes, contagens e situações dessas telas não são inseridos no perfil entregue. Para uma instalação nova, os bancos de treino e partidas são criados no início e a coleção tática é copiada do índice de distribuição.

## Validações ainda recomendadas

1. Em Windows nativo, verificar abertura pelo Explorer, escolha do navegador, saída de áudio, permissões de pasta e comportamento diante do SmartScreen. Os scripts deste projeto não possuem assinatura digital comercial.
2. Verificar em dispositivos físicos o arraste por toque, a legibilidade com escala de tela alta e a estabilidade dos relógios durante suspensão prolongada ou mudança do relógio do sistema.
3. Calibrar a força dos bots com partidas suficientes por perfil e controle de tempo. A precisão, a indicação de oportunidades e o reconhecimento de temas derivados são heurísticas documentadas no manual.
4. Revisar posições difíceis com busca mais profunda. A validação de legalidade de todas as sequências não assegura unicidade nem otimalidade. Não foram usadas tablebases para uma prova exaustiva de finais.
