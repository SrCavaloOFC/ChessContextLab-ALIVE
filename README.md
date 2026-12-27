# Chess Context Lab — 6.0 AUREA

**The Art of Thinking.** A primeira reformulação visual integra uma interface de
obsidiana e dourado ao aplicativo Rust/Tauri v2 existente. Dashboard com métricas
reais, dez entradas principais, temas persistentes, navegação por categorias,
seleção de bots, avatar local e revisão progressiva mantêm os motores MIND/FLOW,
as coleções e o perfil anterior. Leia o [design system](DESIGN_SYSTEM.md), o
[mapa de navegação](NAVIGATION_MAP.md), o [relatório do redesign](REDESIGN_REPORT.md)
e a [origem dos recursos visuais](AUREA_ART_PROVENANCE.md).

Os artefatos desta versão são `ChessContextLab-6.0-AUREA-Setup-x64.exe`,
`ChessContextLab-6.0-AUREA-Windows-x64.zip` e `ChessContextLab-6.0-AUREA-Source.zip`.
Somente os recibos AUREA vinculados ao SHA-256 qualificam esses arquivos. Os
relatórios FLOW/MIND abaixo registram as etapas anteriores.

FLOW acrescenta apresentação sequencial de lances, áudio na chegada, ritmo configurável sem relógio e configurações rápidas, preservando os recursos MIND. Consulte o [guia FLOW](FLOW_USER_GUIDE.md), a [arquitetura](ARCHITECTURE.md), a [compilação](BUILD.md) e a [migração](MIGRATION.md). Os resultados de cada distribuição FLOW são vinculados aos seus hashes no manifesto de qualificação; os recibos MIND 5.1.1 são históricos.

MIND acrescenta a revisão com Context Coach 3.0 à edição ALIVE em Rust/Tauri v2: análise progressiva dos dois jogadores, fatos do tabuleiro, doze treinadores, novas tentativas, comparação de alternativas e memória local. Leia o [guia da revisão](REVIEW_USER_GUIDE.md), a [matriz de funcionalidades](FEATURE_MATRIX.md) e os [limites conhecidos](KNOWN_ISSUES.md). Os critérios e os limites de validação estão documentados na matriz.

A interface e as coleções originais foram preservadas como base. As coleções, peças, fontes e recursos de referência mantêm os hashes da base. A integração adiciona módulos MIND e pequenos pontos de ligação em index.html/alive.js/studio.js; app.js e experience.js tratam nomes ausentes em PGNs importados. O manifesto histórico não é reescrito para ocultar essas alterações. A janela usa WebView2/Tauri v2 e um serviço Rust exclusivo em 127.0.0.1. Nenhum runtime Python é necessário para executar o aplicativo.

O projeto é publicado sob a licença [GPL-3.0-or-later](LICENSE), com as [licenças e atribuições de terceiros](LICENSE-NOTICES.md) preservadas. Consulte também a [política de privacidade](PRIVACY.md) e a [política de assinatura de código](CODE_SIGNING.md).

Os instaladores e respectivos hashes serão publicados na página oficial de [Releases](https://github.com/SrCavaloOFC/ChessContextLab-ALIVE/releases). O release inicial registrará a situação da assinatura digital de sua versão.

## Iniciar

Windows x64 com Microsoft Edge WebView2. O instalador completo inclui o runtime Evergreen oficial da Microsoft e pode instalá-lo sem baixar essa dependência durante a instalação. Extraia todo o ZIP portátil e execute chess-context-lab-alive.exe; nessa modalidade, WebView2 deve estar instalado no Windows. Mantenha a pasta resources junto ao executável. O motor Stockfish 17.1, peças, fontes, sons sintetizados, coleções e documentação original acompanham o produto. O runtime Python foi substituído pelo núcleo Rust.

O nome técnico do produto, o executável e o identificador de dados ALIVE foram mantidos para preservar a atualização e o perfil. A janela apresenta 6.0 AUREA. O ZIP portátil dispensa a instalação do aplicativo, usa o mesmo perfil local e requer WebView2 já disponível. Não contém dados dos perfis usados nos testes. Consulte o relatório AUREA para a qualificação desta entrega; os relatórios 5.1/5.2 são históricos.

O perfil desta edição fica em `%LOCALAPPDATA%\lab.chesscontext.alive`. Os três bancos SQLite e o formato ZIP de backup seguem o esquema da edição ALIVE. Para importar um perfil fechado de uma edição anterior, antes da primeira execução deste perfil use a ferramenta indicada abaixo. A origem é aberta somente para leitura.

## Ferramentas de linha de comando

O executável resources/tools/ccl-alive-tools.exe substitui os assistentes de migração e calibração anteriores.

```powershell
resources/tools/ccl-alive-tools.exe migrate --source 'C:\pasta\ChessContextLab' --version 5
resources/tools/ccl-alive-tools.exe calibrate --bots 0,1 --pairs 4 --ms 1400 --plies 300 --out calibracao.json
```

Ao migrar, use um perfil de destino vazio; `--data-dir` permite indicar outro perfil. A opção `--version` recebe 2, 3, 4 ou 5. Um backup 3/4/5 também pode ser restaurado a partir da área Perfil da interface original.

## Compilar fontes

Pré-requisitos Windows: Rust estável x86_64-pc-windows-msvc, Microsoft C++ Build Tools, Windows SDK, Node.js e WebView2. Execute `npm ci` e `npm run build:alive`. O build prepara o utilitário console, o executável Tauri e o instalador NSIS completo. Na primeira compilação, Tauri obtém o redistribuível WebView2 oficial; a execução padrão do aplicativo continua offline.

Use `npm run test:alive` após um build de desenvolvimento do pacote `chess-context-lab-alive`. A suíte utiliza um perfil temporário, Chrome local para regressão do frontend e WebView2 para o teste desktop. `CCL_ALIVE_APP` e `CCL_ALIVE_RESOURCES` permitem testar o próprio pacote extraído.

## Tabelas Syzygy externas

Baixe arquivos `.rtbw` (WDL) e `.rtbz` (DTZ) de um espelho confiável, como o [Lichess](https://tablebase.lichess.ovh/tables/). Coloque os arquivos e suas dependências na mesma pasta local e informe o caminho completo no campo Pasta Syzygy das configurações. A análise informa o resultado exato quando as tabelas necessárias estão disponíveis. DTZ exige os arquivos correspondentes. A interface mantém a análise comum do Stockfish quando a cobertura está ausente; arquivos com tamanho ou cabeçalho inválido são identificados na configuração.

Para reproduzir os testes externos, execute os comandos abaixo em PowerShell com Python e `python-chess` instalados. A suíte confronta o aplicativo Rust com o leitor independente, incluindo posições de três a sete peças e todas as categorias WDL. O manifesto de testes contém os SHA-256 dos arquivos obtidos do Lichess.

```powershell
powershell -ExecutionPolicy Bypass -File scripts/download-syzygy-test-tables.ps1
python -m pip install python-chess
$env:CCL_SYZYGY_PYTHON = 'python'
node scripts/test-alive-syzygy.mjs
```

O teste do instalador em perfil novo pode ser repetido em PowerShell elevado com `powershell -ExecutionPolicy Bypass -File scripts/test-alive-install.ps1`. Ele cria um usuário padrão temporário, instala, abre a interface e valida a desinstalação e reinstalação com preservação do perfil.

Em um host com Windows Sandbox habilitado, `powershell -ExecutionPolicy Bypass -File scripts/test-alive-sandbox.ps1` executa o mesmo roteiro em uma instância nova do Windows e grava o resultado na pasta `reports`.

## Assinatura digital do instalador

A candidatura SignPath não foi aprovada. O instalador MIND 5.1 não possui assinatura pública de produção. Relatórios de assinatura da edição 5.0 não se aplicam a esse novo arquivo. Consulte a [política de assinatura](CODE_SIGNING.md).

## Fidelidade e validação

Todos os menus da interface original foram mantidos. Os recursos de regras, 32 adversários, relógio, Context, partidas locais e às cegas, Chess960, Arena, Multiverse, Academia, Journey, Universe, Rivals, Coach, estudos, diário e repertório foram reimplementados em Rust. O Studio, áudio e preferências visuais continuam usando os scripts originais da interface. Acompanhamentos de problemas, desafios diários, rating, corrida, sobrevivência, filtros de biblioteca, importação PGN/CSV e backups utilizam SQLite local.

A sexta posição de finais no ZIP original tinha sete fileiras FEN. A correção da oitava fileira foi preservada na lógica Rust. A consulta Syzygy usa arquivos locais opcionais; não são exigidos downloads grandes.

A documentação histórica e as capturas originais permanecem em resources/original-docs. Para instalação e compilação desta edição Rust, use este guia.

O empacotamento fonte/portátil utiliza também o CLI do 7-Zip (CCL_7ZIP permite indicar seu caminho). A extração é somente de leitura e usa o executável real do instalador para o portátil. O Tauri altera temporariamente o marcador de tipo de pacote durante a montagem NSIS e restaura o arquivo do compilador; a comparação verifica que nenhuma outra diferença existe.
