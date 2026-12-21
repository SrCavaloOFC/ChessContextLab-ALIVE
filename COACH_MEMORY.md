# Coach Memory e dados locais

A extensão MIND mantém `mind_schema=1` separadamente do `PRAGMA user_version=5` legado. Tabelas: mind_reviews, mind_cache, mind_visits, mind_notes, mind_attempts, mind_exercises, mind_custom_coaches, mind_plans e mind_hints. Perfis Python MIND anteriores com esquema 1 recebem as extensões ausentes após novo backup. Esquemas desconhecidos são recusados.

Uma revisão é persistida a cada evidência e refinamento. Fechar durante a busca preserva a parte já calculada; a próxima abertura a identifica como interrompida. Reanalisar cria outra revisão e conserva a anterior. O cache diferencia versão das regras, binário real do motor por SHA-256, configuração, raiz, histórico completo, variante, FEN e arquivos de tabelas por tamanho/data. Não reutiliza apenas uma representação parcial do tabuleiro.

A memória escolhe a revisão mais recente de cada partida, evitando contar reanálises como novas partidas. Padrões pessoais usam apenas lances da cor registrada do jogador em partidas não locais. Importações, jogos locais e sessões educacionais assistidas não atribuem desempenho próprio a uma pessoa. As ocorrências possuem links para partida e lance. Associação entre um conceito e um erro não prova causalidade.

Erros/erros graves do jogador geram exercícios automaticamente ao concluir a revisão. Também é possível criar um exercício explicitamente de qualquer lance. Tentativas guardam movimento, data, assistência e resultado. Agenda de repetição: 1, 3, 7, 14 e 30 dias; erros ou assistência reiniciam o intervalo; uma tentativa aceita sem ajuda ou revelação registrada pode avançar um estágio. Isso não comprova independência. Estado inconclusivo preserva o estágio anterior. Nenhuma tentativa aumenta rating competitivo.

Meu aprendizado mostra sessões, treinadores utilizados, exercícios, anotações, favoritos e planos. A amostra pode ser filtrada por quantidade e janela de dias. Planos de 5/10/20/30/60 minutos priorizam o conceito mais frequente e posições reais correspondentes. Amostras abaixo de cinco partidas são marcadas limitadas; não se alega evolução estatisticamente significativa.

Limpar memória remove visitas/tentativas/dicas/exercícios/planos e define uma data de corte para os padrões. Partidas, revisões e anotações são conservadas. O backup ZIP existente na área Perfil inclui o banco completo e permite restaurar os dados numa próxima abertura. A exportação JSON de aprendizado é para inspeção; não existe importação parcial desse JSON como evidência confiável.

Dicas guardam nível máximo, interações e revelação mesmo sem tentativa submetida. Demonstração e revelação explícita também contam como exposição. Planos de 7/30 dias e duração personalizada vinculam resultados verificáveis a Estudos, Blind, Academia e posições pessoais; reflexão é registro voluntário, não prova de acerto. Journey mantém os dez nós anteriores e separa contagens de atividades, perguntas e diário.
