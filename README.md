# Chess Context Lab 5.0 ALIVE — Rust + Tauri v2

Esta edição utiliza a interface do ZIP ChessContextLab-5.0-ALIVE-Windows-x64.zip. Os 19 arquivos de interface e os 9 arquivos de coleções, problemas e partidas foram conferidos byte a byte. O aplicativo desktop abre essas páginas em WebView2 através de Tauri v2 e um serviço Rust local ligado exclusivamente a 127.0.0.1.

O projeto é publicado sob a licença [GPL-3.0-or-later](LICENSE), com as [licenças e atribuições de terceiros](LICENSE-NOTICES.md) preservadas. Consulte também a [política de privacidade](PRIVACY.md) e a [política de assinatura de código](CODE_SIGNING.md).

Os instaladores e respectivos hashes serão publicados na página oficial de [Releases](https://github.com/SrCavaloOFC/ChessContextLab-ALIVE/releases). O release inicial registrará a situação da assinatura digital de sua versão.

## Iniciar

Windows x64 com Microsoft Edge WebView2. Instale pelo Setup.exe ou extraia todo o ZIP portátil e execute chess-context-lab-alive.exe. Mantenha a pasta resources junto ao executável. O motor Stockfish 17.1, peças, fontes, sons sintetizados, coleções e documentação original acompanham o produto. O runtime Python foi substituído pelo núcleo Rust.

O perfil desta edição fica em `%LOCALAPPDATA%\lab.chesscontext.alive`. Os três bancos SQLite e o formato ZIP de backup seguem o esquema da edição ALIVE. Para importar um perfil fechado de uma edição anterior, antes da primeira execução deste perfil use a ferramenta indicada abaixo. A origem é aberta somente para leitura.

## Ferramentas de linha de comando

O executável resources/tools/ccl-alive-tools.exe substitui os assistentes de migração e calibração anteriores.

```powershell
resources/tools/ccl-alive-tools.exe migrate --source 'C:\pasta\ChessContextLab' --version 5
resources/tools/ccl-alive-tools.exe calibrate --bots 0,1 --pairs 4 --ms 1400 --plies 300 --out calibracao.json
```

Ao migrar, use um perfil de destino vazio; `--data-dir` permite indicar outro perfil. A opção `--version` recebe 2, 3, 4 ou 5. Um backup 3/4/5 também pode ser restaurado a partir da área Perfil da interface original.

## Compilar fontes

Pré-requisitos Windows: Rust estável x86_64-pc-windows-msvc, Microsoft C++ Build Tools, Windows SDK, Node.js e WebView2. Execute `npm ci` e `npm run build:alive`. O build prepara o utilitário console, o executável Tauri e o instalador NSIS.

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

A assinatura de desenvolvimento Authenticode e a instalação foram homologadas localmente. Os instaladores de lançamento serão construídos por GitHub Actions a partir deste código-fonte. A assinatura pública de produção será realizada pelo SignPath Foundation após aprovação da candidatura e da configuração técnica. Consulte a [política de assinatura](CODE_SIGNING.md) para acompanhar a situação de cada lançamento.

## Fidelidade e validação

Todos os menus da interface original foram mantidos. Os recursos de regras, 32 adversários, relógio, Context, partidas locais e às cegas, Chess960, Arena, Multiverse, Academia, Journey, Universe, Rivals, Coach, estudos, diário e repertório foram reimplementados em Rust. O Studio, áudio e preferências visuais continuam usando os scripts originais da interface. Acompanhamentos de problemas, desafios diários, rating, corrida, sobrevivência, filtros de biblioteca, importação PGN/CSV e backups utilizam SQLite local.

A sexta posição de finais no ZIP original tinha sete fileiras FEN. Foi adicionada a oitava fileira vazia, tornando o mesmo exercício utilizável em Rust. A interface e os arquivos originais conservam os hashes registrados no relatório de ativos. A consulta Syzygy usa arquivos locais opcionais; o ZIP original não fornece esses arquivos.

A documentação histórica e as capturas originais permanecem em resources/original-docs. Para instalação e compilação desta edição Rust, use este guia.
