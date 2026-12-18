# Chess Context Lab 5.0 ALIVE — validação da conversão Rust

## Recursos originais

O relatório `ALIVE_ASSET_MANIFEST.json` confere SHA-256 e tamanho de 28 arquivos diretamente com o ZIP original. Os 19 arquivos em `static/` são idênticos, incluindo HTML, CSS, JavaScript, ilustrações e fonte. Os outros nove arquivos são os bancos, PGNs, CSVs e amostras da coleção. A documentação original foi copiada para `resources/original-docs/`.

## Testes

- 23 testes Rust no núcleo de regras, Chess960, persistência, PGN, motor e revisão.
- Sete grupos de integração da API, com as modalidades de jogo, 32 adversários, 16 finais, Chess960, relógios, Context, Espelho, Multiverse, Arena, modos de problemas, MultiPV, repertório, importações e backup/restauração.
- Oito grupos de regressão no frontend original em Chromium, com Stockfish real, incluindo navegação em 1440, 1024, 768 e 390 pixels, áudio, Studio, exportações, árvore, diário, investigação, Journey, Rivals, Universe, Academia, Blind e configuração e exibição de WDL/DTZ das tabelas externas na interface original.
- Teste de janela Tauri v2 com WebView2 real em Windows, com perfil isolado, carregamento dos catálogos, 64 casas, partida e resposta do Stockfish.
- Ferramentas Rust de calibração pareada e migração executadas em perfis descartáveis; banco de origem conferido por SHA-256 antes e depois da migração.

O arquivo `reports/alive-api-integration.json` descreve os grupos de API e `reports/alive-integration.json` os grupos de interface. `reports/alive-native.json` registra o teste WebView2. Os comandos de reprodução estão em `README-RUST-ALIVE.md`.

## Homologação complementar de 18/12/2026

O instalador NSIS foi executado em um novo usuário padrão descartável do Windows 10, sem instalação ou dados preexistentes da aplicação. A instalação silenciosa, registro por usuário, inicialização no diretório instalado, WebView2, catálogos, partida com Stockfish, desinstalação, preservação dos dados e reinstalação foram aprovados. A aplicação instalada consultou duas tabelas externas com um caminho Unicode, com WDL de vitória, DTZ +13 e 52 acessos a tabelas reportados pelo Stockfish.

Foram utilizados 32 arquivos Syzygy genuínos do espelho Lichess. As 80 posições de três a sete peças foram comparadas com Python-chess, incluindo 36 vitórias, 29 derrotas, 13 empates, uma vitória anulável e uma derrota evitável pela regra dos 50 lances. A aplicação apresentou resultados WDL e DTZ compatíveis. Foram examinados caminhos com espaços, acentos e caracteres de outros alfabetos, arquivos apenas WDL ou DTZ, extensões maiúsculas, ausência de cobertura, direitos de roque, contador de meios-lances, arquivos corrompidos, restauração dos arquivos, reinício e desaparecimento da pasta. A consulta comum do motor continuou funcionando quando as tabelas estavam indisponíveis.

Os resultados detalhados estão em `reports/alive-syzygy.json` e `reports/alive-install-qualification.json`. A origem e os SHA-256 das tabelas estão em `reports/syzygy-test-manifest.json`.

## Homologação em Windows Sandbox

O instalador NSIS de SHA-256 `4e9a41a4f248916041907609e66893ca933baae8f4e40a5457e4c85a3e32efdd` foi homologado em uma instância nova do Windows Sandbox (Microsoft Windows 10 Enterprise, versão 10.0.19041, build 19041), com perfil sem instalação ou dados preexistentes. O ambiente não registrava o runtime WebView2 do Edge Update antes da instalação. Foram aprovadas 9 verificações, incluindo instalação, inicialização WebView2, catálogo, partida com Stockfish, consulta de tabelas externas em caminho Unicode, desinstalação, preservação dos dados e reinstalação. A consulta Syzygy registrou 52 acessos do Stockfish. O relatório detalhado consta em `reports/alive-sandbox-qualification.json` na distribuição de fontes e `ALIVE-SANDBOX-QUALIFICATION.json` no pacote portátil.

A assinatura Authenticode SHA-256 de CN=Chess Context Lab ALIVE (Local Code Signing) foi verificada com o carimbo de tempo de CN=DigiCert SHA256 RSA4096 Timestamp Responder 2026 1, O="DigiCert, Inc.", C=US. O Windows retornou `Valid` para o instalador e `HashMismatch` após a alteração de um byte em uma cópia. O relatório da assinatura consta em `reports/alive-signing.json` na distribuição de fontes e `ALIVE-SIGNING.json` no pacote portátil.

## Limites de homologação

O certificado de assinatura é autoassinado. A confiança foi concedida especificamente no Windows Sandbox descartável. A confiança pública automática depende de um certificado emitido por uma autoridade certificadora reconhecida pelo Windows. O ZIP original não inclui tabelas Syzygy e os arquivos de teste são obtidos separadamente.
