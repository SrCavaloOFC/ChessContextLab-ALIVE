# Chess Context Lab — MIND 5.1.1

Edição Rust/Tauri v2 que conclui a ampliação funcional MIND sobre a base 5.1.0. Interface, opções, coleções, identidade ALIVE e perfil local são mantidos. A matriz FEATURE_MATRIX.md distingue implementação, evidência e limites.

A distribuição usa ChessContextLab-MIND-5.1.1-Windows-x64-setup.exe, ChessContextLab-MIND-5.1.1-Windows-x64.zip e ChessContextLab-MIND-5.1.1-source.zip. Os tamanhos, hashes e recibos de homologação ficam junto aos artefatos em MIND-SHA256SUMS.json e arquivos de validação. Um arquivo somente está homologado quando seu hash coincide com o recibo; resultados 5.1.0 não homologam 5.1.1.

O instalador inclui o WebView2 Evergreen oficial completo. O portátil exige WebView2 instalado e toda a pasta resources junto ao executável. O produto continua chess-context-lab-alive.exe, identificador lab.chesscontext.alive e perfil em %LOCALAPPDATA%\lab.chesscontext.alive. Não exige runtime Python.

## Recursos

Revisão progressiva dos dois jogadores, classificação com critérios explícitos, testemunhas legais, referências de abertura, Threat Vision e consequências. Doze métodos pedagógicos, escolha automática por fatos, Creator ampliado e nove estados visuais por personagem.

Second Chance/Why Not com seis níveis de dicas, região/peça/miniaturas legais e assistência persistida mesmo sem tentativa enviada. Demonstração e revelação contam como exposição. Sem dica registrada não é prova de independência. Notas e intenção são registros voluntários.

Memória descritiva com fontes/denominadores/coortes, exercícios pessoais, agenda, planos de minutos/7/30 dias/customizados e conexões reais com Estudos, Blind, Academia, Journey e diário. Sessões educacionais são assistidas desde sua criação e não contam como desempenho competitivo.

Voz Windows SAPI obtida em Rust: PCM com tempos de palavras UTF-16, pausa/retomar/cancelar e demonstração narrada. Studio combina somente esse PCM com o próprio canvas, legenda por palavra e exporta WebM; sem microfone, captura do sistema ou alteração do volume do Windows.

Ollama é opcional e foi testado com runtime/modelo real isolado em CPU. A resposta é composta de evidências validadas, com schema/FEN/IDs e fallback. Não oferece texto factual irrestrito do modelo.

Orçamento de cálculo compartilha threads, motores e hash, com prioridade/cancelamento. Não representa limite de RSS/GPU ou de aplicativos externos. O pool HTTP simultâneo e o coletor MultiPV têm regressões específicas.

## Preservação e atualização

23 dos 28 arquivos do manifesto histórico continuam idênticos. Alterações explícitas: index.html carrega módulos; alive.js integra Jornada preservando dez nós; studio.js publica o evento de integração e trata título ausente; app.js/experience.js tratam nomes de jogadores ausentes no PGN. Coleções, fontes, peças e arte original mantêm os hashes; o manifesto histórico não foi reescrito.

SQLite mantém user_version 5 e mind_schema 1. Extensões ausentes recebem backup antes da migração. Revisões, lances, preferências e notas anteriores devem ser comparados no roteiro de atualização 5.1.0→5.1.1. Desinstalação conserva dados pessoais. Abrir versão antiga sobre perfil atualizado não foi qualificado.

## Evidências e limites

TEST_REPORT.md e os JSON em reports registram testes de Rust, API, Chrome, Tauri/WebView2, Syzygy, oráculos independentes, modelo local e desempenho. Recibos de instalação padrão/Sandbox/upgrade devem corresponder ao SHA-256 do instalador entregue. CRC/manifestações internas dos ZIPs são verificados por um validador separado.

Geração e decodificação de PCM, controles nativos e exportação não substituem escuta. A audição física não foi validada nesta sessão: a ferramenta recusou gravação por incompatibilidade de áudio do modelo. Também não há garantia universal de FPS, GPU, força humana, aprendizado causal ou reconhecimento de toda posição estratégica. Os critérios e limites ficam visíveis e documentados.

A candidatura SignPath foi recusada; nenhum certificado público de produção foi emitido. A assinatura Microsoft do WebView2 não assina o aplicativo. Nenhum certificado de teste é instalado como raiz confiável no computador pessoal.

FLOW 5.2 é uma atualização posterior, com especificação própria. Os artefatos MIND 5.1.0 originais permanecem separados e intactos.
