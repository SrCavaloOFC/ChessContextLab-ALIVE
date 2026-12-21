# Homologação MIND 5.1.1 em andamento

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

Instalação padrão, Sandbox, upgrade 5.1.0→5.1.1 e integridade dos pacotes finais ainda precisam de novos recibos correspondentes ao hash atual. Os arquivos 5.1.0 preservados em E:/ChessContextLab-MIND-5.1-Release não são sobrescritos. SignPath recusou a candidatura; não há assinatura pública de produção.
