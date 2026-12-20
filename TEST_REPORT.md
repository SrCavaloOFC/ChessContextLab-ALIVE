# Testes MIND 5.1

Os resultados estruturados ficam em `reports/`. Perfis temporários são independentes do perfil pessoal. O código Python só é usado como oráculo de teste, não faz parte da execução do aplicativo.

- Rust: 37 testes aprovados — 23 existentes e 14 novos, incluindo semântica, mates/perspectiva, trocas legais, não inventar Brilhante, personalidades, validação da seleção local e HTTP limitado.
- `test-mind.mjs`: integração real de Stockfish/SQLite, migração, dois jogadores, WDL, refinamento, Creator, notas, tentativas, dicas, agenda, PGN, metadados, Estudos, Blind, mates alternativos, modelo simulado, cache com histórico, Chess960, bloqueio em partida ativa, cancelamento e reabertura. UI Chrome com 64 casas, setas, tentativa, Debate, teclado, Creator e plano; nenhuma requisição externa no fluxo padrão.
- `mind-oracle.py`: validação independente com python-chess dos FENs, SAN, movimentos legais, inventário, capturas, PVs e mate anunciado. No cenário de mate: quatro posições e quatorze variantes legais.
- `test-alive-api.mjs`: sete grupos legados aprovados, incluindo modalidades, 32 bots, 16 finais, relógios, repetição, Arena, problemas, rating, biblioteca, PGN/CSV, repertório, backup e restauração. Detectou e motivou correção de precisão de roundtrip do prazo em JSON.
- `test-alive-native.mjs`: janela Tauri/WebView2 real aprovou partida, resposta do motor, revisão MIND dos dois lances, fatos, arte e Meu aprendizado. Detectou Microsoft Daniel e Maria locais em pt-BR.
- `benchmark-mind.mjs`: jogos sintéticos legais de 4, 40 e 220 meios-lances, com reanálise forçada, análise dos dois estágios e medições registradas em PERFORMANCE_REPORT.md.
- `test-alive-syzygy.mjs`: 80 posições independentes de 3–7 peças e seis grupos aprovados, incluindo corrupção/recuperação, pastas ausentes, extensões maiúsculas e caminhos Unicode. A suíte foi corrigida para copiar o conteúdo de junções para arquivos independentes antes de injetar falhas. Os 32 arquivos de referência são verificados por SHA-256 antes e depois do teste; não são alterados pelo teste de corrupção.

A regressão visual legada, a suíte Syzygy e a homologação final de instalação/upgrade são registradas nos relatórios específicos e no resumo final gerado junto aos pacotes. Não se deve inferir homologação de um novo hash de instalador a partir de um relatório da versão anterior.

Na validação do instalador 5.1, o usuário padrão passou oito verificações, incluindo o clique real em Revisão com treinador, abertura de Meu aprendizado, Syzygy Unicode, desinstalação e reinstalação com os dados preservados. Uma execução concorrente da suíte MIND atingiu o limite de 30 segundos na carga inicial do Chrome durante a preparação do Sandbox. A repetição posterior, com perfil novo e porta efêmera, concluiu os 19 grupos; a causa do timeout isolado não foi determinada. O teste não foi removido nem convertido em sucesso.

Limitações de validação: não houve escuta humana completa do TTS, auditoria integral de acessibilidade, execução de modelo generativo real ou medição de FPS/GPU. A conectividade externa do fluxo padrão foi bloqueada/monitorada no navegador; não se desativou fisicamente a rede do computador.
