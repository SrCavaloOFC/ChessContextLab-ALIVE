# Verificação da 5.0 ALIVE Alpha

## Ambientes e resultados

| Verificação | Resultado observado |
|---|---|
| 4.0 Alpha de referência | 70 de 70 testes em 20,426 s no Linux. Três roteiros Chromium concluídos antes das mudanças |
| Suíte atual em Linux x64 | 83 de 83 em 28,514 s com CPython 3.12.14 e Stockfish 17.1 AVX2 |
| Suíte com binários Windows no Wine x64 | 83 de 83 em 48,984 s com Python portátil 3.13.12, SQLite 3.50.4 e Stockfish 17.1 do pacote |
| Chromium 156 em Linux | Quatro roteiros completos com Playwright, sem requisições a servidores externos nos roteiros monitorados |
| Candidato extraído em pasta com espaço e acento | `cmd.exe /c iniciar.bat` via Wine. Python, xadrez, motor, servidor, acervo, segunda instância e encerramento confirmados |
| Fluxo misto | Chromium Linux conectado ao servidor e motor Windows do candidato em Wine. O percurso de `browser_alive.py` passou, inclusive a exportação nos quatro formatos |
| Windows nativo | Pendente. O ensaio desabilitou a abertura automática do navegador e usou a porta de teste 18765 |

Os tempos são de execuções individuais em um ambiente compartilhado. Não use a diferença entre suítes de tamanhos diferentes para estimar desempenho. As tabelas de teste KQvK vieram do [repositório de python-chess](https://github.com/niklasf/python-chess/tree/master/data/syzygy/regular). Os arquivos `.rtbw` e `.rtbz` são auxiliares do ensaio e não integram a distribuição.

## Funcionalidade e regressão

- As 70 verificações anteriores foram mantidas, com ajustes para esquema, motor de revisão e número de aulas. As 13 novas verificam posições históricas, migração, evidência da calibração, agenda, alternativas aninhadas com início das negras, PGN, desvantagens, memória e expiração de pergunta, jogo sem peças, estudos, séries, uma partida automática, prioridades e fila cheia.
- `browser.py` cobre tabuleiro, cliques, arraste, toque emulado, importação, filtros, histórico e revisão em sete larguras. `browser_v3.py` cobre temas, avatares, 22 efeitos sintetizados com sinais distintos, silêncio e volume zero, relógio, premove, CSV, editor, PGN, roque, captura e promoção. `browser_v4.py` percorre 12 aulas, teclado, foco, tela cheia, Chess960, Espelho, Coach, repertório e fichas.
- `browser_alive.py` começa em perfil vazio, fixa um rival, joga, encerra por abandono, aguarda o motor, cria um ramo, grava um comentário, exporta PGN, retorna e investiga. Depois resolve um exercício, muda o agendamento, navega pela Jornada, abre o Studio e baixa mídia. Usa temporariamente ambos os ambientes de som, verifica o desligamento ao encerrar e a redução de movimento. Exercita Arena, temporada, Universe, aula, estudo salvo, memória, notação, recarga, revelação, Odds e FEN.
- O roteiro verifica navegação concorrente e largura do documento em 1.440, 1.024, 768 e 390 pixels nas sete áreas novas ou alteradas. A inspeção visual revelou nomes partidos na árvore móvel. As descrições secundárias passaram ao painel de detalhes em telas estreitas. Na edição de ramo foi corrigida uma colisão de IDs entre duas janelas e o teste verifica o comentário de fato baixado no PGN.
- A leitura dos arquivos de mídia de uma partida de dois meios-lances confirmou PNG e JPEG de 1.080 × 1.350, GIF de 384 × 480 e WebM VP8 de 768 × 960. Os dois animados continham três quadros decodificáveis. Não houve teste de duração máxima ou medição de fidelidade acústica.
- Os scripts JS passaram por `node --check`. Os módulos de aplicação e os três testes novos passaram por Ruff nas famílias E4, E7, E9, F, B012 e RUF059. Uma análise mais ampla também apontou convenções de estilo e imports em arquivos herdados. O pacote não reivindica conformidade com todos os perfis de lint.

## Medições de interface

`tests/perf_alive.py` usa Chromium automatizado em 1.440 × 900. Em uma partida local, guarda as referências das casas e do peão, repete 100 chamadas de pintura sem mudar a posição e força leitura de layout. Mede uma seleção e uma confirmação de e2–e4. As medidas de lance incluem a API e a espera pela próxima atualização. O intervalo usa 35 callbacks de animação.

| Indicador | 4.0 Alpha | 5.0 ALIVE Alpha |
|---|---:|---:|
| Perfil e motor disponíveis | 342 ms | 383 ms |
| Navegação até início visível | 333 ms | 468 ms |
| Nós de casa preservados | 0 de 64 | 64 de 64 |
| Mesmo SVG de e2 em e4 | Não | Sim |
| Pintura da posição inalterada, mediana | 3,4 ms | 0,1 ms |
| Pintura da posição inalterada, p95 | 5,0 ms | 0,3 ms |
| Seleção de e2, uma observação | 1,0 ms | 1,5 ms |
| Atualização de e4, uma observação | 72,7 ms | 23,5 ms |
| Intervalo médio de quadros | 16,67 ms | 16,67 ms |
| Heap JS informado, uma amostra | 3.020.975 B | 3.213.543 B |

O ganho repetido refere-se à pintura sem mudança da posição. Início e seleção foram mais lentos nas amostras. O heap é uma leitura aproximada e não mede o processo inteiro. O navegador automatizado não certifica latência física, taxa sustentada de 60 ou 144 Hz nem ausência de vazamento em sessões longas.

## Início e volume

Na primeira abertura do candidato em Wine foram medidos 4,735 s até o painel, com preparação do motor e 5.004 partidas e 102.347 problemas disponíveis. Outro diretório limpo registrou 4,480 s. Após o fluxo misto, em 50 consultas por rota, as medianas e p95 foram 2,949 e 4,150 ms para saúde, 4,471 e 6,192 ms para painel e 2,983 e 3,801 ms para busca por 2013. Na primeira execução, o p95 do painel atingiu 41,429 ms. O segundo servidor foi recusado com código 1. A medição não inclui o tempo de abrir um navegador padrão.

Ensaio de `tests/volume4.py` em Linux, com subconjuntos reais dos arquivos incluídos e pasta temporária. A última coluna é a média de 300 sorteios locais após a criação do índice.

| Entrada | Tempo de parede | Inserções | Sorteio |
|---|---:|---:|---:|
| CSV 1.000 | 0,273 s | 1.000 | 0,0093 ms |
| CSV 10.000 | 2,219 s | 10.000 | 0,0088 ms |
| CSV 100.000 | 24,632 s | 99.999 e uma duplicata | 0,0098 ms |
| PGN 1.000 | 1,047 s | 1.000 | 0,2199 ms |
| PGN 5.000 | 4,831 s | 5.000 | 0,2362 ms |

## Migração, cópias e falhas

Uma instalação de teste criada pelo próprio código 4.0 recebeu nome, avatar, velocidade, tentativa resolvida, favorito, uma sessão analisada e um jogo aberto. O assistente copiou para uma pasta limpa e a primeira abertura gravou uma cópia em `backups`. As tabelas de sessões, tentativas, métricas, perfil, configuração, favoritos, conquistas, diário, séries, decisões, aulas, repertório, anotações, exercícios e revisões foram comparadas linha a linha, incluindo as tabelas vazias. Foram preservados o rating de teste 1.227, a versão 4 da origem e o esquema 5 no destino. Também foi ensaiada a recusa de destino em uso. A suíte inclui cópia da 3.0, restauração, interrupção de motor e cancelamento com identificador incorreto.

A fila foi bloqueada em teste controlado, com 24 trabalhos esperando. O próximo pedido foi recusado e uma partida local pôde iniciar. Outro ensaio confirmou a ordem de prioridades e cancelamento. Um jogo entre bots teve pedido de pausa após ao menos um lance. A sequência final preservou o prefixo e o resultado coincidiu com a posição reconstituída. A série humana alternou cores e fechou a classificação sem contar uma partida manual.

## Calibração reproduzível

O arquivo `docs/calibracao-5.json` contém 124 jogos completos. Stockfish 17.1 em Linux, referência Skill Level 5, busca configurada em 80 ms, uma thread, hash de 32 MB, limite de 240 meios-lances depois da abertura e semente 40. São duas aberturas por perfil com troca de cores. Houve 66 vitórias das brancas, 56 das negras e dois empates. Foram reproduzidos 10.928 lances UCI após os prefixos, conferindo legalidade, resultado e pontuação. As posições iniciais repetidas e a variação de tempo do motor limitam a inferência.

`calibrar.py` mede a fração de pontos por par de cores e calcula uma faixa conservadora de Hoeffding. Com apenas dois pares por bot, o raio é aproximadamente 0,96. A estimativa relativa pode faltar nos extremos e não é uma certificação de Elo. A execução serve para verificar o método e revelar a necessidade de maior amostra. Não foi usada para criar histórico, progressão ou rating.

## Repetir os ensaios

Em uma cópia limpa no Windows, rode `instalar.bat` para preparar os pacotes. No terminal da pasta `ChessContextLab`, `runtime\python.exe -B -m unittest discover -s tests -v` executa a suíte de domínio. Para incluir Syzygy, defina `CCL_TABLE_TEST` com o caminho de uma pasta de teste contendo KQvK. Sem ela, o teste de integração correspondente é ignorado.

Em desenvolvimento Linux, coloque a raiz e `packages/chess-2.0.0-py3-none-any.whl` no `PYTHONPATH`. Defina `STOCKFISH_PATH` com um binário Linux compatível. Para os roteiros de interface, use Playwright e Chromium disponíveis no ambiente de desenvolvimento. Execute `python3 tests/browser.py` e os roteiros `browser_v3.py`, `browser_v4.py` e `browser_alive.py` da mesma pasta. `CAPTURES` pode indicar uma pasta de saída. Para volume, use `python3 tests/volume4.py`. Para o piloto, execute `python3 calibrar.py --pairs 2 --ms 80 --plies 240 --out piloto-local.json`. O hardware e a ordenação temporizada das buscas podem produzir jogos diferentes.

