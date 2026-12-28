# Explicações verificáveis

Cada lance possui FEN anterior/posterior, UCI, SAN, cor que jogou, fase, avaliação/WDL, profundidade, nós, tempo, PVs, material, inventário, capturas legais, fatos, classificação, confiança e consequências. As duas cores são analisadas. O resultado esportivo ou abandono não substitui a análise dos lances disponíveis.

Os treinadores ordenam fatos conforme a especialidade e selecionam 1/3/5/8 fatos para os níveis iniciante/intermediário/avançado/mestre. As explicações indicam `evidence_ids`. Intro e perguntas pertencem ao estilo do personagem; os fatos são sempre os mesmos registros. Explicações sem detector específico reconhecem essa limitação.

Move Consequences organiza fatos observados em ganhos, perda estimada de expectativa, respostas permitidas e alternativa calculada. Não deduz intenção do adversário. Thinking Mirror armazena a intenção voluntária do usuário e permite compará-la aos fatos, sem julgamento psicológico ou validação arbitrária de texto subjetivo.

Threat Vision mostra até duas setas de captura local ou mate imediato e camadas opcionais de ataques/peças sem defesa geométrica. Durante nova tentativa, resultado e evidências reveladoras são ocultados. A posição original não é modificada. Perguntas socráticas por casa são validadas contra capturas legais com saldo local positivo; respostas livres são apenas registradas.

A conversa sem modelo seleciona fatos por assunto da pergunta. Não é um sistema geral de compreensão de linguagem. Why Not é o caminho para calcular outro lance. A integração Ollama opcional só pode selecionar IDs existentes e copiar o FEN atual. Qualquer campo extra, posição desatualizada ou ID inválido provoca fallback. Não expomos texto factual livre do modelo.
