# Context Semantic Engine — MIND 5.1.1

Shakmaty valida posições, SAN, UCI e variantes. Cada evidência registra conceito, tipo, texto e casas; os detectores adicionais incluem premissas de tabuleiro ou sequência legal. A apresentação e o modelo opcional selecionam essas evidências; não podem inventar fatos.

| Família | Critério e limite |
|---|---|
| Material, captura, en passant, promoção, roque, xeque/mate | Estado e lance legais; en passant identifica a casa real da peça removida |
| Ataques, apoio, mobilidade, coordenação, alcance e espaço | Geometria explicitamente qualificada; peças cravadas podem atacar geometricamente sem poder capturar legalmente |
| Troca local | Capturas/recapturas legais na mesma casa, até cinco recapturas, permitindo parar; não cobre intermediárias, compensação ou todas as táticas |
| Cravadas, espeto, raios X, bateria, ataque/xeque descoberto, xeque duplo | Premissas de alinhamento/ocupação/rei e qualificações próprias; geometria não assegura ganhar material |
| Desvio, atração e sobrecarga | Testemunha de variante legal e responsabilidades geométricas; não afirma que outras respostas sejam forçadas |
| Interposição, interferência, remoção de defensor e mobilidade restrita | Mudança concreta de linhas, defesas ou casas; mobilidade restrita não significa peça perdida |
| Estrutura de peões, colunas e posto avançado | Premissas de peões/ocupação/apoio; não garantem permanência ou vantagem |
| Casa fraca estrutural | Peça menor em casa avançada sem avanço simples dos peões adversários nas colunas vizinhas que a conteste; capturas e mudança estrutural podem alterar a conclusão |
| Troca material favorável | Captura e recaptura legais com saldo imediato positivo pela tabela de valores; outras respostas e intermediárias permanecem abertas |
| Simplificação | Variante legal de captura/recaptura retirando duas peças não peões; simplificar não garante posição superior ou vitória |
| Prevenção de mate imediato | Compara posição anterior com vez adversária hipotética e todas as respostas legais após o lance: havia mate em um no contrafactual e não há depois. Passar não é jogada legal; não infere intenção nem segurança a longo prazo |
| Oposição, casas-chave e torre atrás do passado | Geometria de finais com condições e limites explícitos; não é prova de promoção |
| Fortaleza e zugzwang reconhecidos | Casos restritos com WDL Syzygy exato e premissas específicas. Zugzwang compara a vez em contrafactual declarado, sem xeque/en passant/roque e com contador zerado |
| Teoria | Índice local CC0 por posição, incluindo transposição; não é julgamento de qualidade e não se aplica automaticamente a Chess960 |
| Categorias contextuais especiais | Critérios separados da classificação principal; não são medidas universais de dificuldade humana |

Valores materiais usados nas descrições: peão 100, cavalo 320, bispo 330, torre 500, dama 900; rei não recebe valor de troca. São uma convenção do programa, não uma avaliação posicional completa.

Brilhante exige uma árvore legal completa de oferta de material e mate em três meios-lances nos casos reconhecidos. Defesa extraordinária distingue uma única resposta ao xeque que evita mate imediato. Oportunidade perdida e vitória desperdiçada usam estimativas da busca com limites expostos; não recebem status de resultado matemático. Comparação de estabilidade só acontece com orçamento mais profundo comparável, não pelo simples reaproveitamento do mesmo perfil.

Move Consequences separa efeitos, respostas legais e contexto posicional. Redução de defensoras de uma peça inalterada é uma contagem geométrica verificada em ambos os tabuleiros, não perda material comprovada. Intenções do jogador vêm somente de suas anotações voluntárias.

Resultados Syzygy identificam WDL/DTZ e ressalvas da regra dos 50 lances. Busca de mate tem natureza diferente de prova por tablebase. Sem cobertura exata, o programa não promove heurísticas a certeza.

Fases são heurísticas: Final com material total sem peões/reis até 2600 cp; Abertura quando ao menos quatro peças menores permanecem nas casas iniciais correspondentes e há pelo menos 5000 cp desse material; Meio-jogo nos demais casos. Não dependem somente do número do lance.

Os detectores são condicionais e limitados. Ausência de rótulo não comprova ausência do tema. As posições da suíte foram construídas para os testes, sem alegar autoria histórica. `tests/mind-strategy.json` inclui 18 casos por ambas as cores; `scripts/mind-strategy-oracle.py` verifica independentemente legalidade, material, estrutura e todos os mates imediatos das premissas.
