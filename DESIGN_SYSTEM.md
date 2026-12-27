# Aurea Design System

Identidade visual da versão 6.0, construída sobre o comportamento estabilizado
da FLOW 5.2.1. Os módulos `aurea.css` e `aurea.js` integram a apresentação às
páginas e serviços existentes. Não há uma segunda cópia funcional das páginas.

## Tokens

| Papel | AUREA | Token compatível |
|---|---|---|
| Fundo | `#080C10` | `--bg` |
| Fundo secundário | `#0D1319` | `--a-secondary` |
| Superfície | `#111A21` | `--surface` |
| Superfície elevada | `#18232C` | `--raised` |
| Borda | `#2A343D` | `--edge` |
| Ação e seleção | `#D9AE5B` | `--accent` |
| Dourado claro | `#F2D28C` | `--gold-light` |
| Texto principal | `#F1F0EB` | `--ink` |
| Texto secundário | `#A4AFB8` | `--muted` |
| Sucesso | `#6BD5A0` | `--success` |
| Erro | `#E77A7A` | `--bad` |
| Atenção | `#E6B65C` | `--warning` |

O dourado identifica ações e seleção. As classificações MIND conservam suas
cores e critérios semânticos. Ícones herdam a cor do componente, inclusive nos
estados de erro. Bordas discretas não substituem o foco de teclado.

## Tipografia e composição

Manrope continua nos controles, relógios e informações técnicas. Cormorant
Garamond variável, SIL OFL 1.1, fica nos títulos editoriais. Ambas são locais.
Relógios e estatísticas usam números tabulares. Títulos não simulam títulos
esportivos do jogador. O nome e a saudação vêm do perfil e do horário local.

O menu possui dez entradas principais, preferência de recolhimento persistente,
tooltips, foco visível e navegação nativa por Tab. Uma faixa secundária agrupa os
destinos relacionados. Abaixo de 1120px o menu vira uma gaveta; não existe barra
inferior duplicada no desktop. Veja [NAVIGATION_MAP.md](NAVIGATION_MAP.md).

Cartões compartilham raio de 14px, bordas e superfícies. Espaçamento confortável
usa 24px; o perfil compacto reduz esse token para 16px. O conteúdo se adapta de
uma a múltiplas colunas. A prioridade de leitura é jogar/continuar, progresso,
desafio diário, atividade e descoberta de ferramentas.

## Perfis visuais

| Tema | Propósito |
|---|---|
| AUREA | Obsidiana, azul profundo e dourado |
| FLOW Classic | Paleta verde histórica na arquitetura unificada |
| Pure Black | Preto profundo, sem a arte e os fundos decorativos |
| High Contrast | Textos, bordas e foco mais contrastantes |

A prévia em Configurações → Aparência é temporária. Fechar sem salvar restaura
o tema persistido. O tema não muda o banco, a posição ou as regras. FLOW Classic
preserva a paleta; os ZIPs de backup preservam o layout exato 5.2.1.

Tabuleiros: Aurea Classic, Aurea Obsidian, Walnut, Tournament e FLOW Green, além
dos temas anteriores. Os três conjuntos de peças originais são mantidos. A
arte fotográfica não é usada como peça jogável. A prévia FLOW continua movendo e
capturando peças reais, com o pacote sonoro escolhido.

## Estados e movimento

Perfil vazio mostra explicação, curva ausente e taxa de acertos sem valor, em
vez de dados inventados. Carregamento, erro com nova tentativa, atividade
concluída e retomada de treino são explícitos. A seleção dos gráficos mantém
seus denominadores e origem visíveis.

FLOW continua responsável por movimentos, arraste, premoves, áudio, fila,
cancelamento e relógios. O redesign não substitui esse motor. A arte do hero é
um WebP estático de cerca de 60KB. Não há partículas, animação cinematográfica
contínua ou imagem pesada atrás do tabuleiro. O destaque histórico começa
pausado e pode ser reproduzido deliberadamente.

Redução de movimento do sistema é respeitada. O modo de foco existente mantém
relógios e controles e oculta elementos secundários. As revisões rápida, guiada
e avançada usam as mesmas análises; detalhes avançados são apresentados
progressivamente, sem recalcular classificações por motivos estéticos.

## Dados e privacidade

Preferências AUREA são propriedades adicionais do JSON de preferências. Valores
inválidos são recusados antes da gravação. Nenhuma tabela pessoal é substituída.
O avatar local é reduzido a 96×96, armazenado no próprio perfil e pode ser
removido em favor dos avatares originais. Imagens SVG não são aceitas nessa
importação. Não há envio de avatar, estatísticas ou partidas a serviço externo.

O novo painel não introduz moedas, pontuações psicológicas de foco, classificação
humana certificada nem conquistas fictícias. Veja as definições e limites em
[REDESIGN_REPORT.md](REDESIGN_REPORT.md).
