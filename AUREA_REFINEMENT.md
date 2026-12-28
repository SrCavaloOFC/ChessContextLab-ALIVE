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

## Checkpoint anterior à integração contextual

- Contexto anterior nos exercícios pessoais e seleção validada de Mistério,
  reutilizando MIND, partidas originais, memória e ramificações.
- Suítes completas, aplicativo nativo, documentação final e candidato Testes
  com versão nova. Oficial continua dependendo da aprovação do proprietário.

## Contexto pessoal e Mistério — implementação 6.1.1

O acesso novo fica junto a Multiverse e aos exercícios existentes em Meu aprendizado. Uma janela de até 2/4/6 meios-lances reutiliza a partida encerrada e sua ramificação. A transação preserva a origem e registra a sessão como assistida. Recomeçar revalida a mesma janela. A comparação usa a decisão-alvo se ela foi reencontrada; um desvio anterior usa a posição real desse primeiro desvio. Encerrar cedo é inconclusivo. Nenhum banco ou crédito de reconhecimento independente foi criado.

Mistério usa sete referências por digest ao banco local: tática (Morphy, mate em dois), desenvolvimento, coordenação, manutenção de vantagem, paciência, posição tranquila e defesa em xeque. Cada referência fixa a FEN, a janela e a cor; a continuação completa é validada antes de iniciar. A análise de seleção foi feita com Stockfish 17.1, profundidade até 14, 700 ms, MultiPV 3. Os resultados e profundidades reais estão em collections/mystery.json. Essa busca limitada sustenta a seleção, não prova que uma posição só admite um objetivo nem constitui aprovação de qualquer lance do usuário.

O estado ativo não inclui tema, categoria, ponto crítico, linha ou resultado esperado. A referência é revelada somente após encerrar. Reconhecer a posição considera a linha anterior à decisão, permitindo alternativas nesse ponto. A análise posterior usa o MIND atual; o teste inclui alternativa diferente do lance histórico aceita pelo mesmo avaliador. Desvios anteriores não recebem crédito pela referência.

## Qualificação automatizada adicional

run-release-qualification continua produzindo as oito provas instaladas/assinatura/aprovação existentes. A prova FLOW inclui agora os resultados completos de cinco suítes adicionais (piloto Entalhe, personalização, movimento/prévia, exercício contextual e Mistério), vinculados pelo hash da própria prova. Uma falha impede a publicação. A rodada nativa também verifica Entalhe, aplicação/cancelamento, combinação persistida, quatro promoções/cancelamento e contexto anterior, além da recuperação de peças rejeitadas.

A versão declarada avança para 6.1.1. Nada autoriza promoção para Oficial. A identificação final do candidato e seus resultados serão acrescentados após a homologação real.

## Rodada local consolidada no código 2300880

As cinco suítes adicionais passaram (25 grupos): piloto 4, personalização 7, movimento/prévia 5, contexto pessoal 5 e Mistério 4. A inspeção das capturas de personalização e contexto confirmou o painel integrado, a indicação de assistência e a identidade Áurea preservada. Passaram também arraste com Entalhe/Expressivo (21), inicialização atrasada (4), atualizador UI (16), recuperação de falhas (10) e MIND (18). Perfis temporários foram usados em todas as execuções.

Uma revisão adicional corrigiu o escopo do som de rejeição da própria prévia. O teste passou novamente, incluindo o aviso de jogada inválida e o cancelamento isolado de vozes. A rodada nativa e a qualificação do pacote estão pendentes nesta revisão do relatório.

## Executável nativo 6.1.1

A rodada ampliada passou em Windows/WebView2 (Edge 152), com zero erros de interface: doze peças em uso, aplicação/cancelamento de mesa, combinação persistida, quatro promoções e cancelamento na prévia, recuperação de quatro arrastes rejeitados com a mesma FEN/SVG, roque correto, fila, som terminal único, MIND/voz PCM e contexto começando antes do lance 3 com origem preservada. O teste usa perfil temporário e chamadas reais ao backend. O ponteiro físico é coberto pela integração de navegador; não se alega escuta humana.

Na primeira execução, o roteiro nativo precisava aguardar o fim do cancelamento antes de pressionar Aplicar e consultar as preferências pelo endpoint dashboard existente. Essas falhas do roteiro foram corrigidas sem reduzir as verificações; a repetição completa passou. A primeira tentativa de empacotamento também encontrou arquivo em uso; compilação, teste e empacotamento passam a ser sequenciais. O recibo local é reports/aurea-refinement-native.json; somente os recibos da qualificação instalada comprovam o pacote distribuído.

## Ajuste final da seleção de mesa

Editar um componente pelas configurações completas ou restaurar áudio agora também limpa a referência à combinação em uso, sem apagar a combinação salva. Aplicações explícitas de mesas continuam preservando sua seleção. Salvar sem mudanças e mudar somente o tema da aplicação mantêm a seleção. O teste de personalização passou com oito grupos, incluindo esse percurso real pela interface; o encerramento da prévia aguarda sua liberação efetiva antes de conferir o número de superfícies.

O pacote local preliminar do commit a2d89d8 teve assinatura do atualizador verificada e passou a rodada de sete provas executáveis, com as cinco suítes adicionais incorporadas à prova FLOW. Isso inclui os testes nativos no canal Testes. O teste de instalação preservada e a atualização publicada em uma máquina nova continuam sendo condições do workflow no GitHub. Os executáveis instalados do usuário permanecem em 6.1.0.

A identificação definitiva do candidato distribuído consta no manifesto latest.json e em PUBLIC-QUALIFICATION.json da versão 6.1.1 de Testes. O kit release-evidence.zip conserva as oito provas e a evidência adicional. Nenhum certificado público Authenticode foi emitido: a assinatura verificada aqui é a do atualizador Tauri. O relatório de fechamento deve identificar os hashes e os workflows efetivamente concluídos.
