# Continuação MIND → FLOW

Estado atual em 21/12/2026: MIND 5.1.1 concluído e preservado; FLOW 5.2 implementado sobre esse checkpoint. Passaram 70 testes Rust, voz explícita, 18 suítes de regressão, 15/8/7/15 grupos FLOW, release nativo, usuário padrão e Sandbox offline limpo/upgrade 5.1.1→5.2. O Studio nativo exportou vídeo com áudio validado separadamente. A documentação final e os recibos vinculados ao instalador estão em FLOW_DELIVERY_REPORT.md e FLOW-QUALIFICATION.json. As seções seguintes são um diário histórico: suas pendências descrevem cada etapa daquela data.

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
- Nove grupos novos de aprendizado e cinco de interface Chrome passaram: currículos, Academia repetida, reflexões, datas ISO, amostras por data de partida, Creator, escolha automática, perguntas, Blind, Second Chance, Estudos, navegação filtrada e responsividade 390 px. Capturas e JSON em reports/.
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

Expressões: original preservado; variantes focused/explaining/concerned geradas e inspecionadas, outras cinco ainda em geração. Integração final e teste de todas as expressões pendentes. Teste real opcional de IA em preparação com Ollama portátil0.40.25 (arquivo oficial SHA256 200af8fb0c11526e1f35fff6302edd18908e571da77d30a228eeed49a73b0ec1) e Qwen 2.5:0.5b-instruct Apache2.0; nada disso é runtime obrigatório ou parte já homologada.

Continuam pendentes: narração/sincronização/exportação Studio, conclusão de semântica estratégica/relatórios e matriz completa, modelo real e acessibilidade/QA nativa/instaladores. FLOW ainda não começou.

As oito variações dos retratos foram concluídas, copiadas ao projeto e inspecionadas. O teste de grade verifica 108 retratos, nove estados, alinhamento, texto acessível, carregamento local e SHA do original congelado; passou no Chrome. Proveniência e prompts: COACH_ART_PROVENANCE.md. A primeira espera do teste tentava exigir visibilidade do fieldset dentro de um disclosure fechado; passou a aguardar sua existência, coerente com o estado da tela.

## Modelo real e estresse de motores

IA local agora recebe contexto limitado com PGN até a posição selecionada, personalidade/nível e dados legais; JSON Schema restringe FEN e IDs fornecidos, além da validação própria. Seis grupos reais passaram com Ollama 0.40.25/Qwen 2.5:0.5b-instruct em CPU; detalhes, digest, fontes e limites em LOCAL_AI_GUIDE.md. A resposta permanece composição factual verificada, sem texto inventado do modelo. Runtime/modelo ficam isolados no E:, não são incluídos no aplicativo, e os processos do teste foram encerrados.

Estresse real do orçamento passou: quatro instâncias Stockfish configuradas até o teto de2048MBhash, recusa da quinta, cancelamento enquanto aguardava CPU, três buscas MultiPV legais com até sete threads agregadas neste hardware e liberação completa de processos/hash/CPU/fila. A espera medida das buscas foi29/584/1139ms. O relatório é reports/mind-resource-budget.json; não mede teto deRSS. Total de testes Rust agora61 (32alive +19core +7native_flow +1budgetprocess +1HTTPpool +1security). O backend foi recompilado para o modelo real; alterações posteriores de validação tiveram teste unitário, e a próxima recompilação consolidará essa refatoração sem mudança de contrato.

## Narração nativa e Studio em validação

Rust agora gera PCM16 e marcações nativas de palavras/frases via Windows SAPI TTSEngine, sem microfone, saída de dispositivo ou mudança do volume do Windows. Cache no próprio perfil e guardas de partida ativa; prévia educacional exige o identificador correto. Web Audio sincroniza texto, pausa/retomar e casa mencionada. Reprodução guiada espera a conclusão real, substituindo o avanço forçado de 45 s. Variantes usam posições e lances legais do servidor e permanecem fora do histórico.

Sete grupos de narração passaram em Chrome e API, incluindo amostra Creator após cancelar uma fala. Essa sequência revelou uma corrida real: o servidor ainda sintetizava o clipe cancelado e recusava a próxima amostra como ocupada. A fila da interface agora espera a resposta e descarta pedidos antigos, sem sobrepor vozes. O primeiro timeout de UI apenas esperava visibilidade de um status intencionalmente vazio; o teste foi corrigido para aguardar sua existência.

Studio narrado passou quatro grupos iniciais: demonstração com posição/destaque corretos, intervalo inválido/formatos anteriores, WebM com áudio real decodificado e cancelamento/histórico intacto. Exportação de 20,23 s gerou áudio decodificável, não silencioso, VP8/Opus e posição final correta. Renderização foi limitada ao alvo de 24 fps para evitar redesenhos redundantes; repetição passou com 457 redesenhos em 20,27 s. Esses números não comprovam FPS do arquivo/Windows. Nova conferência independente de vídeo/quadro em execução. Sem audição física ou WebView2 novos ainda.

A regressão MIND passou os 16 primeiros grupos e chegou ao Creator, onde um seletor antigo clicava o primeiro botão do formulário, agora a prévia de voz, em vez de Criar. O seletor foi corrigido para o submit primário; a regressão completa precisa repetir. A lógica do Creator também passou a selecionar explicitamente o botão primário ao inserir seus campos avançados. NARRATION_GUIDE.md documenta os controles e limites. Matriz/limites foram atualizados para não repetir pendências já implementadas nem atribuir homologação 5.1.0 ao código 5.1.1.

A repetição da regressão MIND concluiu os19grupos e o oráculo independente de4posições/14PVs, incluindo backup/restauração e Creator após refinar o seletor do submit. A suíte Rust completa passou63testes; o teste explícito de voz nativa também passou. Um comando desse teste apontou o relatório para caminho relativo ao pacote e falhou ao escrever o JSON; repetido com caminho absoluto, passou. Não foi tratado como defeito de síntese.

Nova validação Studio passou com decodificação independente tanto de áudio quanto de vídeo960×960 e quadro extraído para inspeção. O elemento de vídeo de verificação fica numa página separada, mantendo a CSP do aplicativo intacta. A inspeção revelou duplicação deh4na legenda: o motor emite múltiplos eventos ao pronunciar uma casa. Corrigido: texto exibido vem dos tokens originais, eventos servem somente para o tempo. Nova exportação e quadro foram conferidos sem repetição. A narração de7grupos também passou novamente com acentos e emoji, validando os índicesUTF-16. Ainda sem homologação física/WebView2 desta integração ou novo instalador. Evidência compacta: reports/mind-completion-checkpoint.json.

## Estratégia e relatório contextual — regras mind-evidence-6

Acrescentados critérios explícitos para casa fraca estrutural, troca local favorável, simplificação e prevenção de mate imediato. Não inferem intenção nem vitória/segurança a longo prazo. A prevenção usa um contrafactual de vez identificado, nunca um passe inserido na partida. Dezoito posições com cores espelhadas passaram no teste Rust e no oráculo independente: 26 meios-lances legais, saldo material, estrutura de peões e todos os mates imediatos. SEMANTIC_ENGINE.md atualizado.

Move Consequences agora mostra contexto estratégico e redução geométrica de defensoras de peças inalteradas, sem chamar isso de material perdido. Mate/terminal não entram em média de centipawns mesmo quando um campo cp residual aparece no objeto. Relatório contextual acrescenta fase/cor/denominadores, classificação/precisão/perda, abertura, final exato versus busca, defesa em xeque, oportunidades, conversão pelo resultado, mudanças de expectativa e recomendações com fontes reais. Associação não é causa; índices não são Elo humano.

Cinco grupos API/Chrome passaram: contagem, fontes, Syzygy com/sem tabelas na mesma posição, links/exportação JSON e 390 px/ocultação socrática/histórico preservado. O teste inicialmente abria a revisão com perfil padrão diferente e comparava o relatório parcial novo ao final anterior; ajustado para perfil explícito e espera de conclusão. Um fixture de consequência usou por engano a mesma melhor jogada para os dois lados, rejeitada como ilegal; corrigido com resposta legal do adversário. 37 testes alive passaram; suíte workspace atual em repetição. Regressão geral e QA nativa ainda pendentes após esta etapa.

A suíte workspace atual concluiu 66 testes, com 1 teste de voz nativa ignorado por padrão (a qualificação explícita da etapa anterior foi preservada). Checkpoint por regras/sourcehash: reports/mind-strategy-report-checkpoint.json.

## Dicas visuais, organização e evidência MultiPV — regras mind-evidence-7

Dicas da revisão têm seis payloads distintos e marcadores reais: pergunta, conceito, região de 16 casas, peça, miniatura da resposta após o lance original, solução/PV antes do lance. Estado aditivo mind_hints guarda máximo, interações e revelação sem precisar enviar tentativa; extensão ausente é reparada após backup. Não apaga jogos/anotações nem muda PRAGMA user_version 5. Demonstração e revelação explícita contam como exposição; a tentativa reconsulta o estado ao terminar a busca, não aceita zerar assistência e não se declara independência comprovada. Memória e Jornada expõem contagens; limpar memória as remove explicitamente.

Sete grupos API/Chrome e oráculo independente passaram: controles visuais, limites de revelação, persistência/reabertura, cadeias antigas, guardas, tentativas, limpeza e integridade. O oráculo inicialmente comparou en passant sempre registrado com a representação legal do aplicativo; a única diferença era e3 não capturável. Normalizada essa notação, três meios-lances legais de demonstração passaram. Uma expectativa de avanço da agenda foi ajustada: tentativa inconclusiva corretamente preserva o passo anterior.

Organização opcional inclui densidade, largura lateral e posições de treinador/gráfico/relatório/detalhes. Âncoras restauram ordem exata e mantêm 64 células/handlers. Quatro grupos Chrome passaram: largura 600 px, persistência com encerramento completo, 390 px/redução de movimento e reset sem perda de dados. O teste anterior observava pref otimista, alias do objeto editado, e fechava antes da fila concluir; agora espera confirmação real. Interface distingue Salvando/Salva; a fila mescla somente as preferências de organização.

Um run concorrente do teste de dicas encontrou Busca não cobriu o lance escolhido; a execução exata não foi capturada no log opcional. Dezesseis comparações reais e 400 buscas curtas posteriores passaram antes da alteração, portanto não foi atribuída causa definitiva a partir dessa ocorrência. A inspeção encontrou uma insuficiência verificável no coletor: contar índices MultiPV não comprova raízes distintas, e um grupo parcial podia substituir o último completo. Novo coletor preserva o conjunto completo mais recente na mesma profundidade, com raízes distintas e PVs legais, sem atribuir score de PV vazia a bestmove. Dois testes determinísticos cobrem trocas parciais de índices, raiz duplicada, ausente e vazia. Sem conjunto completo, a evidência é inconclusiva. Regras 7 invalidam o cache de cálculo anterior; análises armazenadas são preservadas.

Após essa validação,69testes Rust workspace passaram (37 alive,21 core,7 native_flow,1 pool,1 budget,1 rootcoverage,1 security). Repetição simultânea pós-alteração: 400 buscas curtas reais, 16 comparações MIND e sete grupos de dicas com oráculo passaram. A regressão geral de 19 grupos passou antes desse último endurecimento e deverá repetir na homologação final. Relatórios são checkpoints de desenvolvimento; ainda não há instalador novo, audição física ou validação WebView2 desta revisão. Próximo: homologação nativa, regressões abrangentes e atualização final dos documentos/pacotes; FLOW não começou.

## Homologação nativa e regressão atual — 21/12/2026

Checkpoint dfa510a salvo. Novas repetições passaram: MIND19+oráculo4/14, API7/UI8, aprendizado14, educação9+oráculo16, Journey6, relatório5, finais6, especiais6, dicas7+oráculo3, layout4, narração7, Syzygy80/6, retratos108 e inicialização30. WebView2 real validou64casas, revisão/aprendizado, dica persistente, gravação/reset do layout e PCM SAPI decodificado (pico0,5685), sem errosJS. Janela visível/Sky UIA expôs nomes/roles; Maria iniciou, pausou e retomou; seta direita navegou e primeira dica registrou1interação. Ferramenta de áudio do sistema recusou gravação por incompatibilidade do modelo; audição física continua não verificada e o volume/mute não foi alterado.

Foram identificados e corrigidos nomes ausentes null/undefined em PGNs, transcrição antiga após navegar e controles de ajuda sem separação. Repetições afetadas passaram. Inspeção do manifesto detectou cinco fontes legadas alteradas: index.html, alive.js (hook da Jornada mantendo10nós), studio.js (evento e título), app.js/experience.js (nomes PGN).23/28 arquivos originais são idênticos; coleções/arte/fontes preservadas, manifesto histórico intocado. README/arquitetura/personalidades/memória/planos foram atualizados para refletir as implementações.

Modo --desktop-ui-test exige caminhos absolutos e perfil WebView2 separado; teste nativo oculto foi ampliado. Worker do instalador passou a informar esses caminhos e o roteiro de upgrade prepara revisão/anotação reais5.1.0, compara preferências/lances/evidências/notas e exige backup adicional. Ainda precisa execução com instalador novo. Uma tentativa de repetir cargo test --workspace durante runner de Studio encontrou bloqueio de arquivo Windows; repetir somente após encerrar o runner. Não foi registrada como teste funcional reprovado.

Repetição posterior ao encerramento do runner concluiu69testes Rust sem falhas;1teste de voz requer execução explícita. Studio Chrome concluiu4grupos: WebM com áudio/vídeo decodificados, quadro para inspeção e cancelamento. Próxima verificação: download real no WebView2 visível e build release candidato.

Exportação real pela janela Tauri gerou WebM de2.883.211bytes e JSON de detalhes em Downloads. O verificador separado confirmou bytes/EBML, origem/posiçãoFEN4/4, áudio20,22s pico0,4606 e vídeo960×960; quadro extraído foi inspecionado (captionsemduplicarh4). Relatório reports/mind-studio-native-integration.json, frame correspondente. Aplicativo e descendenteWebView2 encerraram após fechar a janela. Build release candidato em execução; instalador final ainda não qualificado.

## Instalador candidato e correção real de seleção de voz

Candidato c40a8c4676bcb3eedbf2753880e54780bcec68ce6570cf0f514da939cbf14917 (466.654.748bytes) compilou e passou API7/MIND19+oráculo/nativoWebView2 e9checks de usuário padrão. Primeiro Sandbox abortado ao C:chegar0,46GiB; cache release/build2,77GiB movido com validação de caminhos paraE e junção preservada; espaço retornou a11+GiB. Nenhum dado pessoal alterado. Reportresource-stop preserva o resultado parcial. Benchmark220noE/Sandboxconcorrente excedeu180s; mesma revisão em C:semVM concluiu41,58s, primeira evidência0,381s, consulta máxima0,733s. Alterar volume/carga não isola cada fator; timeoutguardado.

Segunda instalação limpa completou NSIS/WebView2 mas o teste nativo falhou8004503A. Diagnóstico em novo Sandbox confirmou duas vozes registradas; David falha igualmente pela API padrão SAPI, Zira geraWAV99.456bytes. Instrumentação Rust isolou falha no CreateInstance do motor David, não em revisão ou SQLite. Catálogo agora tenta inicializar a interface SAPI exportável sem falar/abrirdispositivo e separa vozes indisponíveis com motivo. Não altera registro nem preferências antigas. O teste Rust de PCM/offsets passou no Sandbox usando Zira:4,75s,PCM16,16kHz,pico21954; David registrado como indisponível. Sem pular a checagem de voz. reports/mind-sandbox-speech-diagnostics.json registra antes/padrão/depois. Novo candidato deve repetir instalação/upgrade; c40 ainda não homologado no Sandbox.

Novo instalador SHA3803b5316426549dbc4cd98c88a3bc65ff1de3f5fd79c8181f209947f0618fd7 (466.665.733bytes) passou9checksusuáriopadrão,9Sandboxlimpo comZira e12upgrade5.1.0→5.1.1. Preservoupreferências,lances,evidências,anotação/intenção ebackupadicional. O testevoz nãofoipulado. NSIS contém exef3bbd717daaffcbb6b866326c9c0bfe6bec38f5ac01153afbb59d2ad9b8ce0da; Tauri restaura marcadorNSS→UNK noarquivo do compilador, resultandoSHAde7c... . Extração/comparação integral confirmouúnica diferença nos3bytesdo marcador documentado peloSDK. PackageragorautilizaopayloadrealNSISnoportátil,nãoregravaosaída compilador. BenchmarkmedeopayloadNSSf3bb(4/40/220:1,483/8,916/41,311s), semVM,NSISconcorrente. Próximo: fecharZIPs,validarmanifestos/recibos/fontes e executarportátil.

Portátil extraído passou API7,MIND19+oráculo4/14 eWebView2 ampliado. SuíteSyzygy repetida com esseexecutável passou80posições e6grupos, referências intactas. ZIPs passaramverificadorindependenteSHA/CRC/manifestos(225arquivosportátil,411fonte). Fontes extraídos passaramCargo metadata locked/offline e69testesRust comcachecompartilhado; nãofoirebuildlimpodetodasdependências. Fechamentodocumental e reciboexterno final precedemFLOW.

## FLOW 5.2 — fechamento da homologação

A conferência do portátil reproduziu abandono confirmado durante um pedido de ajuda Blind: a ajuda persistiu, mas act ignorava a ação seguinte enquanto busy ainda era true. Renderizar os controles imediatamente no início da operação impede essa confirmação prematura. O caso determinístico com HTTP atrasado em 350 ms passou, assim como os outros 14 grupos de corridas. A regressão ALIVE com Blind, retomada e registro da ajuda passou novamente.

O harness FLOW agora espera a miniatura inicial ou uma partida ativa antes de manipular o backend diretamente. Isso impede que a criação artificial de uma partida dispute a requisição inicial do destaque, que corretamente exige ausência de partida ativa; a suíte ALIVE já usa essa prontidão. Não foi atribuída essa disputa artificial a uma falha das animações.

O instalador final SHA-256 3d73b908f0963916c6a454eee3d4ddddd48d488810d33f37f7954fdd451d6b7d passou usuário padrão (9), Sandbox offline limpo (9) e upgrade MIND 5.1.1 (11). O payload NSS c2480462a91e7b1bcb2fe242201e325a2dd596ea1f21ccc9b4907d7f240c756e é idêntico ao candidato estável usado nas 18 suítes de regressão e na conferência nativa. Após uma transferência interrompida do CDN Microsoft, o runtime completo foi validado por assinatura Microsoft e o bundle padrão Tauri foi concluído sem recompilar o candidato. Artefatos MIND 5.1.1 continuam iguais por SHA-256.
