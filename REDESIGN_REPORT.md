# Chess Context Lab 6.0 — AUREA

Base: FLOW 5.2.1, commit `074bb637145ed41686c2f488c0ffe0b0c250088d`.
Branch de desenvolvimento: `codex/aurea-6.0-redesign`. A branch de estabilidade
e os artefatos anteriores permanecem disponíveis e não foram substituídos.

## Preservação antes das alterações

Backup local: `E:/ChessContextLab-FLOW-5.2.1-Visual-Backup`.

| Arquivo | Bytes | SHA-256 |
|---|---:|---|
| ChessContextLab-FLOW-5.2.1-Visual-Backup.zip | 20.623.244 | `b1f7005621b77aaa91e0747b46d6bf3c9bb564173bd7c8e570678df3adde6840` |
| ChessContextLab-FLOW-5.2.1-Source-Backup.zip | 184.106.001 | `821a5808ce5d5a1c4d7c4d52486bde3118668fbb3fc92dcffe6b324114028692` |

O backup visual foi extraído e seus 48 arquivos comparados aos originais.
`BACKUP-MANIFEST.json` contém os hashes individuais. Uma captura nativa anterior
fica no mesmo diretório. O instalador estabilizado 5.2.1 foi preservado no
diretório de entrega original. FLOW Classic mantém a paleta; o ZIP preserva a
interface anterior completa para restauração em um checkout separado.

## Implementação

O [design system](DESIGN_SYSTEM.md) centraliza os tokens, quatro temas,
tipografia, componentes e adaptação. O [mapa de navegação](NAVIGATION_MAP.md)
relaciona os recursos anteriores aos novos destinos. O menu principal passou de
16 entradas, mais os acessos MIND, para dez categorias. Recursos secundários
continuam nos hubs, na faixa contextual e na pesquisa.

O dashboard usa o perfil, o estado de retomada, as coleções e consultas SQLite.
`GET /api/aurea` reúne fatos de apresentação, sem iniciar treino ou análise.
O rating continua interno de problemas. Nenhum gráfico é desenhado para um
perfil sem observações. As métricas distinguem:

- Acertos por tentativa concluída sem dicas nem assistência; repetições contam.
- Cobertura por ID único resolvido sem dicas na biblioteca atual.
- Metas por IDs únicos no dia ou período de sete dias, com alvos opcionais.
- Dias ativos por registros de problemas, partidas jogadas, aulas e revisões.

Importação PGN não conta como partida jogada. Concluir aula não significa dominar
uma habilidade. A comparação de temas para recomendação exige ao menos cinco
tentativas e informa a amostra. Não há avaliação psicológica de foco, Elo humano
certificado, moedas ou conquistas fictícias.

A prévia diária contém somente a FEN real, dificuldade tática e ID; não expõe a
linha nem o tema. Os períodos do rating usam carimbos de tempo reais. Séries
longas são amostradas em até 240 pontos reais, mantendo os extremos. O calendário
tem 84 dias e até 400 detalhes recentes; as contagens dos dias não são limitadas
por essa paginação de detalhes.

Bots preservam os 32 adversários e seus resultados. Busca, filtros, favoritos e
cartões compactos facilitam a escolha. O perfil aceita imagem local reduzida,
sem serviço externo. A revisão MIND ganhou três níveis de apresentação com as
mesmas evidências, critérios e doze treinadores.

Nenhuma tabela pessoal foi substituída. As preferências visuais usam o JSON
existente e validam valores antes de gravar. O diretório continua em
`%LOCALAPPDATA%/lab.chesscontext.alive`. FLOW mantém fila, arraste, premoves,
animações, recuperação, sons e política dos relógios.

## Inspeção e correções durante o desenvolvimento

Foram corrigidos o seletor que comprimia o indicador circular, a grade ausente
na miniatura diária, o recorte do hero em telas largas e o alinhamento do
cabeçalho. A busca por Enter passou a consumir a tecla antes de abrir outro
diálogo, impedindo seu fechamento involuntário. Favoritos usam gravações
sequenciais e callbacks verificam o contexto de navegação.

A inspeção de partidas corrigiu o ajuste vertical do tabuleiro para manter
peças, jogador e controles dentro da janela. O observador de tamanho agenda a
medição no próximo quadro e só grava uma altura diferente, evitando o ciclo
detectado pelo WebView2. Nas configurações, as categorias ficam antes dos campos;
painéis vazios e textos de outras categorias ficam ocultos.
As capturas também revelaram a expansão indevida do SVG no importador de avatar
e das células do calendário em telas largas. A prévia agora tem 72px, a paleta
de avatares tem largura limitada e o calendário usa células compactas. Os testes
visuais conferem esses limites e aguardam transições finitas antes das capturas.

O executor de testes espera o fim de ações ocupadas antes de navegar. O teste
de instalação em conta descartável resolve as pastas dessa conta pelo SID,
evitando herdar o LocalAppData do administrador que iniciou o processo.

Os testes antigos de UI passaram a usar os novos caminhos visíveis para Rivals,
Arena, configurações do motor e ferramentas avançadas da revisão. As verificações
de jogadas, evidências, dados, exportação e persistência foram mantidas.

## Evidências e entrega

A regressão inicial das 19 suítes foi repetida antes das mudanças; os recibos
ficam em `reports/aurea-baseline-regression`. Testes de desenvolvimento não
substituem a homologação do executável de produção e do instalador novos.

Os resultados finais por arquivo, os hashes, capturas e a qualificação de
instalação ficam ao lado dos artefatos em `AUREA-QUALIFICATION.json`,
`SHA256SUMS.txt`, `qualification-reports` e `screenshots`, no diretório da entrega
AUREA. A versão portátil mantém recursos junto do executável e usa o perfil
local existente; requer WebView2 no Windows. O instalador incorpora a dependência
oficial para instalação offline. O pacote de fontes contém os recursos locais
utilizados e suas licenças.

Os resultados de uma compilação não qualificam outra por semelhança de nome.
Assinatura pública, FPS nativo, reprodução física de áudio e acessibilidade
completa não são pressupostos por uma captura ou teste de DOM. A situação e as
limitações verificadas constam no comprovante de cada entrega.
