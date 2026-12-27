# AUREA 6.0 — testes e escopo

Homologação local de 27/12/2026, depois das correções visuais:

| Verificação | Resultado |
|---|---|
| Regressão ALIVE/MIND/FLOW/AUREA | 26 suítes passaram |
| Rust | 70 testes passaram; teste de voz nativa executado também explicitamente |
| Tauri/WebView2 do executável de produção | Passou, sem erros JavaScript |
| Instalação em usuário padrão novo | 9 verificações passaram |
| Windows Sandbox limpo, rede desativada e WebView2 inicialmente ausente | 9 verificações passaram |
| Atualização real 5.2.1 → 6.0 em Sandbox sem rede | 11 verificações passaram |
| Capturas/medidas de navegador | 11 áreas, 6 medidas de tabuleiro, 12 contrastes e 3 escalas DPI simuladas |

Instalador verificado: SHA-256
`86586d2d76bc28db73cdfef2b60761b266970bbfedcac9244dee376349550f67`.
Executável instalado e portátil: SHA-256
`c6256c3cad29cd0ee80cf7ee96a3b881babb13cb8ceea71077513acf4c48262f`.
O gate e os recibos completos acompanham a entrega. `AUREA-PACKAGES.json` só é
emitido depois da extração dos ZIPs, conferência de todos os arquivos e teste
nativo da cópia portátil extraída. Os campos `public*Sha256` identificam cópias
de logs que substituem o caminho absoluto da estação de homologação.

Os recibos AUREA ficam em `reports/aurea-*` e no diretório de distribuição.
`test-aurea.mjs` verifica denominadores independentes, prévia diária sem gravação,
preferências inválidas, quatro temas persistentes, tabuleiros, bots/favoritos,
jogadas locais sem duplicação, foco, metas, calendário, pesquisa por teclado,
avatar e níveis MIND. Os testes usam perfis temporários e não o perfil real.

O teste nativo exige o dashboard com dez entradas, miniatura diária de 64 casas,
métricas reais, persistência de temas, as quatro recuperações de ações e os testes
FLOW/MIND já existentes. A instalação registra hashes de todos os arquivos
estáticos instalados. Instalação, atualização e portátil possuem recibos próprios.

As distribuições só são qualificadas pelos seus SHA-256. Os resultados históricos
abaixo não certificam a AUREA. Capturas e medidas de navegador são identificadas
separadamente dos testes Windows/WebView2 e dos testes do instalador.

# FLOW 5.2 — testes e escopo

Testes finais: test-flow-motion (15 grupos), test-flow-settings-audio (8), test-flow-bots (7), test-flow-races (15) e benchmark-flow-presentation (400 meios-lances por frontend). Evidências em reports/flow-*.json. As 18 suítes da regressão ALIVE/MIND passaram novamente, incluindo Syzygy externas e Ollama real. Os 70 testes Rust e o teste explícito de voz passaram. Release Tauri/WebView2, usuário padrão, Sandbox limpo e upgrade real 5.1.1→5.2 passaram; ambos os Sandbox sem rede. O mate terminal produz um único efeito na chegada, sem sobreposição de resultado. Studio nativo exportou WebM com áudio/vídeo decodificados independentemente. Os testes de distribuição e instalação são identificados por SHA-256 no recibo FLOW-QUALIFICATION; recibos históricos não homologam outro binário. A síntese PCM não equivale à audição física.

# Testes MIND 5.1.1

A versão atual usa mind-evidence-7. Relatórios 5.1.0 permanecem históricos e não homologam um novo instalador. Perfis são isolados em dist/.test-profiles; Python é somente oráculo de desenvolvimento.

| Verificação atual | Resultado observado |
|---|---|
| Rust workspace | 69 testes passaram no checkpoint dfa510a; voz real exige teste explícito |
| MIND central | 19 grupos e oráculo independente de 4 posições/14 PVs passaram |
| API / UI ALIVE | 7 / 8 grupos passaram novamente |
| Aprendizado | 9 grupos backend e 5 Chrome passaram |
| Sessões assistidas | 9 grupos e 16 meios-lances legais conferidos independentemente |
| Journey | 6 grupos passaram |
| Relatório contextual | 5 grupos passaram |
| Finais / categorias especiais | 6 / 6 grupos e oráculos independentes passaram |
| Dicas / organização | 7 grupos + oráculo de 3 meios-lances / 4 grupos passaram |
| Narração | 7 grupos passaram: PCM nativo, UTF-16, velocidades, cache, guardas, pausa/retomar e cancelamento |
| Studio Chrome | 4 grupos passaram; WebM baixado com áudio/vídeo decodificados e cancelamento |
| Desktop Tauri/WebView2 | Partida, 64 casas, revisão, aprendizado, dica persistida, layout/reset e PCM decodificado não silencioso passaram; sem erros JS |
| UIA e janela visível | Nomes/roles de casas e controles; voz Maria iniciou/pausou/retomou; seta navegou; dica persistiu |
| Syzygy externas | 80 posições de 3–7 peças, 6 grupos, Unicode, arquivos inválidos/recuperação; referência intacta |
| Retratos / inicialização | 108 combinações e 30 aberturas Chrome em 3 processos passaram |
| Raízes MultiPV | 16 comparações MIND e 400 buscas curtas simultâneas passaram; regressões de duplicidade/incompletude |
| Modelo local real | Ollama 0.40.25/Qwen2.5:0.5b-instruct, 6 grupos; execução isolada CPU, sem distribuição obrigatória do modelo |
| Orçamento de cálculo | 4 Stockfish, quinta instância recusada, fila cancelável, evidência legal e liberação verificados |

A falha intermitente original de cobertura não foi capturada em log bruto. O coletor foi endurecido por uma insuficiência verificável e dois testes determinísticos: conjunto completo, raízes distintas, mesmo depth e PV legal; sem prova suficiente, comparação inconclusiva. Não foi atribuída causa definitiva à ocorrência anterior.

A auditoria visual encontrou nomes null/undefined em PGNs sem jogadores, transcrição antiga após navegação e botões de ajuda unidos. As correções passaram nos testes afetados. Relatórios de cada suíte e DEVELOPMENT_STATUS.md registram o andamento.

Audição física não foi validada. A ferramenta de gravação recusou a sessão por falta de suporte de entrada de áudio no modelo. PCM não silencioso, decodificação e controles observados não substituem escuta. Volume/mute do Windows foram preservados. Não há afirmação de FPS/GPU ou auditoria universal de tecnologias assistivas.

O instalador SHA-256 3803b5316426549dbc4cd98c88a3bc65ff1de3f5fd79c8181f209947f0618fd7 passou 9 verificações em usuário padrão, 9 em Sandbox inicialmente sem WebView2 e 12 no upgrade real 5.1.0→5.1.1. O upgrade preservou preferências, lances, evidências, anotação/intenção e criou backup adicional. CRC/manifestações internas dos ZIPs possuem recibo separado. Os arquivos 5.1.0 preservados em E:/ChessContextLab-MIND-5.1-Release não são sobrescritos. SignPath recusou a candidatura; não há assinatura pública de produção.

O primeiro ensaio Sandbox foi interrompido por espaço insuficiente no C:. Um segundo identificou token David registrado porém não inicializável (falha equivalente na API SAPI padrão). O catálogo passou a verificar inicialização do motor sem falar; Zira gerou PCM e os novos ensaios de instalação/upgrade passaram sem pular a checagem de voz. Os diagnósticos/falhas anteriores são preservados como contexto, não como aprovações.
