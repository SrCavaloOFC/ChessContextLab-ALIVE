# Limites conhecidos — MIND 5.1

- A especificação completa de 86 seções é um programa de evolução. Esta versão entrega o núcleo funcional Rust e integrações descritas na matriz; não representa conclusão integral de todos os itens.
- Semântica cobre fatos e heurísticas documentados. Não há verificador geral de sacrifícios brilhantes, fortalezas, zugzwang, sobrecarga, desvio, atração ou planos estratégicos longos. Categorias não verificadas não são concedidas artificialmente.
- Treinadores compartilham fatos com prioridades/perguntas diferentes. Ainda não há adaptação longitudinal completa, seleção automática por dificuldade ou nove expressões faciais independentes.
- Coach Creator personaliza foco/apresentação/avatar/voz; nem todos os controles detalhados da especificação estão disponíveis. O parâmetro de rigor fica reservado e não altera avaliações.
- Conversa offline é recuperação de fatos por assunto. Ollama apenas seleciona evidências e foi testado com provedor simulado; não há validação de um modelo real nem conversa generativa livre.
- TTS local está integrado; áudio físico, acessibilidade com leitor de tela, FPS/GPU e sincronização por palavra não foram validados integralmente.
- Planejamento cobre sessões de minutos e fontes reais; currículos de 7/30 dias, estatística causal de evolução e adaptação por controle de tempo estão pendentes.
- Estudos e desafio pessoal de visão recebem posições MIND. Journey pode ser aberto pelos planos. Integração profunda com Academia, Studio e desafios diários permanece parcial. Exportação de vídeo narrado MIND não foi implementada.
- Sessões assistidas ao vivo e checklist pré-lance não foram implementados. A guarda atual bloqueia assistência durante partidas ativas.
- O layout tem controles de largura do tabuleiro e fonte; não oferece arrastar/reorganizar livremente todos os painéis. Mudanças rápidas descartam respostas atrasadas, mas um processo de cálculo em andamento pode terminar no backend antes do cancelamento.
- A fila serial controla revisões. Partidas/Estudos legados não compartilham um orçamento global com todos os processos. Modelos locais são opcionais e só iniciam sem revisão pendente.
- Perfil portátil e instalado usam o mesmo identificador de dados. Use os backups existentes antes de alternar versões; uma versão anterior não deve ser aberta sobre um perfil que ela não reconhece.
- Uma tentativa sem dicas registra apenas que não foram usadas dicas naquela tentativa. Não comprova que a solução nunca foi vista; esses exercícios não concedem rating competitivo nem comprovam domínio independente.
- O instalador completo inclui WebView2 e tem aproximadamente 429 MiB. Uma variante menor com download automático da dependência atingiu o limite de 15 minutos no Windows limpo e não é o instalador recomendado desta entrega. A operação exata que bloqueou essa variante não foi determinada.
- Os documentos internos do instalador registram o estado no momento da compilação. O relatório final e os documentos junto aos pacotes registram a homologação posterior do mesmo hash, sem reconstruir o instalador validado.
- A candidatura SignPath não foi aprovada e nenhum certificado público foi emitido. O instalador MIND é sem assinatura de produção. Não foi instalado certificado autoassinado na raiz de confiança do Windows.
