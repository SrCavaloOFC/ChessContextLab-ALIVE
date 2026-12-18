# Arquitetura da ALIVE

## Execução e dados

`iniciar.bat` chama `preparar.py` e `server.py` por `runtime/python.exe` com a gravação de bytecode desligada. O servidor HTTP local restringe Host, origem, pedidos de alteração, tamanhos e recursos. A política de conteúdo libera imagens locais ou de dados para rasterizar as peças do Studio. Nenhum CDN participa. `training.Trainer` coordena o domínio. `lab.Workbench` oferece análise livre e PGN. `progression.Progress` mantém perfil, cópias e estatísticas. As novas operações passam por `experience.request` na mesma trava de aplicação e transação SQLite. A assistência fica indisponível durante partida ativa.

A partida fica em `sessions.body`. O resumo menor filtra o histórico. Um lance inclui ID e revisão. O servidor reconstitui a FEN inicial e a sequência UCI, valida a jogada, registra SAN, captura e tempo, devolve o estado e, quando necessário, agenda a resposta. O trabalhador da partida compara ID, revisão, encerramento e relógio antes de gravar. Uma bolsa de estado global no navegador conserva a integração com os scripts 4.0. Os contadores de navegação, painel, estudo e tentativas protegem as principais respostas atrasadas. O navegador não é uma fronteira contra o proprietário do computador.

## Interface

- `surface.js` cria botões por coordenada. Uma rotação muda a ordem dos mesmos nós. Só peças alteradas entram na reconciliação. Há reutilização quando a origem de um símbolo é única. As casas continuam sendo verificadas para marcações, teclado e xeque. Um clone transitório faz a saída da captura.
- `resonance.js` sintetiza as notas e mantém um compressor por contexto, reduz repetições e interrompe ambientes ao sair. `boardfx.js` concentra preferências, marcas e relógios. `app.js` controla jogo, revisão e modais legados.
- `portal.js` e `experience.js` ligam navegação, resultado, perfil e Coach. `alive.js` reúne as rotas novas, integração dos estudos, Arena, exercícios e máscara visual. `studio.js` compõe posições reais em canvas, exporta imagens e codifica GIF com paleta e LZW. A opção WebM depende do navegador.
- `study.js` cuida de problemas, estudo e edição. `art.js` continua sendo a fonte dos desenhos. O Studio gera as imagens a partir desses SVGs locais.

## Concorrência

O processo da partida continua atendendo as operações interativas permitidas fora do jogo. `review_queue.ReviewQueue` usa outro `EngineManager` preguiçoso e um trabalhador. Aceita 24 tarefas em espera com ordenação por prioridade e chegada. Reanálise explícita tem prioridade 0, revisão automática 1 e mesa entre bots 2. A ordem vale para a próxima tarefa, sem preempção de busca em curso. A configuração da tarefa guarda caminho do motor, tabelas e limites. Revisões usam até quatro threads e 512 MB de hash. A capacidade física do computador pode exigir valores menores. As mesas automáticas usam um thread, 32 MB e busca curta.

A revisão captura versão da sessão e um identificador próprio. O comando de cancelamento usa o identificador recebido. Antes de persistir, o trabalhador confere tarefa, versão, parada e cancelamento. Uma análise bem-sucedida preserva a anterior em `reviews`. Em fila cheia, o resultado da partida fica salvo e o histórico permite tentar de novo. A fila é volátil. Ao fechar, o servidor solicita cancelamentos e espera os trabalhadores. O motor de revisão pode permanecer carregado em repouso. A calibração é externa a essa fila e inicia o próprio processo.

## Persistência e integridade

- `data/library.sqlite3` indexa PGNs e `data/tactics.sqlite3` mantém os problemas. A fonte permanece nas coleções. `data/training.sqlite3` mantém as sessões, análises, perfil, repertório e tentativas. O assistente lê a origem em modo somente leitura e usa cópias SQLite para um destino vazio. As versões 3 e 4 passam por verificação e backup antes da atualização. O script de esquema tem transação explícita. O processo completo envolve mais de um arquivo e requer o backup para recuperação.
- No esquema 5, `events5` guarda respostas, `study_review` vincula exercício, passo, vencimento e estado. `branches` liga uma nova sessão à sessão de origem e ao índice do meio-lance anterior à bifurcação. `cups` mantém regulamento, pares, lances e resultados em JSON. `notebooks` registra nome, posição inicial, linha, nota e marcações. Preferências e perguntas temporárias usam chaves em `kv`.
- `journey.py` agrega tentativas e evidências sem manter um placar incompatível com versões antigas. `arena.py` registra o resultado humano junto da sessão e grava cada meio-lance automático. A tabela é derivada das partidas. `multiverse.py` reconecta o caminho de cada ramo e verifica a FEN na exportação. `discovery.py` valida o identificador descartável antes de aceitar uma resposta.
- O backup cobre bancos e jogos. As exclusões de dados pessoais, caches e motores extraídos na distribuição estão documentadas em `AUDITORIA.md`. A política atual admite uma pergunta pendente por categoria no perfil. Duas abas simultâneas podem invalidar a tentativa anterior.

## Diagnóstico

Reproduza primeiro em uma pasta temporária com as coleções fornecidas. Os testes usam perfis descartáveis. O identificador de uma sessão e o campo de revisão devem ser guardados ao testar atualizações concorrentes. Mantenha a validação de lance no servidor, inclusive em jogos por notação. A documentação histórica da 4.0 fica registrada no changelog, nas auditorias e nas capturas originais.
