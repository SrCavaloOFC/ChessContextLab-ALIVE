# Refinamento incremental Áurea

Base verificada: `main`, `96cc872d4346bd0744bbd427f08e67f23369ef01`.
Não havia alterações locais nem commits posteriores ao abrir a branch
`codex/aurea-refinement`. Os canais publicados continuam em 6.1.0; nenhuma
promoção para Oficial está autorizada por este trabalho.

## Integração e decisões

- Entalhe: doze SVGs originais, marfim e grafite, mesma linha de base e margens.
  Reutiliza `piece`, o cache de `token5` e as superfícies FLOW/MIND. A troca de
  desenho preserva o SVG externo, o ponteiro e as transformações em andamento.
- Mesas Áurea, Biblioteca, Observatório e Clube referenciam tabuleiros e pacotes
  existentes. Não mudam tema da aplicação, força do motor, ritmo dos bots ou
  volume geral. Biblioteca referencia o ruído suave já existente.
- Combinações pessoais ficam no KV de preferências e nos backups existentes;
  não há novo banco. Limite de 16 combinações. A validação rejeita referências
  inválidas, IDs repetidos e componentes que tentem alterar o tema da aplicação.
- A prévia explícita guarda alterações somente em memória e no tabuleiro de
  demonstração. Aplicar grava o delta completo em uma única operação. Cancelar
  descarta o rascunho. Fora da prévia, os controles continuam salvando ao mudar.
- Excluir uma combinação em uso remove sua referência e mantém os componentes
  atuais. Renomear preserva sua identidade.

## Evidência obtida nesta implementação

- `test-entalhe-pilot.mjs`: doze recursos, duas partidas completas por cliques
  terminadas em mate, escalas 65/91/100, três tabuleiros e conjuntos anteriores.
  Primeira execução usa o executável 6.1.0 existente como servidor com os novos
  recursos estáticos, sempre em perfil temporário. Capturas foram inspecionadas.
- `tables::tests::combinations_validate_before_any_profile_write`: passou no
  backend Rust novo, incluindo referências e componentes proibidos.
- `test-table-personalization.mjs`: passou usando o servidor Rust recompilado:
  isolamento, quatro mesas, uma gravação por aplicação, cancelamento, falha
  HTTP simulada antes da gravação, salvar/renomear/remover, persistência e
  invariância de partida, rating e tentativas.

Essas evidências não substituem a homologação final do instalador em WebView2.
Ainda serão verificadas as regressões de arraste, prévia, movimento, contexto,
inicialização e atualizador no candidato final.

## Áudio e recursos originais

Os sons existentes são preservados. Não houve escuta humana nem avaliação
física das caixas de som nesta etapa; não se atribui superioridade sonora a
nenhum pacote. Os presets apenas escolhem recursos já disponíveis.

Os traçados novos em `art.js` e os SVGs exportados por
`scripts/export-entalhe-pieces.mjs` foram desenhados para este projeto, sem
traçar peças de terceiros. Os SVGs independentes de Entalhe são CC0-1.0. O
código integrado continua sob a licença GPL-3.0-or-later do projeto.

## Movimento, prévia e áudio

Preciso mantém a translação direta; Tátil acrescenta elevação mínima no grupo
interno e acomodação breve; Expressivo acrescenta acentos curtos de captura,
promoção e mate. Os perfis de duração permanecem os mesmos. Ponteiro e
deslocamento externo não são interpolados. Duração zero, relógio no tabuleiro
principal e movimento reduzido desativam os acentos. Mudanças de conjunto não
substituem o SVG externo nem apagam um arraste em andamento.

A prévia FLOW ganhou uma posição legal independente de promoção, com quatro
escolhas e cancelamento. Sons pendentes da prévia têm escopo próprio: cancelar
a demonstração não interrompe as vozes da partida. Nenhum timbre foi trocado.

Um protótipo isolado comparou o mesmo movimento automático com 0° e 1,2° de
inclinação, pausado no meio do lance. A comparação não mostrou ganho claro de
leitura em casas pequenas; a rotação foi descartada. A captura fica em
`reports/table-motion-preview/tilt-automatic-comparison.png`. Não se afirma ter
feito avaliação humana prolongada de fadiga.

Passaram `test-table-motion-preview`, os 21 grupos de `test-drag-recovery` com
Entalhe/Expressivo, os 15 grupos existentes de `test-flow-motion`, a regressão
de quatro temas com carregamento atrasado e os 16 grupos do atualizador UI.
Os testes usaram navegador e backend Windows recompilado, com perfis temporários;
o aplicativo nativo e o instalador final ainda precisam da rodada final.

## Etapas ainda em implementação

- Contexto anterior nos exercícios pessoais e seleção validada de Mistério,
  reutilizando MIND, partidas originais, memória e ramificações.
- Suítes completas, aplicativo nativo, documentação final e candidato Testes
  com versão nova. Oficial continua dependendo da aprovação do proprietário.
