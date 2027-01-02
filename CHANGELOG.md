# 6.1.12 · treinador e qualidades em todas as áreas de análise

- Análise livre, PGN colado/por arquivo e Estudos recebem classificações no destino, lista de lances e explicações do treinador selecionado.
- Pós-partida e análise avançada mostram as mesmas categorias do MIND; Context Studio acompanha a posição selecionada, inclusive na prévia do tabuleiro.
- Análise progressiva prioriza o lance selecionado, cancela respostas antigas e não cria partidas artificiais nem modifica rating.
- Nome Capivarada ?? para a categoria objetiva `blunder`; Brilhante !! e Super brilhante !!! preservam os detectores existentes. Revisões em cache recebem o nome atualizado sem apagar a evidência anterior.
- PGN original preservado na exportação da linha original, com comentários e NAGs; análise/importação Chess960 usa o destino real do rei.
- Testes de cobertura das telas integrados à qualificação instalada. Publicação inicial em Testes; Oficial permanece condicionado à aprovação.

# 6.1.11 · classificações visuais na revisão

- Ícones fornecidos pelo proprietário no tabuleiro, cartão do treinador, lista e resumo, com classificação central e animação sincronizada à chegada.
- Convenção ! azul, !! turquesa e !!! rosa; detector Super brilhante conservador com árvore legal, comparação de alternativas e limites documentados.
- Teoria confirmada por transição do catálogo local, distinta de simples reconhecimento de posição.
- Variantes neutras dentro da revisão com análise própria, múltiplas continuações e partida original preservada.
- Preferências de exibição/movimento e proteção de respostas socráticas; PGN original e suas anotações separados da avaliação do motor.
- Rodada automatizada ampliada com oráculo independente e verificações nativas. Publicação inicial em Testes, sem promoção automática para Oficial.

# AUREA 6.0

- Aurea Design System, identidade escura/dourada e fonte editorial local.
- Dez entradas principais com hubs, faixa contextual e pesquisa ampliada.
- Dashboard com rating por período, indicadores com denominadores separados,
  desafio diário real sem registrar tentativa, atividades e treinador selecionado.
- Quatro temas, quatro temas adicionais de tabuleiro, prévias e preferências.
- Bots com busca, filtros, apresentação compacta/detalhada e favoritos.
- Metas opcionais, calendário de atividades com registros e avatar local.
- Revisão rápida, guiada e avançada compartilhando as mesmas evidências MIND.
- Símbolo do cavalo preservado e ícone Windows em sete tamanhos.
- Banco e identificador anteriores preservados; nenhuma tabela pessoal substituída.
- Recuperação de partidas, fila de movimentos, relógios e áudio FLOW mantidos.

# FLOW 5.2

- Context Motion Engine compartilhado, fila por meio-lance e conclusão real de animação.
- Drag mantém a peça solta durante HTTP; identidade das casas, peças, jogadores e lista de lances preservada.
- Capturas, roques/Chess960, promoção, revisão, estudos e problemas usam o mesmo ciclo de apresentação.
- Context Resonance 2.0 com PCM original, cache, canais e eventos de chegada; pacote anterior preservado.
- Ritmo sem relógio, estados honestos de cálculo/preparação e cancelamento de buscas obsoletas.
- Preferências rápidas, prévia interativa, frequência de diálogo e reconhecimento local opcional.
- Política explícita de apresentação instantânea em partidas cronometradas, sem ajustes ocultos nos relógios.

# Alterações

## 5.1.1 — conclusão funcional MIND

- Dicas visuais em seis níveis com assistência/revelação persistidas; layout opcional e restauração exata da ordem padrão.
- Semântica estratégica com testemunhas legais, relatórios por fase/cor, referências de abertura e categorias especiais com provas delimitadas.
- Didática adaptativa, Creator ampliado, currículo 7/30 dias, Journey/diário e sessões explicitamente assistidas.
- Nove expressões por personagem, preservando a arte original.
- Voz Rust/SAPI com PCM e marcadores UTF-16; pausa/retomar, demonstração narrada e Studio WebM com legendas.
- Orçamento global de cálculo, integração Ollama testada com modelo real e correção do pool HTTP sob carga.
- Coletor MultiPV mantém o último conjunto completo de raízes distintas, sem fabricar comparações a partir de evidência incompleta.
- Correção de nomes ausentes no PGN, transcrição antiga após navegação e espaçamento dos controles de ajuda.
- Identificador ALIVE, formato dos dados e migrações com backup preservados.

## 5.1.0 — MIND Desktop Edition

- Revisão dedicada com Context Coach 3.0, progressiva e persistente, para ambos os jogadores.
- Evidências de posição, semântica, WDL, classificação contextual e documentação da precisão própria.
- Doze treinadores originais, atlas ilustrado, favoritos, seleção e perfis personalizados.
- Threat Vision, Move Consequences, Second Chance, Why Not, Debate selecionável, Thinking Mirror e investigação por casa.
- Coach Memory, exercícios pessoais, tentativas/dicas, repetição espaçada, planos e vínculos com Estudos/Blind/Multiverse.
- Vozes locais opcionais e reprodução guiada; recuperação de fatos por pergunta e seleção validada por Ollama opcional.
- Backup aditivo de SQLite, preservação do esquema ALIVE e compatibilidade de instalação/perfil.
- Correção de roundtrip de números flutuantes no JSON, preservando exatamente o prazo de sessões de problemas.
- Testes adversariais de semântica, modelo local, persistência, importação/exportação, UI, WebView2 e desempenho.
- Instalador completo com WebView2 oficial incluído, evitando download dessa dependência durante a instalação em Windows limpo.
- Correção da contagem de trabalhos concluídos, permitindo backup/restauração e reinício de revisão cancelada; preservação de metadados PGN e correção factual de en passant.

Os limites de cada área estão em FEATURE_MATRIX.md e KNOWN_ISSUES.md. A versão pública 5.0 e seus artefatos históricos permanecem separados desta atualização.

## 6.1.1 — refinamento incremental (candidato em validação)

- Família original Entalhe com doze SVGs, mantendo os três conjuntos anteriores.
- Mesas Áurea, Biblioteca, Observatório e Clube, com prévia e aplicação atômica.
- Combinações pessoais nas preferências atuais; salvar, renomear e remover.
- Caráter Preciso/Tátil/Expressivo no FLOW atual; preferência de chegada reavaliada após mudanças durante o lance.
- Prévia independente de promoção e cancelamento de áudio limitado à prévia.
- Exercícios pessoais podem começar antes da decisão real, em ramificação assistida.
- Mistério recebe sete referências variadas ao banco atual; alternativas usam MIND.
- Cinco suítes adicionais integradas à qualificação instalada, sem remover as oito provas anteriores. Oficial continua dependendo da aprovação do proprietário.

## 6.1.2 — feedback e retentativa na mesma posição

- Lance inferior explica a consequência e mantém o problema aberto, sem oferecer avanço após o erro.
- Combinações preservam os lances corretos e a resposta adversária; somente o lance inadequado retorna.
- Decisões contextualizadas permitem nova tentativa na mesma posição, com análise adicional explícita se a busca for inconclusiva.
- Primeira pontuação preservada uma vez; repetição e conclusão assistida não geram novas penalidades nem vitórias com rating.
- Retomada de tentativas antigas, cache de feedback e recuperação após resposta HTTP perdida preservam o progresso.
- Nove grupos de regressão e caso nativo WebView2 integrados à homologação existente. Dados e pacote de áudio preservados. Detalhes em `docs/PUZZLE_RETRY.md`.

## 6.1.3 — treinador visual nos problemas

- Treinador padrão identificado na abertura, com escolha persistente e troca dentro do problema.
- Explicações com nomes completos das peças, sem exigir que o iniciante saiba SAN.
- Demonstração da tentativa e da resposta adversária no tabuleiro, com setas, captura e animação FLOW.
- Controles de pausa, etapas, reprodução e retorno à mesma tentativa, preservando os lances corretos.
- Apresentação automática opcional sem relógio; em treino cronometrado, o relógio continua e a demonstração é manual.
- Feedback da 6.1.2 atualizado sem nova pontuação. Nove grupos de testes visuais e caso nativo adicionados à homologação existente. Dados e áudio preservados. Detalhes em `docs/PUZZLE_COACH.md`.

## 6.1.4 — demonstração no ritmo do jogador

- Cada lance do treinador avança somente ao clicar em Próximo, com explicação da etapa atual.
- A última posição aguarda Voltar à minha tentativa; nenhum temporizador executa lances ou fecha a orientação.
- A abertura automática opcional continua disponível, com a reprodução sempre manual.
- Testes visuais e WebView2 verificam espera por clique e preservação do prefixo correto, pontuação e dados. Publicação primeiro em Testes.

## 6.1.5 — pacotes de som fornecidos pelo proprietário

- Padrão, Metal e Mármore nas configurações completas e rápidas, com escolha persistente e suporte às combinações de mesa.
- Nove efeitos por pacote, distinguindo lance próprio e adversário e mantendo os arquivos MP3 originais.
- Reprodução PCM em cache com carregamento local por pacote, sem dependência de codec MP3; volume, silêncio e cancelamento mantidos.
- Oito grupos de testes de áudio e prova WebView2 integrados à homologação existente. Dados e escolhas anteriores preservados. Detalhes em docs/SOUND_PACKS.md.

# AUREA 6.1.6 — espera, revisão sonora e pontuação fixa

- Bots aguardam 1–2 segundos após o cálculo, inclusive com relógio e preferências antigas; o jogador responde sem espera adicional.
- Apenas nove efeitos por pacote Padrão, Metal e Mármore; removidos alertas e ambientes extras.
- Revisão com treinador e saltos na lista usam os mesmos sons dos lances.
- Primeiro erro: −10; primeira ajuda antes de erro: −15. Uma penalidade por problema, sem ganho ao concluir com ajuda.
- Nota e marcador persistidos atomicamente; prefixo correto, dados e preferências visuais preservados.
- Nova suíte de oito grupos inclui os 32 bots, relógio, revisão sonora, falha de gravação e requisições simultâneas.
