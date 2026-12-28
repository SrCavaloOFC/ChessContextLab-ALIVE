# Narração local e Studio — MIND 5.1.1

Na revisão, **Ouvir**, **Pausar voz / Retomar voz** e **Parar voz** controlam uma única fala. Trocar de movimento ou sair encerra a reprodução. Em **Personalizar revisão e voz**, escolha uma voz nativa instalada, a velocidade e o volume do aplicativo. Uma voz antiga indisponível continua registrada para você escolher sua substituta.

**Reprodução guiada** espera a fala terminar antes de avançar. Uma pausa mantém o movimento atual. Sem narração, usa o intervalo de apresentação. Com o treinador oculto, não lê seus comentários. No modo socrático, lê a pergunta enquanto a evidência estiver oculta.

**Demonstrar melhor linha → Narrar demonstração** reproduz as posições legais da variante, identifica o lance em voz e destaca origem/destino. A linha continua separada do histórico da partida. Os botões manuais ou **Voltar à partida** interrompem a fala.

No Creator, **Ouvir amostra da voz** usa o texto de apresentação e a voz/velocidade escolhidas. As prévias dos cartões também usam a síntese nativa. Texto livre continua sendo apresentação pessoal, não evidência enxadrística.

## Exportar um trecho

1. Encerre a partida e aguarde a análise dos lances que deseja exportar.
2. Em **Personalizar revisão e voz**, abra **Studio · revisão narrada**.
3. Abra **MIND · exportar revisão narrada**; escolha primeiro/último meio-lance, treinador, voz, velocidade e volume do vídeo.
4. Use **Exportar WebM narrado** e mantenha a janela aberta até terminar. **Cancelar exportação** descarta o resultado parcial. Os formatos PNG/JPEG/GIF/WebM anteriores continuam disponíveis.

O vídeo inclui o tabuleiro, a identificação do treinador/fase e legendas acompanhando as palavras. **Salvar detalhes da exportação** grava posições e tempos em JSON. Esse arquivo pode conter texto e posições da partida escolhida; é exportado somente por solicitação.

Limites iniciais por trecho: 24 meios-lances, 15 minutos de voz, 96 MiB de áudio decodificado e 180 MiB de vídeo. A gravação acompanha a duração real da fala. A taxa de 24 quadros por segundo é solicitada ao gravador; não é uma garantia de desempenho do Windows ou do arquivo. O WebView precisa oferecer WebM com VP8/Opus ou VP9/Opus.

## Implementação e validação

A síntese é Rust com Windows SAPI `ISpTTSEngine`/`ISpTTSEngineSite`: texto simples, PCM16 e marcações nativas UTF-16 de palavras/frases. O relógio Web Audio sincroniza destaque e pausa. O Studio conecta somente esse PCM a um destino de gravação e ao canvas local; não usa microfone, captura de tela/desktop ou áudio do sistema. Nenhum controle altera o volume do Windows.

O cache fica em `speech-cache` dentro do perfil, com identificadores derivados do conteúdo/voz/fonte/velocidade. Há limites de 128 clipes e 200 MiB. Uma fala iniciada pode terminar sua síntese após cancelamento; a fila ignora o resultado antigo e espera antes de enviar o próximo pedido. Partidas normais bloqueiam geração e acesso aos clipes. A sessão educacional permite somente a prévia explicitamente vinculada ao seu próprio identificador.

Testes: `scripts/test-mind-narration.mjs`, `scripts/test-mind-studio.mjs` e teste Rust explícito `native_speech::tests::local_voice_produces_pcm_and_native_word_offsets` (ignorado por padrão por exigir voz Windows instalada). Os relatórios distinguem síntese, reprodução Chrome e decodificação independente do WebM. WebView2 real também exportou e baixou WebM, com áudio/vídeo decodificados e quadro inspecionado. Audição física continua sem validação: a ferramenta de gravação desta sessão recusou o modelo sem suporte de áudio.

Uma voz registrada no Windows pode apontar para dados ausentes. O catálogo verifica se o motor SAPI exportável inicia antes de oferecer a voz. No Sandbox, David falhou também pela API padrão do Windows, enquanto Zira gerou áudio; a seleção passou a usar a voz operacional sem alterar o registro do sistema ou apagar preferências antigas. O teste nativo de PCM/palavras passou nesse ambiente após a correção.
