# Continuação MIND → FLOW

Base congelada: commit a97aa4d (MIND 5.1.0). ZIP portátil recebido: SHA-256 b926e0b3afec8c67a15c4bbc1e0c1f39c7d16d4801a840b3dc9c15711e45446b; 201 arquivos, CRC e manifesto conferidos em 20/12/2026. O ZIP é uma distribuição compilada. Os fontes completos correspondentes estão no Git e no pacote de fontes 5.1; não foi necessário reconstruir Rust por inferência.

Regressão inicial nesta branch: 37 testes Rust e 19 grupos MIND aprovados, incluindo UI, Stockfish, SQLite, Syzygy e oráculo independente (quatro posições/quatorze variantes). Perfis isolados; perfil pessoal e pacotes 5.1 preservados.

## Ordem autorizada

1. Concluir os recursos parciais/pendentes MIND e sua validação.
2. Registrar checkpoint funcional e homologar a distribuição MIND concluída.
3. Aplicar FLOW 5.2 sobre esse checkpoint, seguindo as correções de sincronização antes dos efeitos.
4. Regressão, Windows/WebView2, instalação/upgrade e pacotes finais FLOW.

## Auditoria inicial MIND

| Prioridade | Achado confirmado no código / matriz | Tratamento |
|---|---|---|
| P1 | Semântica não cobre todos os motivos; nenhuma classe especial responsável | Detectores com premissas, demonstrações legais e contraexemplos; limites explícitos |
| P1 | Todos os treinadores usam essencialmente o mesmo algoritmo de ordenação | Estratégias didáticas e perguntas verificáveis por personagem |
| P1 | Rigor do Creator é salvo, mas não altera a explicação | Tornar ajustes operacionais e testar diferenças sem alterar avaliações objetivas |
| P1 | Planos limitados a minutos e frequência bruta de conceitos | Currículos 7/30 dias, execução persistente e comparações com denominadores |
| P1 | Partida ativa bloqueia inclusive treino educacional solicitado | Sessão explicitamente educacional, marcação de assistência e exclusão de estatísticas competitivas |
| P2 | Dicas e modo socrático incompletos; integração profunda pendente | Perguntas e demonstrações derivadas de evidências; vínculos reais com módulos existentes |
| P2 | Voz, acessibilidade, expressões e modelo real sem validação completa | Implementar e registrar validação observada, sem resultados fictícios |
| P2 | Não há orçamento global de recursos | Coordenar buscas, processos e modelos com limites de hardware |
| Externa | Certificado público indisponível após recusa SignPath | Não simular assinatura pública; manter situação documentada |

## Auditoria FLOW recebida

Os problemas A–G do documento FLOW são hipóteses de partida até reprodução funcional no aplicativo: pendingReply/105 ms, restauração prematura do drag, áudio de duas jogadas, reconstrução de painéis, mecanismos divergentes de animação, áudio e diálogo. Não foram convertidos automaticamente em bugs confirmados. A implementação FLOW começa depois do checkpoint MIND.

O grafo cobre os módulos Rust; os arquivos de interface serão lidos diretamente, pois a indexação atual não cobre todos os JavaScript estáticos. Nenhuma funcionalidade será marcada concluída apenas por existir código.

## Checkpoint de desenvolvimento — MIND 5.1.1

Ainda não é uma distribuição final. FLOW não começou. O número 5.1.1 identifica o checkpoint MIND e impede reempacotar o instalador 5.1.0 com recursos novos por engano.

- 50 testes Rust passaram (37 existentes e 13 adicionais), incluindo migração incompleta, princípios de contagem longitudinal e ajustes didáticos.
- Os 19 grupos MIND existentes passaram após a extensão de semântica e interface. Um seletor do teste foi refinado para abrir somente o disclosure externo do Creator, agora que há um disclosure interno de especialidades.
- 18 posições autorais de motivos e 22 lances passaram no oráculo python-chess.
- Seis casos de finais passaram no backend e no leitor Syzygy independente: zugzwang nas duas perspectivas, relógio não zerado, bispo errado, contraexemplo de bispo correto e cor espelhada. Ausência de tabelas não produz certeza artificial.
- Nove grupos novos de aprendizado e cinco de interface Chrome passaram: currículos, Academia repetida, reflexões, datas ISO, amostras por data de partida, Creator, escolha automática, perguntas, Blind, Second Chance, Estudos, navegação filtrada e responsividade 390px. Capturas e JSON em reports/.
- Houve um timeout isolado no evento global load do Chrome. O teste agora espera DOMContentLoaded e prontidão explícita do aplicativo, registra requisições pendentes/falhas e exige recursos estáticos sem falhas. A repetição funcional passou; não foi atribuída uma causa sem evidências.

Novos módulos: mind_patterns, mind_strategy, mind_endgames, mind_pedagogy, mind_learning e mind_curriculum. A interface mantém os componentes existentes e acrescenta mind-teaching.js / mind-learning.js. O runner ccl-alive-server-test acelera integração Rust/Chrome, mas não substitui homologação nativa Tauri/WebView2.

As pendências da matriz ainda não estão todas encerradas: categorias especiais e diagnóstico estratégico, expressões, narração/sincronização, modelo real, sessões educacionais e orçamento global, integrações mais profundas e validação nativa completa. Uma base de nomes de aberturas CC0 foi obtida e validada (3.865 posições), ainda em integração no classificador. Nenhum novo instalador foi gerado.

## Aberturas, categorias contextuais e diagnóstico de carregamento

- Índice CC0 integrado ao binário: reconhecimento por posição legal, incluindo transposições; Chess960 não recebe nome teórico por coincidência. A referência não muda a classificação de qualidade.
- Categorias contextuais com critérios próprios: oportunidade perdida e vitória desperdiçada continuam diagnósticos de busca com profundidade/limites expostos. Brilhante exige uma árvore legal completa de sacrifício com mate em três meios-lances; defesa extraordinária exige que todas as outras respostas ao xeque permitam mate em um. Não são medidas de dificuldade humana nem detectores universais.
- Comparação das passagens rápida/refinada não inventa estabilidade quando o orçamento é igual. Empate reclamável por terceira repetição é identificado também em posições não terminais. Jogos assistidos não alimentam a geração automática de erros pessoais.
- Quatro casos de classificação passaram no backend e em um oráculo python-chess independente, incluindo sacrifício espelhado e contraexemplo sem peça de mate. Dois grupos adicionais verificam abertura e repetição.
- O timeout de carregamento foi reproduzido sob sessões simultâneas: solicitações de art.js/mind-learning.css não chegavam ao handler, embora as outras respostas completassem em menos de 1 ms. Foi identificada uma reserva incorreta de workers no pool tiny_http 0.12.0: conexões na fila podiam reutilizar a mesma contagem de workers ainda não acordados, deixando conexões presas atrás de sockets persistentes. O teste determinístico em tests/http_pool.rs falhou antes e passou após corrigir a condição de despacho.
- A dependência fixada foi preservada em vendor/tiny_http com patch mínimo e licenças. Primeiro teste de estresse após a correção: 30 aberturas completas em três processos novos passaram, simultaneamente aos testes de aprendizado. A medição é Chrome/headless, não WebView2 nativo. Mais validação será incluída na homologação.
- Compilar o runner enquanto um teste o executa causa bloqueio de arquivo no Windows. A compilação que falhou nessas condições não foi contada como validação: os testes de compilação e execução desse mesmo binário precisam ser sequenciais.

Após a correção HTTP, 55 testes Rust passaram (31 alive + 15 core + 7 native_flow + 1 security + 1 pool). São testes de lógica/processo, sem equivalência automática à homologação visual Tauri.

## Sessões assistidas, Jornada e recursos globais (em validação)

Sessão education é individual contra bot, marcada assistida desde a criação; não recebe relógio competitivo, Arena ou modo humano. Perguntas, checklist e seis níveis de ajuda usam a posição e a revisão atual, registram solicitações e rejeitam revisões/tokens antigos. A demonstração é separada da partida. Desfazer/reiniciar preserva contadores. Performance competitiva e amostra longitudinal excluem assistência. Nove grupos de backend/Chrome passaram, além de dezesseis meios-lances de demonstração conferidos por python-chess.

Jornada conserva dez nós existentes e acrescenta contagens MIND separadas: atividades verificadas, reflexões pessoais, Second Chance, perguntas, sessões assistidas e diário com links de posição. Desafio diário usa posição real de revisão ou aula existente quando não há revisão; guarda atribuição e resultados do dia, sem prêmio competitivo ou domínio presumido. Se uma reanálise nova ainda não alcançou o lance, uma testemunha anterior das mesmas regras e da mesma posição pode ser usada e é identificada. Seis grupos de integração/Jornada Chrome passaram. O primeiro teste acessava a anotação antes de a revisão carregar; foi ajustado para aguardar o controle pronto. Outro teste revelou indisponibilidade real do desafio durante reanálise: corrigida com a recuperação explícita da evidência anterior, não com espera sob mutex.

Orçamento por processo do aplicativo em crates/chess-core/src/budget.rs: limite agregado de threads em cálculo, prioridade FIFO por categoria (jogo antes de background), espera cancelável, quantidade de motores e hash por instância para limitar o hash agregado. RAM física/disponível é consultada no Windows; o limite não é uma cota de RSS e não controla aplicativos externos. Cada evidência registra threads/hash/espera realmente usados. Solicitações de configurações antigas continuam aceitas e são limitadas na execução, sem apagar a preferência. Busca que falha encerra o subprocesso antes de liberar a reserva. Ollama compartilha a reserva de CPU e segue com uma chamada, contexto limitado e descarregamento solicitado. 59 testes Rust passaram (31 alive, 19 core, 7 native_flow, 1 security, 1 HTTP pool); faltam estresse integrado do orçamento e validação do modelo real.

Os perfis temporários de 34 testes foram movidos, preservados, para E:\ChessContextLab-MIND-Completion-Test-Profiles após conferir os caminhos e ausência de junctions. Novos testes usam dist/.test-profiles (ou CCL_TEST_PROFILE_ROOT), evitando consumir o volume C:. Não são os perfis pessoais do aplicativo.

Expressões: original preservado; variantes focused/explaining/concerned geradas e inspecionadas, outras cinco ainda em geração. Integração final e teste de todas as expressões pendentes. Teste real opcional de IA em preparação com Ollama portátil0.40.25 (arquivo oficial SHA256 200af8fb0c11526e1f35fff6302edd18908e571da77d30a228eeed49a73b0ec1) e Qwen2.5:0.5b-instruct Apache2.0; nada disso é runtime obrigatório ou parte já homologada.

Continuam pendentes: narração/sincronização/exportação Studio, conclusão de semântica estratégica/relatórios e matriz completa, modelo real e acessibilidade/QA nativa/instaladores. FLOW ainda não começou.

As oito variações dos retratos foram concluídas, copiadas ao projeto e inspecionadas. O teste de grade verifica 108 retratos, nove estados, alinhamento, texto acessível, carregamento local e SHA do original congelado; passou no Chrome. Proveniência e prompts: COACH_ART_PROVENANCE.md. A primeira espera do teste tentava exigir visibilidade do fieldset dentro de um disclosure fechado; passou a aguardar sua existência, coerente com o estado da tela.
