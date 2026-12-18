# 5.0 ALIVE Alpha

- Migração em cópia de 4.0 ou 3.0, verificação dos três bancos, esquema 5 e atualização de restauração. Assistente da 2.0 preservado.
- Grade persistente, reutilização de SVGs, marcações, captura, promoção, roque, preferências visuais, foco, dois ambientes e síntese com limitador. Novos atalhos no início, na busca e no resultado.
- Revisões limitadas, prioridades, cancelamento por identificador, verificação de revisão e configuração capturada. Segundo processo sob demanda.
- Journey, investigação de peças expostas, agendamento dos exercícios pessoais, placar de rivais, Arena e temporadas opcionais. Piloto de 124 jogos completos e 31 perfis.
- Multiverse com continuação, comparação e PGN de variantes. Estudos salvos. Universe, perfis e quatro novos desafios da Academia. Blind, memória, notação e assistência contabilizada.
- Studio com composição local de imagens, GIF e WebM opcional. Odds e início por FEN.
- Correção da numeração de lances com início das negras, de diálogos duplicados na edição e dos comentários PGN na biblioteca chess 2.0.0. A grade de habilidades compacta os rótulos em telas estreitas.
- Inventário completo em [Arquivos](docs/ARQUIVOS.md). As notas abaixo registram versões anteriores.

# 4.0 Alpha · Experience Update

- Preservados o símbolo do cavalo, o tabuleiro Jade, os temas existentes, Manrope, a navegação lateral, os modos 3.0, os componentes portáteis e os 37 testes anteriores.
- Adicionados backup de proteção, migração da 3.0, restauração com verificação do conteúdo, cópia diária opcional, logs com rotação, bloqueio de instância no Windows e porta alternativa.
- Adicionados busca de áreas, concentração, tela cheia, navegação por casas pelo teclado, contraste, tamanho de texto, perfis sonoros, 60+30 e painel de resultado com anotações, favoritos e revanche.
- Adicionados Coach, exercícios pessoais, decisões, revisão espaçada, explicações por posição, momentos decisivos e arquivo das análises anteriores. Ampliadas as verificações de mates alternativos e os controles das sessões de problemas.
- Acrescentadas 5.000 partidas públicas e 100.299 problemas distintos ao acervo original, além de 72 seleções temáticas. A Biblioteca ganhou filtros, fichas opcionais, reprodução e exportação. Adicionados Mistério, Defesa, Caos, Reviravolta, Mestres, Real e Espelho.
- Incluídos seleção adaptativa de bots, falas opcionais, consulta a confrontos, divisões e novas conquistas. Incorporados oito exercícios da Academia, explorador, repertório, mais dez finais, Chess960, jogo local e integração opcional com Syzygy.
- Corrigidos o tratamento de resposta tardia do motor, a troca de tela durante a abertura do editor e o conflito entre ações da ficha de resultado e navegação do histórico.
- Incluídos 33 testes Python novos, fluxo adicional de navegador, ferramentas de medição, seleção e calibração. Consulte [limitações](KNOWN_ISSUES.md) e [resultados](TEST_REPORT.md).

---

# Chess Context Lab 3.0

Atualização da versão 2.0 para Windows x64. O fluxo histórico, a biblioteca PGN, as peças vetoriais, a fonte Manrope, a paleta original e o pacote portátil foram mantidos.

## Jogar e estudar

- Painel pessoal com retomada, calendário, partidas recentes, evolução tática e recomendações geradas a partir das tentativas locais.
- Menu lateral com doze áreas, modo recolhido e navegação em telas pequenas.
- Context Tático com combinações de clássicos e Context Reação com respostas alternativas. A análise sempre acompanha os lances jogados.
- 31 bots com perfis próprios, 12 estilos, sete faixas de força estimada e uma opção independente de Stockfish em força máxima. Seis exercícios de finais.
- Controle de tempo com incremento, opções personalizadas, abandono, resultado por tempo e retomada após recarga.
- Movimentos antecipados, setas, marcações, capturas, saldo de material, animações e 17 efeitos sonoros locais.

## Problemas e progresso

- Coleção inicial de 2.048 problemas CC0 do Lichess, indexada por tema e dificuldade. Importação de CSV, dicas, favoritos, repetição, histórico paginado e revisão de erros.
- Comparação de alternativas por MultiPV e continuação da variante aceita. Uma busca inconclusiva mantém a posição em aberto.
- Rating tático interno, modo livre, corrida, sobrevivência, treino de fraquezas e desafio diário por data local.
- Perfil com avatares, estatísticas separadas, recordes, onze conquistas e exportação de dados.

## Análise e manutenção

- Gráfico, barra de avaliação, variantes navegáveis, profundidade efetiva, precisão estimada e revisão de oportunidades. Editor, FEN, leitura e exportação de PGN em ambiente separado da partida.
- Perfis de desempenho, limites do motor e cancelamento de busca. Ajustes visuais, de movimento, som e notificações.
- Banco de treino com versão de esquema 3, índices locais, migração a partir da 2.0, cópias de segurança e restauração no reinício.
- Testes adicionais de regras, persistência, motor e navegador. Consulte [a auditoria](docs/AUDITORIA_3.md) para conhecer o alcance das verificações.
