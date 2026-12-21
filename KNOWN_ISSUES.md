# Limites conhecidos — checkpoint MIND 5.1.1

- Ainda não encerra toda a especificação MIND: acessibilidade nativa, desempenho e homologação final continuam em trabalho. FLOW 5.2 não começou. FEATURE_MATRIX.md distingue recursos e pendências.
- Detectores usam fatos, testemunhas legais e heurísticas qualificadas. Não há verificador universal de brilhantismo, fortaleza, zugzwang ou planos longos. Casos reconhecidos expõem critérios; ausência de rótulo não prova ausência do tema.
- Aprendizado longitudinal é descritivo. Coortes/denominadores reais não comprovam causalidade, aprendizado independente ou força humana. Tentativa sem dica não comprova que a solução nunca foi vista.
- Ollama foi validado com modelo real, mas a resposta continua composição de evidências verificadas. Não oferece conversa generativa irrestrita. Runtime/modelo são opcionais, instalados separadamente.
- Voz nativa usa vozes SAPI PCM instaladas. Nem toda voz OneCore/navegador oferece esse contrato de exportação. Preferência antiga indisponível é preservada e pede nova escolha.
- Síntese iniciada pode terminar após cancelar reprodução. A fila espera sua resposta e ignora pedidos que perderam validade. Geração/cache ficam bloqueados durante partidas normais; sessão educacional exige fonte própria explícita.
- Síntese/tempos de palavras passaram com Windows SAPI, Chrome e decodificação real no WebView2. A interface Windows iniciou/pausou/retomou a voz. Audição física continua sem validação: a ferramenta de gravação desta sessão não suporta entrada de áudio. Sem microfone ou alteração do volume do Windows.
- Studio narrado depende de MediaRecorder WebM VP8/Opus ou VP9/Opus. Limites: 24 meios-lances, 15 minutos, 96 MiB de PCM decodificado e 180 MiB de vídeo. Exporta em tempo real, com cancelamento. 24 fps é taxa solicitada, não medição garantida do arquivo. Formatos anteriores preservados.
- Orçamento cobre threads de cálculo, motores e hash neste processo. Não limita todo RSS, GPU/VRAM, aplicativos externos ou renderização do Windows. Ollama recebe parâmetros CPU; aplicativos externos não são encerrados.
- Organização de painéis possui indicador de gravação; confirmar o estado salvo evita fechar durante um pedido pendente. Dados antigos de assistência não permitem reconstruir pedidos nunca registrados.
- Respostas antigas são descartadas ao trocar de tela; cálculo iniciado pode terminar no backend. Não compilar/sobrescrever runner enquanto ele executa testes no Windows.
- Perfis instalados/portáteis compartilham o identificador original. Backups e migração aditiva preservados; abrir versão antiga sobre dados mais novos não está qualificado.
- Homologação dos pacotes 5.1.0 não vale automaticamente para 5.1.1. Instalação padrão/Sandbox/upgrade e testes nativos desta revisão estão pendentes. O instalador anterior inclui WebView2 oficial completo; a variante pequena com download atingiu timeout no Windows limpo, sem causa exata determinada.
- SignPath recusou por falta de adoção pública suficiente. Nenhum certificado público foi emitido nem certificado autoassinado instalado como raiz confiável. Não há promessa de instalador com assinatura oficial nesta revisão.
