# Desempenho observado — MIND 5.1.1

Ensaio de 21/12/2026 com o executável release de SHA-256 f3bbd717daaffcbb6b866326c9c0bfe6bec38f5ac01153afbb59d2ad9b8ce0da, regras mind-evidence-7. Um ensaio por tamanho, perfil Econômico, reanálise forçada, jogos sintéticos legais e semente 100. Perfil temporário em C:, sem Sandbox ativo; compactação NSIS concorrente.

| Meios-lances | Primeira evidência | Total de dois estágios | Maior resposta de consulta | Pico working set do backend |
|---:|---:|---:|---:|---:|
| 4 | 0,493 s | 1,483 s | 137 ms | 86,5 MiB |
| 40 | 0,324 s | 8,916 s | 855 ms | 90,3 MiB |
| 220 | 0,330 s | 41,311 s | 1009 ms | 169,7 MiB |

CPU acumulada somente no backend: 0,094 / 1,203 / 23,781 s. Não inclui CPU/memória de Stockfish ou WebView2. O teste não mede FPS, GPU/VRAM ou audição física. Working set não é limite garantido de RSS. Total inclui a coleta final das métricas de processo.

Um ensaio anterior, com perfil no E: e instalação Sandbox concorrente, excedeu 180 s na partida de 220 meios-lances, ainda na etapa rápida (210/220). O espaço do C: caiu a 0,46 GiB durante a instalação da VM, que foi interrompida para preservar o host. O cache de compilação release foi movido para E: e uma junção manteve os caminhos; nenhum dado pessoal foi alterado. O ensaio aprovado alterou volume do perfil e carga concorrente: não isola a contribuição de cada fator. O timeout permanece documentado em reports/mind-performance-timeout.json.

A revisão permanece progressiva e cancelável; transmitir snapshots completos ainda custa mais em partidas longas. Não se garante o mesmo tempo em discos, hardware ou cargas diferentes. A política de recursos cobre threads de cálculo, motores e hash por processo do aplicativo, sem limitar o sistema inteiro.

Na regressão de inicialização, 30 aberturas em três processos passaram. Tempos de navegação JavaScript nos relatórios não são FPS ou latência visual completa. O Studio solicita 24 fps e registra callbacks/maior intervalo; isso não garante a taxa real de todos os quadros do arquivo.
