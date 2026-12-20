# Coach Voice — síntese nativa

A edição Windows gera áudio local em Rust com Windows SAPI TTSEngine, PCM16 e tempos nativos de palavras/frases. A reprodução usa Web Audio e uma única voz: ouvir, pausar/retomar, parar e cancelar ao navegar. Nenhum modelo de voz é baixado automaticamente. Não há clonagem, microfone ou alteração do volume do Windows.

Na máquina de teste, as vozes SAPI disponíveis são Microsoft Maria Desktop (pt-BR) e Zira Desktop (en-US). Vozes OneCore/navegador podem oferecer outro contrato; uma preferência anterior indisponível é mantida para nova escolha, sem substituição silenciosa. Sem voz compatível, as explicações escritas continuam disponíveis.

SAN recebe pronúncia específica: Nf3 → cavalo para f3; Bxc6+ → bispo captura em c6, dando xeque; O-O/O-O-O → roque pequeno/grande; e8=Q# → peão para e8 e promove a dama, xeque-mate; Nbd2 identifica a coluna de origem. Notação pode ser lida em inglês conforme a voz; explicações permanecem em português.

O destaque usa o relógio real do áudio e índices UTF-16. Reprodução guiada espera o fim da fala; pausa não avança. Variantes narradas usam posições legais separadas do histórico. O Studio mistura somente o PCM gerado com o canvas local para exportar WebM narrado e legendas. Eventos repetidos da voz não duplicam palavras na legenda.

Consulte NARRATION_GUIDE.md para controles, exportação e limites. Síntese e marcações, sete grupos de narração Chrome/API e quatro grupos Studio com decodificação de áudio/vídeo foram validados no checkpoint. A integração nativa final e audição física ainda estão em homologação; os relatórios identificam o escopo de cada verificação.
