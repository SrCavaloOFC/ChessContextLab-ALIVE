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

## Etapas ainda em implementação

- Caracteres opcionais de movimento, promoção na prévia e descarte de áudio
  pendente somente da própria prévia.
- Contexto anterior nos exercícios pessoais e seleção validada de Mistério,
  reutilizando MIND, partidas originais, memória e ramificações.
- Suítes completas, aplicativo nativo, documentação final e candidato Testes
  com versão nova. Oficial continua dependendo da aprovação do proprietário.
