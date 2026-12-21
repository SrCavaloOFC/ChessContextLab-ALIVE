# Matriz de funcionalidades — MIND 5.1.1 em desenvolvimento

Checkpoint de conclusão do MIND, antes do FLOW. A homologação dos arquivos 5.1.0 não homologa estas alterações. Nenhum instalador 5.1.1 ou FLOW 5.2 foi gerado.

| Recurso | Estado atual | Evidência / limite |
|---|---|---|
| Rust + Tauri v2, recursos e dados ALIVE | Preservados; regressão final pendente | Identificador e migração aditiva mantidos; WebView2/instaladores desta revisão ainda precisam de homologação |
| Backup e reparo da extensão SQLite MIND | Implementados; regressão final pendente | Testes existentes de esquema legado, extensão incompleta, reabertura e restauração |
| Revisão dedicada, SAN, gráfico, filtros e teclado | Implementados; Chrome testado | 64 casas, filtros rápidos/personalizados,390 px; auditoria assistiva final pendente |
| Ambos os jogadores, PGN e Chess960 | Implementados; regressão final pendente | Oráculos SAN/FEN/PV; referência de abertura padrão não é aplicada a Chess960 |
| Análise rápida/refinada e cache histórico | Implementados; integração testada | Limites efetivos registrados; estabilidade só com passagem comparável realmente mais profunda |
| Categorias contextuais | Implementadas com critérios delimitados | Brilhante exige árvore legal de sacrifício e mate em três meios-lances; defesa extraordinária distingue mate imediato; não são detectores universais de dificuldade |
| Aberturas locais | Implementadas e testadas | 3.865 posições CC0, posição/transposição; referência teórica não muda qualidade |
| Semântica e Move Consequences | Ampliadas; casos estratégicos testados | Critérios explícitos, redução de defensoras, 18 casos novos com oráculo independente; sem promessa de detector universal |
| Relatório contextual por partida | Implementado; API/Chrome testados | Fases/cor/denominadores, abertura, final exato, defesa, oportunidades, conversão, fontes e JSON; cinco grupos passaram |
| Threat Vision | Implementado; integração testada | Capturas legais, mate, setas e camadas; geometria não equivale a peça perdida |
| Doze métodos didáticos e escolha automática | Implementados e testados | Prioridades, seções, perguntas verificáveis, detalhe e adaptação aos fatos; não alteram avaliação |
| Retratos e nove expressões | Implementados; Chrome testado | Original preservado,108 combinações conferidas; COACH_ART_PROVENANCE.md |
| Coach Creator | Implementado; Chrome testado | Foco, base, rigor didático, frequência, variantes, demonstrações, detalhe, comunicação, descrição, voz, edição e exclusão |
| Second Chance / Why Not e dicas visuais | Implementados; API/Chrome testados | Seis níveis, região/peça/miniaturas legais, assistência persistida mesmo sem tentativa e revelação anterior respeitada; comparação/integridade em regressão final |
| Thinking Mirror / Socrático / Challenge | Implementados; integração testada | Intenção voluntária e gabaritos objetivos; texto livre não recebe julgamento inventado |
| Memória e repetição espaçada | Implementadas; integração testada | Fontes/denominadores/recorrência; assistência/importação/local excluídos da performance própria |
| Evolução e pontos cegos | Implementados com limites estatísticos | Comparações descritivas entre coortes compatíveis e mínimos de amostra; sem causalidade/domínio presumido |
| Planos de minutos, 7/30 dias/customizados | Implementados; integração testada | Atividades reais, resultados, reflexão, Academia e fontes pessoais quando existentes |
| Journey / diário / Academia / desafio diário | Implementados; integração testada | Dez nós anteriores preservados, contagens separadas e atribuição diária persistida com vínculos reais |
| Estudos / Blind / Multiverse | Implementados; regressão final pendente | Posição real e variantes; limitação Chess960 do ramo legado mantida |
| Coach Voice nativo | Implementado; síntese e Chrome testados | Rust/SAPI,PCM e tempos nativos UTF-16, pausa/retomar/cancelar/prévia; WebView2/controles passaram; audição física não validada |
| Reprodução guiada e variantes narradas | Implementadas; Chrome testado | Espera áudio real, pausa não avança; posições legais/destaque do lance; palavra pelo relógio de áudio |
| Studio narrado | Implementado; teste Chrome inicial passou | WebM VP8/Opus com áudio/vídeo decodificados e quadro inspecionado, legendas/posição, cancelamento e formatos antigos; WebView2 exportou/baixou WebM; áudio/vídeo decodificados e quadro inspecionado |
| Ollama opcional | Implementado; modelo real testado | Seis grupos Ollama 0.40.25/Qwen 2.5:0.5b-instruct em CPU; schema FEN/IDs e fallback; composição factual validada, sem conversa livre irrestrita |
| Sessões educacionais e checklist | Implementados; integração testada | Assistência desde criação, seis níveis, perguntas/revisões,undo/restart registrados; sem rating competitivo |
| Recursos globais de cálculo | Implementados; estresse real testado | CPU/fila cancelável/prioridade, processos/hash; quatro Stockfish, quinta instância recusada e liberação; não é cota de RSS/GPU |
| HTTP sob conexões simultâneas | Correção reproduzida/testada | Regressão determinística tiny_http e 30 aberturas Chrome; patch e licenças vendorizados |
| Personalização da revisão | Implementada; Chrome testado | Densidade/largura/posição dos painéis, default preservado, 64 células conservadas, persistência e restauração em quatro grupos |
| Acessibilidade | Em homologação | Teclado/foco/redução de movimento/transcrição/descrições/responsividade; auditoria nativa ainda pendente |
| Syzygy externas | Implementadas; regressão final pendente | Casos adicionais com oráculo passaram; 80 posições legadas e seis grupos passaram novamente nesta revisão |
| Privacidade / offline | Padrão local preservado | Sem rede externa no caminho padrão; Ollama explícito; voz/Studio sem microfone/captura do áudio do sistema |
| Distribuições Windows e fonte | Pendentes para 5.1.1 | Exigir regressões atuais, Tauri/WebView2, instalação padrão/Sandbox e upgrade 5.1.0→5.1.1 |
| Assinatura pública Windows | Indisponível | SignPath não aprovou; nenhum certificado de produção emitido |
| FLOW 5.2 | Não iniciado | Documento/auditoria recebidos; implementação após concluir/homologar MIND |

Os JSON em reports/ registram testes específicos; não comprovam todas as configurações nem auditoria física de áudio/FPS. DEVELOPMENT_STATUS.md acompanha o checkpoint; TEST_REPORT.md será consolidado na homologação final.
