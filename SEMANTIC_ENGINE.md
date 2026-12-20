# Context Semantic Engine

Shakmaty valida posições, SAN, UCI e variantes. Cada evidência tem `concept`, `kind`, `text` e `squares`. O modelo opcional não pode acrescentar evidências.

Implementados: inventário e material por cor; ataques/defesas geométricos; peças sem defesa geométrica; capturas legais; trocas legais na mesma casa; cravadas absolutas por alinhamento e único bloqueador do rei; ataque duplo geométrico; abertura de linha por mudança de ocupação; xeque/mate; captura e en passant com casa real do peão capturado; promoção; desenvolvimento observado; controle geométrico do centro; mudança de alcance; peões isolados, dobrados e passados; colunas abertas/semiabertas e roque.

As trocas permitem parar e consideram somente recapturas legais na mesma casa, até cinco recapturas. Elas não examinam movimentos intermediários, compensação posicional ou todas as táticas. Por isso um saldo positivo aparece como `local_exchange`, sem alegar ganho material forçado. Uma captura ilegal por cravada não aparece entre as respostas legais. Ataques geométricos ainda podem incluir peças cravadas.

As respostas de mate imediato são jogadas no tabuleiro e verificadas por ausência de resposta legal. Uma variante completa é validada lance a lance. Finais com cobertura Syzygy incluem o texto exato do consultor existente, distinguindo resultado após zerar o contador, DTZ e ressalvas da regra dos 50 lances. Avaliações do motor não são promovidas a resultados matemáticos.

Fases: Final quando o material total sem peões e reis é até 2600 cp; Abertura quando pelo menos quatro peças menores permanecem nas casas iniciais correspondentes e há pelo menos 5000 cp desse material; Meio-jogo nos demais casos. É uma divisão heurística documentada, independente do número do lance.

Ainda não há detectores gerais comprovados para sobrecarga, desvio, atração, interferência, espetos, peças aprisionadas, fortalezas, zugzwang, casas-chave e planos estratégicos completos. Não são inferidos de uma simples variação numérica. As posições de teste são construídas para a suíte, sem alegação de autoria histórica.
