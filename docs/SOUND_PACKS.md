# Pacotes sonoros — 6.1.6

Padrão, Metal e Mármore ficam disponíveis em Configurações → Áudio → Pacote sonoro e nas configurações rápidas. A escolha é salva nas preferências existentes, inclusive em combinações de mesa. Uma escolha anterior entre os três pacotes é mantida; pacotes procedurais antigos passam a Padrão. Silencioso continua disponível.

Cada pacote usa os nove efeitos fornecidos pelo proprietário: lance próprio, lance do adversário, captura, xeque, roque, promoção, premove, início e fim da partida. Lance próprio/adversário acompanha a cor do jogador; em partida local, acompanha a perspectiva do tabuleiro. O premove sinaliza a antecipação na interface. Captura com xeque usa o efeito de xeque; en passant usa captura; mate e resultados usam fim da partida. O último lance com mate não duplica o efeito de resultado.

Os MP3 originais permanecem inalterados. As cópias de reprodução são PCM float32, mantendo canais e taxa de amostragem, sem filtros, alteração de ganho, corte ou mudança de velocidade. A conversão foi feita com FFmpeg 9.1; hashes dos arquivos e dos arquivos RAR estão em src-alive/resources/static/sound-packs.json. Não há geração de áudio substituto para os nove eventos enviados.

Cada opção carrega um recipiente JSON local com os bytes WAV, evitando depender de requisições individuais de mídia e de codecs MP3 do navegador. O leitor valida RIFF/WAVE, formato, canais, taxa, tamanho e amostras finitas antes de criar o AudioBuffer. O cache reutiliza os buffers. As primeiras tentativas no Chrome retornaram HTTP204 vazio para URLs de mídia; os mesmos arquivos estavam íntegros no servidor. O carregamento pelo recipiente local foi testado de ponta a ponta.

Os efeitos de lances são disparados na chegada das peças, inclusive na revisão. Sons carregando são cancelados ao fechar a prévia ou trocar as preferências, e falhas não tocam outro pacote. Volume geral, canais, silêncio e eventos desativados continuam aplicáveis. Existem somente os nove efeitos fornecidos; alertas extras e ambientes sintetizados foram removidos. A política de espera dos bots e de pontuação está em AUDIO_RHYTHM_RATING.md.

A suíte test-sound-packs.mjs verifica a proveniência dos 27 arquivos, PCM e cache, as duas configurações, persistência, lances reais, eventos especiais, premove, volume, falha/carregamento/cancelamento e preservação de partida/rating. Ela entra como oitava suíte suplementar na prova FLOW, mantendo as oito provas obrigatórias de publicação. O teste nativo WebView2 também verifica os 27 efeitos, seleção salva, cache e renderização PCM offline; essa prova não afirma medição física de alto-falantes. Todos os perfis de teste são isolados.

A publicação ocorre primeiro em Testes. A promoção ao Oficial depende da aprovação do proprietário para o candidato exato.
