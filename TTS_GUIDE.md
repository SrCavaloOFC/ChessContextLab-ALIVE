# Coach Voice

A revisão utiliza `speechSynthesis` do WebView2, filtrando apenas vozes com `localService=true`. As vozes Microsoft Daniel e Microsoft Maria, pt-BR, foram detectadas na janela real. O usuário pode selecionar voz local, velocidade e volume, ouvir novamente, pausar/retomar e parar. Não há clonagem de voz.

SAN é transformada em fala: `Nf3` → cavalo para f3; `Bxc6+` → bispo captura em c6, dando xeque; `O-O`/`O-O-O` → roque pequeno/grande; `e8=Q#` → peão para e8 e promove a dama, xeque-mate; `Nbd2` identifica a coluna de origem. Há leitura em português e inglês para a notação conforme a voz selecionada. As explicações permanecem em português.

Reprodução guiada avança entre posições e pode narrar cada uma. A fala é cancelada ao navegar ou sair; não se sobrepõem narradores. A animação de fala acompanha início/fim da locução. Sem voz instalada há mensagem clara e o texto continua disponível. Nenhum modelo TTS é baixado automaticamente.

Pronúncia e controles são testados por código; disponibilidade foi conferida em WebView2. Qualidade acústica e toda a pronúncia não foram auditadas por escuta humana. A sincronização é por posição/fala, sem alinhamento palavra a palavra com setas. Exportação cinematográfica narrada pelo Context Studio ainda não está integrada.
