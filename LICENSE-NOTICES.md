# Licenciamento do Chess Context Lab ALIVE

A edição pública do Chess Context Lab ALIVE é disponibilizada sob a GNU General Public License, versão 3 ou posterior (GPL-3.0-or-later), conforme autorização do titular dos materiais originais em 18/12/2026. A licença completa consta em `LICENSE`.

Essa autorização abrange o código Rust, a interface HTML, CSS e JavaScript, os desenhos e avatares originais, o símbolo, os textos e a documentação de autoria do projeto. Para esses materiais próprios, o licenciamento aberto desta edição substitui a indicação de uso pessoal e educacional registrada na documentação histórica. Os arquivos históricos são preservados como registro de origem.

As partes de terceiros mantêm suas licenças e atribuições:

| Componente | Licença e origem |
| --- | --- |
| Stockfish 17.1, código-fonte e executável | GPLv3. Veja `src-alive/resources/engine/stockfish/Copying.txt` e `AUTHORS`. [Stockfish 17.1](https://github.com/official-stockfish/Stockfish/releases/tag/sf_17.1). |
| Shakmaty e Shakmaty Syzygy | Licenças GPL indicadas pelos respectivos crates, preservadas pelas dependências Cargo. |
| Fonte Manrope | SIL Open Font License 1.1. Veja `src-alive/resources/static/OFL.txt`. |
| Fonte Cormorant Garamond variável | SIL Open Font License 1.1. Cormorant Project Authors. Fonte local e licença em `resources/third-party/cormorant/OFL.txt`; origem em [Google Fonts](https://github.com/google/fonts/tree/main/ofl/cormorantgaramond). |
| Arte e símbolo AUREA | Arte original gerada e variante cromática do símbolo próprio; veja `AUREA_ART_PROVENANCE.md`. A imagem de referência do usuário não é distribuída como recurso do aplicativo. |
| Coleções de partidas e problemas Lichess | CC0 1.0, conforme [Lichess Open Database](https://database.lichess.org/) e os registros de origem do projeto. |
| Partidas clássicas | Registros históricos de lances, com as referências de origem nos cabeçalhos PGN. |
| Tauri e demais dependências | Licenças de seus respectivos projetos, identificáveis nos arquivos Cargo.lock e package-lock.json. |
| Microsoft Edge WebView2 Evergreen Runtime | Componente proprietário redistribuível da Microsoft, incluído no instalador completo e sujeito aos [termos próprios do WebView2](https://developer.microsoft.com/en-us/microsoft-edge/webview2/). Não é relicenciado sob GPL. O recibo da dependência assinada está em `reports/webview2-dependency.json`. |

Os avisos de proveniência e de terceiros da distribuição original estão em `src-alive/resources/LICENSE-original.txt` e no diretório `src-alive/resources/original-docs/`.

As tabelas Syzygy e os perfis pessoais gerados pelo aplicativo são obtidos ou criados separadamente pelo usuário.

O servidor local usa tiny_http 0.12.0 (MIT OU Apache-2.0), com correção pontual de despacho de conexões documentada em `vendor/tiny_http/CCL-PATCH.md`. O código está no pacote de fontes e ambas as licenças acompanham `resources/third-party/tiny_http/`. [Projeto original](https://github.com/tiny-http/tiny-http).

A base local de nomes de aberturas usa [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings), sob CC0-1.0, no commit fixado `48a8c0e733facfdc9a3723fe882e51ec28014074`. Os TSV de origem, os hashes e o índice normalizado estão em `data/chess-openings/`; a dedicação CC0 acompanha os recursos em `resources/third-party/chess-openings/COPYING.txt`. A atualização da base usa Python apenas como ferramenta de desenvolvimento. O aplicativo não depende desse runtime nem consulta serviços externos para reconhecer aberturas.
