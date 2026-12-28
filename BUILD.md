# Compilar AUREA 6.0 no Windows

A base é a FLOW 5.2.1 estabilizada, commit `074bb63`, na branch
`codex/aurea-6.0-redesign`. O identificador `lab.chesscontext.alive` e o nome
técnico do executável são preservados. A versão de instalação é `6.0.0`.

Além dos testes anteriores, execute `node scripts/test-aurea.mjs`. Os ícones
podem ser reproduzidos com `node scripts/create-aurea-icons.mjs`. Esses testes
de UI usam Chrome local e perfis isolados; `CCL_TEST_PROFILE_ROOT` permite
colocá-los em outra unidade. Não apontar testes para o perfil real.

O staging e o empacotamento AUREA usam `scripts/stage-aurea.mjs`,
`scripts/qualify-aurea.mjs` e `scripts/package-aurea.mjs`. O gate exige 26 suítes,
testes nativos e as três instalações Windows. O empacotador extrai os ZIPs,
compara cada arquivo ao manifesto e executa o teste nativo da cópia portátil
extraída. Os scripts locais de distribuição usam a unidade E: desta estação;
ajuste o diretório de saída para reproduzir a entrega em outra máquina.

Pré-requisitos: Rust estável, Visual Studio C++ / Windows SDK, Node.js, Tauri v2 e
WebView2. O cache local deste projeto pode ser configurado por `local-env.mjs`.
Não é necessário Python para executar o produto; alguns oráculos de testes são
ferramentas de desenvolvimento opcionais.

O ZIP de fontes contém a árvore atual para compilar o aplicativo. A homologação
comparativa usa metadados Git e snapshots históricos por `git show`; reproduza
essas suítes em um checkout do repositório com histórico, em vez de uma pasta
sem Git criada apenas pela extração do ZIP.

```powershell
npm ci
node scripts/build-alive.mjs
```

O build prepara a documentação, executa testes Rust, compila o auxiliar nativo e
gera NSIS em `target/release/bundle/nsis`. A configuração incorpora o instalador
completo do WebView2 para instalação sem download. Não trocar por bootstrap.

Testes específicos, com Chrome instalado e o executável de servidor de teste
compilado pelo ambiente Rust local:

```powershell
node scripts/test-flow-motion.mjs
node scripts/test-flow-settings-audio.mjs
node scripts/test-flow-bots.mjs
node scripts/benchmark-flow-presentation.mjs
```

Cada teste cria seu próprio perfil. `CCL_ALIVE_APP`, `CCL_ALIVE_RESOURCES`,
`CCL_TEST_CHROME` e `CCL_TEST_PROFILE_ROOT` permitem selecionar artefatos e pastas
de homologação. Nenhum teste deve apontar para o perfil pessoal.

O teste nativo e os testes do instalador devem ser repetidos sobre o executável
final, além dos testes de navegador. Os nomes de distribuição AUREA são
`ChessContextLab-6.0-AUREA-Setup-x64.exe`,
`ChessContextLab-6.0-AUREA-Windows-x64.zip` e
`ChessContextLab-6.0-AUREA-Source.zip`. Não usar o empacotador MIND para sobrescrever
os artefatos MIND 5.1.1 já qualificados. A extração NSIS deve preservar a identidade
real do payload Tauri, considerando exclusivamente seu marcador de bundle.
