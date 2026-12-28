# Chess Context Lab 5.2 — FLOW

Rust / Tauri v2, identidade técnica `lab.chesscontext.alive`, recursos locais e
SQLite existentes. A auditoria inicial está em `docs/FLOW_AUDIT.md`. A arquitetura
MIND e seus limites continuam documentados em `COACH_ARCHITECTURE.md`.

`flow-motion.js` centraliza as superfícies da partida, estudo, problemas, MIND e
prévia. Cada superfície mantém casas e SVGs estáveis, posição lógica solicitada,
quadro em apresentação, fila, geração e animações próprias. A fila aguarda
`Animation.finished` com `Promise.allSettled`; não usa um atraso estimado para
liberar o próximo lance. Roques, incluindo Chess960, movem rei e torre; capturas
usam a peça original até a chegada; promoção troca o desenho ao chegar. Saltos,
rotação, resize, troca de página e cancelamento invalidam eventos antigos.

A partida pode receber vários meios-lances antes da apresentação. A fila extrai
todos os registros legais, incluindo os `frames` dos problemas de tática. A
seleção e os premoves continuam passando pela validação autoritativa do Rust.
O drag preserva a posição física enquanto aguarda HTTP. Identidade, material,
relógios e lista de lances são atualizados sem recriar seus controles estáveis.

`flow.rs` valida o ritmo dos bots. `complete_opponent` calcula fora do mutex,
publica `computing` ou `waiting`, espera fora do mutex e só grava uma resposta se
partida, revisão e token de cancelamento ainda correspondem. A jogada pronta não
é publicada durante a espera. Finalizar/reiniciar cancela a busca e descarta a
resposta antiga. O processo Stockfish pode ser reutilizado; a fila global de CPU,
hash e processos do MIND permanece em vigor. O antigo atraso fixo de 120 ms foi
removido. Os estilos MultiPV já existentes e seus limites de perda foram mantidos.

Partidas com relógio usam **relógio contínuo do backend e apresentação instantânea**.
Não recebem espera estética adicional nem compensações ocultas. Ritmo natural,
humanoide e personalizado aplicam-se às partidas sem relógio. A política aparece
na partida e nas configurações. A revisão de uma partida encerrada pode usar
animações normalmente.

`flow-audio.js` implementa Context Resonance 2.0 com PCM original sintetizado
localmente, buffers reutilizados, canais de volume e limite de vozes. O pacote
Original preserva o sintetizador anterior. Um evento de chegada identifica cada
lance; renderizações repetidas não criam outro som. Eventos antigos são
cancelados. Captura com xeque usa um evento combinado; mate tem prioridade.
Narração MIND continua em seu ciclo próprio de PCM e marcadores nativos, e agora
aguarda também o movimento antes da próxima fala automática.

`flow-ui.js` acrescenta configurações rápidas, prévia guiada com o mesmo motor,
preferências serializadas e diálogos baseados somente em fatos públicos da partida.
Memória de confrontos vem do histórico local real. Esquecer reconhecimentos muda
seu marco temporal, preservando histórico, estatísticas e progressão.

Não há nova dependência nem serviço remoto obrigatório. Não foi alterado o esquema
SQLite legado ou MIND. Cálculos MIND intencionais podem continuar em segundo plano;
voz, reprodução e apresentação são interrompidas ao sair. A análise livre é
cancelada ao deixar sua página. O encerramento do servidor sinaliza trabalhos
ativos e os processos são encerrados pelo ciclo existente de propriedade Rust.
