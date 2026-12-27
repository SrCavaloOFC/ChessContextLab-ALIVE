# Homologação do instalador FLOW 5.2.1

Concluída em 27/12/2026, antes da reformulação visual. O instalador incorpora as
correções de recuperação das partidas e de falhas tardias da página inicial
descritas em [BUG_AUDIT_REPORT.md](BUG_AUDIT_REPORT.md).

Arquivo: `ChessContextLab-5.2.1-FLOW-Setup-x64.exe`, 466.750.900 bytes.

SHA-256:
`46e4d9d1f1f5540da9f09f1acfa29b10d9b2725b910bc68dc58a083e70444de6`.

Entrega local: `E:/ChessContextLab-FLOW-5.2.1-Stability-Release`.
O diretório contém o instalador, notas, `SHA256SUMS.txt`, o comprovante consolidado
`STABILITY-5.2.1-QUALIFICATION.json` e a pasta `qualification-reports`.

## Resultados

| Verificação | Resultado |
|---|---|
| GitHub Windows, código de runtime `6f1c9e8` | Aprovado: compilação, 70 testes Rust, API, MIND, falhas simuladas e geração do instalador |
| Regressão local da versão 5.2.1 | 19 suítes aprovadas, incluindo 10 cenários de falha |
| Aplicativo Windows/WebView2 | Aprovado, sem erros JavaScript |
| Perda de resposta no aplicativo instalado | Jogada, ajuda Blind, abandono e nova partida recuperados, sem repetir a operação |
| Instalação com usuário comum | 9 verificações aprovadas |
| Windows Sandbox novo, sem rede e sem WebView2 prévio | 9 verificações aprovadas, incluindo instalação da dependência incorporada |
| Atualização 5.2.0 → 5.2.1 no Sandbox sem rede | 11 verificações aprovadas |
| Syzygy externas | 80 posições independentes; WDL/DTZ e acesso real do Stockfish; tabelas externas também testadas nas três instalações |
| Síntese de voz nativa | PCM e marcadores de palavras aprovados; teste Rust de voz executado explicitamente no host |

A execução do GitHub está em
[Windows release — 52122102577](https://github.com/SrCavaloOFC/ChessContextLab-ALIVE/actions/runs/52122102577).
O arquivo gerado localmente tem seu próprio SHA-256 e seus próprios testes de
instalação; não se pressupõe identidade binária com a compilação independente
do GitHub.

A atualização preservou preferências, partida, evidências MIND, anotações,
intenções e backups SQLite. A desinstalação manteve o banco do jogador e a
reinstalação recuperou seu conteúdo. Todos os testes usaram perfis temporários.

O executável extraído do NSIS coincide byte a byte com o executável compilado
qualificado (`c61108fa50c4d491b7ed1ecb0697b50448ea51b169619e8e0d7ad57e70a4ef8c`).
Os hashes dos arquivos JavaScript, CSS e HTML realmente instalados coincidem com
os fontes registrados na regressão. Integrações antigas usam o runner Rust de
desenvolvimento correspondente aos fontes; os testes nativos e de instalação
usam o executável de produção.

## Preservação e limites

CSS, HTML, arte, coleções, identificador do aplicativo e esquema de dados foram
preservados. Os dois arquivos web alterados corrigem comportamento. O título
visual continua em 5.2 FLOW, enquanto a versão de instalação é 5.2.1.
As entregas anteriores permanecem no diretório original, sem substituição.

A falha de empacotamento ao renomear entre unidades foi resolvida colocando o
diretório temporário NSIS e o destino do bundle na mesma unidade. O empacotamento
padrão Tauri concluiu com sucesso; isso não alterou o código do aplicativo.

Authenticode: `NotSigned`. As etapas SignPath foram ignoradas no workflow de PR;
não há certificado público aplicado a este arquivo. Os testes não comprovam
ausência de todos os bugs, reprodução física de áudio nem desempenho em todo
hardware. A mudança visual ainda não foi iniciada.

Os comprovantes públicos estão em `reports/stability-521-regression`,
`reports/alive-stability521-*-qualification.json`, `reports/stability521-native.json`,
`reports/stability521-github.json` e `reports/stability521-installer-qualification.json`.
