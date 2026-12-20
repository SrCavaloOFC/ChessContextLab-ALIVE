# Desempenho observado — 20/12/2026

Um ensaio por tamanho, perfil Econômico, reanálise forçada. Jogos sintéticos legais com semente 100, gerados por `mind-benchmark-fixtures.py`. Não representam força ou estilo de jogadores humanos. O primeiro ensaio teve concorrência de um teste WebView2 no mesmo host.

| Meios-lances | Primeira evidência | Total de dois estágios | Maior resposta de consulta | Pico RSS do backend |
|---:|---:|---:|---:|---:|
| 4 | 1,474 s | 2,653 s | 391 ms | 86,7 MiB |
| 40 | 0,456 s | 11,162 s | 407 ms | 88,4 MiB |
| 220 | 0,374 s | 90,896 s | 869 ms | 145,4 MiB |

O total inclui a coleta final de métricas do processo. A CPU acumulada do backend nesses ensaios foi 0,125/1,000/20,766 s. Esses números excluem CPU e memória dos subprocessos Stockfish e do WebView2; não representam o consumo total do aplicativo desktop. O Hash do perfil Econômico é 32 MiB e a busca usa uma thread.

Na integração UI, cinquenta navegações sequenciais tiveram média observada de aproximadamente 1,07 ms na primeira medição. Essa medida é tempo de atualização JavaScript, não latência visual completa nem FPS. Consulte o JSON da execução mais recente para valores exatos atualizados.

Host observado: Ryzen 7 9800X3D, oito processadores lógicos disponíveis, aproximadamente 32 GB de RAM, Radeon RX 580 2048SP; WMI informou cerca de 4 GiB de memória do adaptador, informação insuficiente para inferir limites de todos os modelos locais. O motor é Stockfish 17.1, CPU. Não foram medidos consumo de GPU, VRAM efetiva, qualidade/tempo de TTS ou inferência de modelo real.

O envio integral da revisão em cada consulta ainda tem custo crescente em partidas longas. Cache, análise progressiva e tabuleiro incremental permitem começar antes da conclusão, mas não garantem os mesmos tempos em outro hardware ou numa sessão com vários processos concorrentes. Próxima otimização: respostas incrementais por revisão e orçamento global de processos.
