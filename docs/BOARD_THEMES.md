# Temas de tabuleiro fornecidos

O pacote `Themas de tabulero.rar` contém 47 imagens de tabuleiros completos. Todos os arquivos originais foram preservados sem transformação. O manifesto `src-alive/resources/static/board-skins.json` registra o hash do arquivo RAR e, para cada imagem, nome original, formato real, dimensões, SHA-256, nome de exibição e prévia.

Há 45 arquivos PNG e dois JPEG. Parte dos arquivos foi fornecida com extensão `.webp`; apenas a extensão de distribuição foi corrigida para corresponder aos bytes reais. Os nomes de exibição foram criados para organizar o catálogo e não atribuem autoria ou licença aos desenhos.

As prévias WebP de 256 × 256 são cópias reduzidas para a galeria. O jogo e a exportação utilizam os originais. O tema Safira Iluminada tem uma moldura externa na imagem; seu retângulo interno de 937 × 937, iniciado em (43, 43), é usado como área jogável para alinhar as 64 casas. O original completo continua incorporado.

A galeria aparece em Configurações → Tabuleiro e nas configurações rápidas. As 14 opções anteriores continuam disponíveis, incluindo Jade original (Padrão) e as cores personalizadas. Escolher no painel completo altera apenas a prévia até Salvar. No painel rápido, o fluxo existente de prévia/Aplicar/Cancelar e combinações pessoais é mantido.

A seleção utiliza a preferência existente `squares`, validada também pelo backend Rust, no mesmo perfil e nos mesmos backups. Não há migração dos bancos nem mudança do tema da interface. Peças, histórico, rating, áudio e força dos bots são independentes da escolha do tabuleiro.

Os tabuleiros principal, revisão MIND, treinador, prévias, miniaturas e Context Studio compartilham a seleção. O Studio oferece “Tabuleiro selecionado”, além das duas paletas de exportação anteriores. Destaques, coordenadas, destinos legais e animações continuam em suas camadas existentes.

`scripts/test-board-skins.mjs` valida integridade e formatos, preferências/combinações, galeria, prévias canceláveis, persistência, alinhamento de pixels das 64 casas, arrastes legais e ilegais em todos os temas, demonstração do treinador, canvas e downloads reais PNG/GIF e layout estreito. A suíte integra a qualificação automática de cada candidato. O teste nativo WebView2 decodifica as 94 imagens, aplica os 47 temas e confirma a restauração da seleção e da posição.
