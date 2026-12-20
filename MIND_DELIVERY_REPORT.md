# Chess Context Lab — MIND Desktop Edition 5.1.0

Entrega funcional por etapas, em Rust e Tauri v2, sobre a edição ALIVE 5.0. A especificação de 86 seções não está integralmente concluída. A [matriz de funcionalidades](FEATURE_MATRIX.md) identifica recursos testados, parciais e não implementados; os [limites conhecidos](KNOWN_ISSUES.md) não devem ser interpretados como recursos disponíveis.

## Arquivos da distribuição

| Arquivo | Uso |
|---|---|
| ChessContextLab-MIND-5.1.0-Windows-x64-setup.exe | Instalador completo, com WebView2 oficial incluído; instalação por usuário e atualização da edição 5.0 |
| ChessContextLab-MIND-5.1.0-Windows-x64.zip | Executável, resources, Stockfish, coleções, treinadores, licenças e documentação; extrair a pasta inteira; exige WebView2 no Windows |
| ChessContextLab-MIND-5.1.0-source.zip | Fontes Rust/JavaScript, recursos, migração SQLite, scripts, dependências fixadas e relatórios selecionados |
| MIND-SHA256SUMS.json / SHA256SUMS.txt | Tamanho e SHA-256 dos três arquivos finais |

O instalador completo tem 449.697.795 bytes, SHA-256 `9ffc4f23ab89f0b0da215137de2bce4669a2d54aeb0a45cf4b32c793be848bee`. O executável continua com o nome técnico `chess-context-lab-alive.exe`; a janela identifica MIND Desktop Edition. O instalador MIND não possui assinatura pública de produção: a candidatura SignPath não foi aprovada. A assinatura Microsoft do runtime incluído não assina nosso aplicativo.

Os bancos distribuídos são as coleções originais de partidas/problemas. O banco pessoal é criado ou migrado localmente; nenhum perfil pessoal, credencial, configuração de conta, chave privada ou runtime Python integra os pacotes. A edição portátil e a instalada compartilham o identificador de perfil ALIVE.

## Recursos entregues e preservação

Revisão progressiva dos dois jogadores, classificação documentada, fatos verificáveis, Threat Vision, Move Consequences, Second Chance, Why Not, Debate, Thinking Mirror, notas, histórico, exercícios pessoais, repetição espaçada, planos de minutos e integrações com Estudos, Blind e Multiverse. Doze treinadores originais compartilham os fatos e usam prioridades e perguntas distintas; há Creator, favoritos, arte local, voz opcional e reprodução guiada. Ollama opcional seleciona somente evidências já verificadas, com fallback; foi validado por mock, sem execução de modelo real.

Os 27 recursos originais além de `static/index.html` mantêm os hashes do manifesto original; esse HTML recebe a integração MIND. Coleções, peças, fontes e scripts das áreas ALIVE foram preservados. As regressões cobrem regras/modalidades, 32 bots, 16 finais, relógios, Arena, problemas, biblioteca, Studio, backup e restauração. Preservação de arquivos e testes representativos não comprovam manualmente cada combinação possível.

## Migração e correções

- Backup `pre-mind` antes da extensão SQLite; tabelas MIND adicionais e esquema ALIVE `user_version=5` preservado. Perfis de uma implementação MIND anterior recebem as tabelas adicionais com backup.
- Identificador `lab.chesscontext.alive`, nome técnico do produto e executável preservados para atualização do mesmo aplicativo e perfil.
- Roundtrip exato de números JSON evita alteração submicroscópica do prazo na corrida de problemas.
- Trabalhos MIND concluídos não bloqueiam restauração nem contam como tarefas pendentes; cancelamento permite nova revisão mesmo com cache anterior.
- PGN anotado preserva cabeçalhos, aspas e escapes; en passant identifica a casa real do peão capturado.
- Preferências personalizadas persistem na reabertura; navegação manual encerra reprodução guiada e fala atrasada.
- A suíte Syzygy copia o conteúdo de junções para arquivos independentes antes da corrupção deliberada e verifica os 32 arquivos de referência antes e depois. O defeito estava no isolamento do teste; não foi confirmado um defeito de cache do aplicativo.

## Evidências de validação

| Área | Resultado observado |
|---|---|
| Rust | 37 testes aprovados, 23 existentes e 14 novos |
| MIND integrada | 19 grupos; Stockfish/SQLite reais, migração, alternativas, memória, persistência, cache, UI e ausência de requisições externas no fluxo padrão |
| Oráculo independente | python-chess: quatro posições e quatorze variantes legais no cenário de mate |
| Regressão API / UI ALIVE | Sete / oito grupos aprovados |
| Desktop nativo | Tauri/WebView2 real, clique em Revisão com treinador, revisão, evidências, arte e Meu aprendizado |
| Syzygy externas | 80 posições de 3–7 peças, seis grupos, corrupção/recuperação e Unicode, referência preservada |
| Instalador: usuário padrão | Nove verificações aprovadas, inclusive dados MIND após desinstalação/reinstalação |
| Instalador: Windows limpo | Nove verificações aprovadas no Windows Sandbox, sem WebView2 prévio, com dependência incluída |
| Instalador: atualização 5.0→5.1 | Doze verificações aprovadas no Sandbox, incluindo preferências, partida antiga, backup SQLite e análise MIND após reinstalação |
| Portátil extraído | Sete grupos API, 19 MIND, oráculo independente e Tauri/WebView2 real aprovados |
| Fontes extraídos | Cargo metadata locked/offline e 37 testes Rust aprovados com cache de compilação compartilhado |

As três homologações do instalador são vinculadas ao SHA-256 do arquivo final; os relatórios ficam em `reports/`. A atualização 5.0→5.1 tem relatório próprio. O roteiro de atualização prepara o WebView2 offline antes de executar o instalador antigo, pois o caminho de download automático do runtime não foi homologado em Windows limpo.

Os ZIPs recebem manifestos internos por arquivo. A verificação independente e os resultados de execução do portátil extraído são publicados em recibos JSON ao lado dos pacotes, após sua geração. A documentação final pode ser reempacotada após os testes, exigindo nova conferência dos ZIPs e igualdade de todos os arquivos não documentais executados. Os scripts isoladamente não comprovam a execução dos testes; não foi reconstruído do zero todo o cache de dependências dos fontes extraídos.

Uma variante menor com bootstrap/download atingiu o limite de 15 minutos no Sandbox; a operação que bloqueou não foi identificada. A configuração final passou a incorporar o instalador offline oficial da Microsoft. Uma carga inicial de Chrome durante testes concorrentes também atingiu o timeout; a repetição isolada aprovou os 19 grupos. Esses incidentes permanecem documentados, sem conversão artificial em sucesso.

## Desempenho e limites

Perfil Econômico, reanálise forçada em jogos sintéticos legais: 4/40/220 meios-lances concluídos em 2,653/11,162/90,896 s; primeira evidência em 1,474/0,456/0,374 s. Pico RSS do backend: 86,7/88,4/145,4 MiB, excluindo Stockfish e WebView2. São ensaios únicos num host específico; consulte [PERFORMANCE_REPORT.md](PERFORMANCE_REPORT.md).

Sem validação física completa de áudio, leitor de tela, FPS/GPU ou inferência real de modelo local. Sem detector geral de Brilhante/Teórico/Defesa extraordinária, sem todas as expressões faciais, currículos de 7/30 dias, causalidade longitudinal, conversa generativa livre, vídeo narrado ou assistência educacional em partida ativa. Não são atribuídos resultados, domínio ou evolução sem evidências.

## Decisões de implementação e próximas etapas

As decisões locais foram: versão 5.1.0; retenção da identidade técnica ALIVE para upgrade; fila serial e fatos determinísticos; limiares de classificação e precisão próprios documentados; modelo opcional restrito a IDs de evidência; avatar raster explícito; instalador completo com runtime Microsoft. Nenhuma dessas decisões equivale a certificação externa da qualidade enxadrística.

As próximas etapas estão em [NEXT_STEPS.md](NEXT_STEPS.md): ampliar detectores verificáveis, adaptação pedagógica e memória longitudinal; reduzir respostas de revisões longas; validar TTS/acessibilidade/modelo real; aprofundar integrações e currículos. A publicação no GitHub deve permanecer em branch/PR de revisão antes de um release público definitivo.

## Arquivos adicionados e modificados

<!-- FILE_LIST -->

| Estado | Arquivo |
|---|---|
| Modificado | .github/workflows/windows-release.yml |
| Modificado | .gitignore |
| Adicionado | ART_PROVENANCE.md |
| Adicionado | CHANGELOG.md |
| Adicionado | COACH_ARCHITECTURE.md |
| Adicionado | COACH_MEMORY.md |
| Adicionado | COACH_PERSONALITIES.md |
| Modificado | CODE_SIGNING.md |
| Modificado | Cargo.lock |
| Adicionado | EXPLANATION_SYSTEM.md |
| Adicionado | FEATURE_MATRIX.md |
| Adicionado | KNOWN_ISSUES.md |
| Modificado | LICENSE-NOTICES.md |
| Adicionado | LOCAL_AI_GUIDE.md |
| Adicionado | MIND_DELIVERY_REPORT.md |
| Adicionado | MOVE_CLASSIFICATION.md |
| Adicionado | NEXT_STEPS.md |
| Adicionado | PERFORMANCE_REPORT.md |
| Modificado | PRIVACY.md |
| Modificado | README.md |
| Adicionado | RESEARCH_NOTES.md |
| Adicionado | REVIEW_USER_GUIDE.md |
| Adicionado | SEMANTIC_ENGINE.md |
| Adicionado | TEST_REPORT.md |
| Adicionado | TTS_GUIDE.md |
| Modificado | crates/alive-core/Cargo.toml |
| Modificado | crates/alive-core/src/db.rs |
| Modificado | crates/alive-core/src/experience.rs |
| Modificado | crates/alive-core/src/game.rs |
| Modificado | crates/alive-core/src/lib.rs |
| Adicionado | crates/alive-core/src/mind.rs |
| Adicionado | crates/alive-core/src/mind_classification.rs |
| Adicionado | crates/alive-core/src/mind_coaches.json |
| Adicionado | crates/alive-core/src/mind_coaches.rs |
| Adicionado | crates/alive-core/src/mind_local_ai.rs |
| Adicionado | crates/alive-core/src/mind_schema.sql |
| Adicionado | crates/alive-core/src/mind_semantic.rs |
| Adicionado | crates/alive-core/src/mind_tests.rs |
| Modificado | crates/alive-core/src/server.rs |
| Modificado | package-lock.json |
| Modificado | package.json |
| Modificado | reports/alive-api-integration.json |
| Modificado | reports/alive-install-qualification.json |
| Modificado | reports/alive-integration.json |
| Adicionado | reports/alive-mind-bootstrap-timeout.json |
| Adicionado | reports/alive-mind-sandbox-qualification.json |
| Adicionado | reports/alive-mind-upgrade-qualification.json |
| Modificado | reports/alive-native.json |
| Modificado | reports/alive-syzygy.json |
| Adicionado | reports/mind-integration.json |
| Adicionado | reports/mind-performance.json |
| Adicionado | reports/mind-preservation.json |
| Adicionado | reports/webview2-dependency.json |
| Adicionado | scripts/benchmark-mind.mjs |
| Modificado | scripts/build-alive.mjs |
| Adicionado | scripts/mind-benchmark-fixtures.py |
| Adicionado | scripts/mind-oracle.py |
| Adicionado | scripts/package-mind.mjs |
| Adicionado | scripts/prepare-mind-resources.mjs |
| Modificado | scripts/test-alive-install-worker.ps1 |
| Modificado | scripts/test-alive-install.ps1 |
| Modificado | scripts/test-alive-sandbox.ps1 |
| Modificado | scripts/test-alive-syzygy.mjs |
| Adicionado | scripts/test-mind.mjs |
| Adicionado | scripts/validate-mind-packages.py |
| Modificado | src-alive/Cargo.toml |
| Modificado | src-alive/resources/static/index.html |
| Adicionado | src-alive/resources/static/mind-coaches-atlas.png |
| Adicionado | src-alive/resources/static/mind-plus.js |
| Adicionado | src-alive/resources/static/mind.css |
| Adicionado | src-alive/resources/static/mind.js |
| Modificado | src-alive/src/desktop-test.js |
| Modificado | src-alive/src/main.rs |
| Modificado | src-alive/tauri.conf.json |
