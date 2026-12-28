# FLOW 5.2 — cobertura dos 37 cenários solicitados

Os recibos abaixo devem estar aprovados e vinculados ao executável/instalador da
distribuição em `FLOW-QUALIFICATION.json`. A existência desta tabela não substitui
os resultados. As suítes MIND e ALIVE completas estão em `reports/flow-regression`.

| Nº | Cenário | Evidência |
|---:|---|---|
| 1 | Iniciar partida | Regressão API/UI ALIVE; nativo instalado |
| 2 | Mover por clique | flow-motion / settings-audio; UI ALIVE |
| 3 | Arrastar | flow-motion, mouse real e HTTP atrasado |
| 4 | Lance ilegal | flow-motion, retorno e histórico intacto |
| 5 | Captura | flow-motion / prévia; nativo UI |
| 6 | Roque curto | flow-motion / races, inclusive Chess960 |
| 7 | Roque longo | flow-motion / races, inclusive Chess960 |
| 8 | En passant | flow-motion; testes Rust |
| 9 | Promoção | flow-motion; testes Rust |
| 10 | Xeque | flow-motion e categorias MIND |
| 11 | Xeque-mate | flow-motion, oráculos MIND e nativo Studio |
| 12 | Empate | API ALIVE, repetição e resultados legais Rust |
| 13 | Desistência | UI ALIVE, Arena e persistência |
| 14 | Bot rápido | flow-bots e resposta de dois meios-lances |
| 15 | Bot lento | flow-bots, espera explícita de 650 ms e servidor responsivo |
| 16 | Mudar velocidade | settings-audio, perfis e prévia pelo motor real |
| 17 | Desativar animação | flow-motion, movimento reduzido e 280 plies instantâneos |
| 18 | Alterar tema | settings-audio e reabertura |
| 19 | Alterar peças | settings-audio e reabertura |
| 20 | Alterar volume | settings-audio, canais, PCM e silêncio |
| 21 | Alterar pacote | settings-audio, sete opções com prévia |
| 22 | Revisão rápida | flow-motion, MIND central e stress de apresentação |
| 23 | Variantes | Estudos ALIVE, demonstração MIND e narração |
| 24 | Redimensionar | flow-races, roque durante resize, 390 px a 4K |
| 25 | Girar | flow-motion/races, identidade das casas preservada |
| 26 | Nova partida durante cálculo | flow-races, cancelamento e substituição imediata de partida |
| 27 | Nova partida durante animação | flow-races, geração antiga cancelada |
| 28 | Sair da revisão durante análise | flow-races, sem reabrir UI antiga; análise de fundo cancelável |
| 29 | Histórico | Regressões MIND/ALIVE, nativo, upgrade e reinstalação |
| 30 | Configurações | settings-audio, nativo UI, upgrade e reinstalação |
| 31 | Progressão | Aprendizado/Journey, novo perfil, retorno e memória opcional |
| 32 | Importar PGN | Regressões API/MIND, incluindo Chess960 |
| 33 | Exportar PGN | Regressões API/UI/MIND e oráculos legais |
| 34 | Offline | Sandbox sem rede, runtime incluído; testes UI sem requisições externas |
| 35 | Instalar Windows | Usuário padrão e Windows Sandbox limpo |
| 36 | Atualizar | Sandbox real de MIND 5.1.1 para FLOW 5.2, sem rede |
| 37 | Encerrar Stockfish | Rust real/cancelamento, Alt+F4 nativo e ausência de filhos restantes |

Também são verificados som na chegada, dois lances por resposta, ordem,
cancelamento, premoves, respostas fora de ordem, identidade de SVGs, capturas sem
duplicação, quatro roques especiais Chess960 e persistência de assistência MIND.
O vídeo nativo exportado é decodificado por um processo separado.

Limites: sem auditoria física de audição, sem garantia universal de FPS, sem
medição de GPU/VRAM e sem equivalência oficial de Elo. O benchmark de RAF mede
cadência de callbacks de seu ambiente. Testes não cobrem toda combinação possível
de hardware ou leitor de tela. A assinatura pública permanece indisponível.
