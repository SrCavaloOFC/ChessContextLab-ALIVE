# FLOW 5.2 — entrega Windows x64

MIND 5.1.1 foi concluído e homologado antes desta atualização. Seus três artefatos
permanecem preservados. FLOW mantém Rust/Tauri v2, identidade do aplicativo,
interface escura, opções, coleções e dados. A comparação por SHA-256 preservou
163 recursos originais, incluindo arte e conteúdo.

## Alterações

- Fila compartilhada de movimentos com conclusão real, captura/promoção/roque,
  arraste durante a resposta HTTP e cancelamento de apresentações antigas.
- Som original na chegada de cada lance, canais e pacotes locais, prévia,
  volumes, silêncio e um único som de mate, sem resultado sobreposto.
- Ritmo de bots separado do cálculo, cancelamento e resposta sem expor o lance
  pendente. Com relógio, apresentação instantânea e nenhuma espera estética.
- Configurações rápidas, prévia legal guiada, preferências persistidas,
  comentários factuais e memória opcional de confrontos.
- Estudos, táticas e revisão MIND usam o mesmo ciclo de apresentação; casas e
  peças estáveis evitam reconstrução desnecessária da interface.

## Homologação do instalador

Instalador SHA-256:
`3d73b908f0963916c6a454eee3d4ddddd48d488810d33f37f7954fdd451d6b7d`.
Executável contido e portátil:
`c2480462a91e7b1bcb2fe242201e325a2dd596ea1f21ccc9b4907d7f240c756e`.

70 testes Rust e o teste explícito de voz passaram. As quatro suítes FLOW
passaram 15, 8, 7 e 15 grupos; as 18 suítes ALIVE/MIND completas passaram com
oráculos independentes, incluindo 80 posições Syzygy, arquivos inválidos,
recuperação e modelo Ollama real. A matriz dos 37 cenários está em
FLOW_QUALIFICATION_MATRIX.md.

O release nativo Tauri/WebView2 passou. Instalação como usuário padrão passou
nove verificações; Sandbox limpo passou nove; atualização real 5.1.1→5.2 passou
onze, preservando preferências, partidas, evidências, notas e backups. Ambos os
Sandbox estavam sem rede e receberam WebView2 pelo instalador completo.
Desinstalação/reinstalação preservaram o perfil. Syzygy externas funcionaram em
pasta com espaços e caracteres Unicode.

A interface nativa foi exercitada: configurações, perfil Cinemático, prévia
e4/d5/exd5, histórico e Studio. O WebM realmente baixado foi decodificado em
processo separado: áudio de 34,86 s, pico 0,466, vídeo 960×960 e posição final
correta. Não usou microfone, captura de áudio do sistema ou alteração de volume.
Alt+F4 encerrou o aplicativo e seus filhos diretos Stockfish/WebView2.

A conferência do portátil também reproduziu uma corrida entre ajuda Blind e abandono imediato: o pedido de ajuda era salvo, mas a ação seguinte podia ser ignorada. Os controles agora bloqueiam imediatamente; uma resposta HTTP atrasada em 350 ms comprova a correção. O novo instalador e todos os testes finais usam essa correção.

## Desempenho e arquivos

Em 400 meios-lances legais por frontend, o render médio passou de 6,260 ms para
1,374 ms e os nós adicionados de 86.800 para 19.600. RAF mede callbacks, sem
garantia de FPS. A revisão econômica de 4/40/220 meios-lances levou
1,592/6,709/50,524 s neste host. Condições e limites em PERFORMANCE_REPORT.md.

Distribuição:
`ChessContextLab-5.2-FLOW-Setup-x64.exe`,
`ChessContextLab-5.2-FLOW-Windows-x64.zip` e
`ChessContextLab-5.2-FLOW-Source.zip`.
FLOW-QUALIFICATION.json vincula os testes ao código e instalador;
FLOW-SHA256SUMS.json identifica os três arquivos. Os ZIPs incluem manifestos por
arquivo. Os recibos externos FLOW-PACKAGE-VALIDATION.json e
FLOW-EXTRACTED-QUALIFICATION.json registram a validação independente dos ZIPs e
os testes após extração, sem criar referência circular dentro dos arquivos.

## Limites

Não há certificado público de produção: o pedido SignPath não foi aprovado.
Não foram auditados audição física, GPU/VRAM, FPS universal ou todos os leitores
de tela. Níveis dos bots não comprovam Elo humano. A regressão inclui testes com
o payload NSIS e testes legados com runner debug do mesmo código, identificados
separadamente. A verificação dos fontes extraídos usa dependências já em cache;
não constitui uma reconstrução integral do NSIS em máquina limpa.
