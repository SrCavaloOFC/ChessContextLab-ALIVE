# IA local opcional

MIND funciona sem internet, GPU, Ollama ou modelo. O caminho padrão combina Stockfish, semântica, regras, personalidade e explicações estruturadas. O aplicativo não chama provedores de nuvem.

Para usar um modelo já instalado, abra Conversar sobre a posição, ative explicitamente a integração e informe o nome. A conexão é exclusivamente `127.0.0.1:11434/api/chat`. O aplicativo não baixa modelos, instala provedores, aceita endereços remotos ou executa comandos fornecidos pelo modelo. A preferência é local.

O contexto contém FEN antes/depois, lance, classificação, avaliações, até três variantes, movimentos legais, capturas legais, ameaças verificadas, material, peças, personalidade e nível didático. Um PGN de até dezesseis meios-lances termina exatamente na posição selecionada: lances futuros da partida não entram no contexto e uma janela parcial é identificada. Fatos são limitados em quantidade/tamanho e mantêm referências aos originais.

A saída segue um JSON Schema com o FEN atual como único valor permitido e índices entre as evidências fornecidas. O aplicativo também valida a resposta recebida: campos extras, FEN incorreto, índices inexistentes ou não fornecidos são rejeitados. A resposta factual é reconstruída dos textos verificados, com a introdução da personalidade escolhida na interface. Não há paráfrase factual irrestrita, movimentos inventados ou avaliações vindas do modelo. Perguntas que precisam comparar outro lance usam Why Not?, que consulta Stockfish.

Há uma chamada local por vez. Ela compartilha o orçamento de CPU com os motores, solicita até duas threads, contexto4096, geração180tokens, temperatura0 e `keep_alive=0`. A fila serial de revisões espera o modelo. Timeout, erro ou indisponibilidade mantêm a explicação por regras. Um novo jogo ativo bloqueia a resposta de uma consulta iniciada anteriormente. O orçamento cobre os recursos solicitados pelo aplicativo: não é uma cota de RSS/VRAM nem controle de outros clientes do provedor.

## Validação com modelo real

Ollama portátil0.40.25 e Qwen2.5:0.5b-instruct Q4_K_M, digest `a8b0c51577010a279d933d14c2a8ab4b268079d44c5c8830c0a93900f1827c67`, foram executados isoladamente em CPU. Não são distribuídos como dependências obrigatórias. O ZIP oficial do runtime teve SHA256 `200af8fb0c11526e1f35fff6302edd18908e571da77d30a228eeed49a73b0ec1` e assinatura válida de Ollama Inc.

Seis grupos passaram: ameaça real, desenvolvimento em outro FEN/personagem, instrução adversa, modelo inexistente, concorrência/novo jogo durante a consulta e fallback com provedor desligado. Um proxy local transparente registrou as chamadas sem fabricar respostas. Três respostas completas levaram4,7–5,3s com duas threads,1192–1483tokens de entrada e82–93tokens de saída. O provedor informou aproximadamente463,5MiB de modelo carregado e0bytes em VRAM; isso não é uma medição de RSS total pelo sistema operacional. O modelo foi descarregado e os processos próprios encerrados ao terminar.

Reprodução: `scripts/qualify-mind-local-ai.mjs`, com `CCL_OLLAMA_RUNTIME` e `CCL_OLLAMA_TEST_ROOT` apontando para uma cópia portátil e dados de teste isolados. O teste usa portas11435(runtime)/11434(proxy); não execute junto do teste HTTP simulado de `test-mind.mjs`, que usa11434. Recibo: `reports/mind-local-ai-real.json`. Testes unitários também cobrem contexto limitado, referências, FEN antigo e HTTP chunked inválido.

Fontes: [runtime oficial](https://github.com/ollama/ollama/releases/tag/v0.40.25), [modelo e licença Apache2.0](https://ollama.com/library/qwen2.5:0.5b-instruct), [JSON Schema no Ollama](https://docs.ollama.com/capabilities/structured-outputs), [contexto e descarregamento](https://docs.ollama.com/faq).
