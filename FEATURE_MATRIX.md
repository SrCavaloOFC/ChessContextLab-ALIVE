# Matriz de funcionalidades — MIND 5.1

Esta matriz descreve o escopo efetivamente entregue. A especificação ampla permanece parcialmente implementada.

| Recurso | Estado | Evidência / limite |
|---|---|---|
| Núcleo Rust + Tauri v2 e recursos ALIVE | Implementada e testada | regressões API/UI/WebView2; coleções e scripts originais preservados |
| Backup e extensão SQLite aditiva | Implementada e testada | backup pre-mind, esquema legado 5, reabertura e restauração |
| Tela dedicada, navegação SAN/gráfico/teclado | Implementada e testada | 64 casas, atualização incremental, teste em 390px |
| Revisão de ambos os jogadores e PGN/Chess960 | Implementada e testada | integração e oracle independente de SAN/FEN/PV |
| Análise rápida/refinada, confiança e cache com histórico | Implementada e testada | testes de cache, cancelamento, refinamento e 220 meios-lances |
| Classificação contextual, mates e precisão própria | Implementada e testada | regras documentadas, perspectiva por cor, saturação |
| Brilhante/Teórico/Defesa extraordinária | Não implementada | nenhum rótulo especial sem detector suficiente |
| Semântica completa de todos os motivos pedidos | Implementada parcialmente | cobertura e limites em SEMANTIC_ENGINE.md |
| Move Consequences e Threat Vision | Implementada parcialmente | fatos, capturas locais/mate, setas e camadas; estratégia longa pendente |
| Doze treinadores, seleção, favoritos e aleatório | Implementada e testada | catálogo, fatos idênticos, vocabulário/perguntas distintos |
| Arte original dos doze personagens | Implementada e testada | atlas local renderizado na UI e WebView2 |
| Nove expressões e microanimações faciais | Implementada parcialmente | atenção/fala por indicação visual; expressões independentes pendentes |
| Coach Creator | Implementada parcialmente | base, foco, nome, texto, imagem explícita e voz; todos os controles avançados pendentes |
| Second Chance / Why Not | Implementada e testada | busca comparativa, SAN/UCI, alternativa de mate equivalente aceita, original intacto |
| Dicas progressivas e assistência | Implementada parcialmente | seis níveis e registro; demonstração visual detalhada de cada nível pendente |
| Debate com dois treinadores selecionáveis | Implementada e testada | mesmas evidências, sem discordância inventada |
| Thinking Mirror / modo socrático | Implementada parcialmente | intenção voluntária, casa objetiva e anotações; texto livre não julgado |
| Memória, exercícios e repetição espaçada | Implementada e testada | origem real, deduplicação, dicas/tentativas/agenda, sem rating |
| Detecção longitudinal de todos os pontos cegos | Implementada parcialmente | padrões observados com links; causalidade e lista completa pendentes |
| Meu aprendizado, favoritos, notas e busca | Implementada e testada | sessões, fontes, pesquisa textual e persistência |
| Relatório por partida e fases | Implementada parcialmente | cobertura, precisão, erros/fases e críticos; síntese estratégica completa pendente |
| Planos de minutos com posições pessoais | Implementada e testada | 5/10/20/30/60 minutos, fonte/amostra e aviso de dados limitados |
| Planos de 7/30 dias e tendências estatísticas | Não implementada | sem evolução ou domínio inventado |
| Estudos e exercício pessoal de visão | Implementada e testada | posição real no sistema de respostas Blind e estudo com variante |
| Multiverse | Implementada e testada | ramificação padrão independente no fluxo; limitação Chess960 legada |
| Journey/Academia/diário/Studio aprofundados | Implementada parcialmente | recursos legados preservados e atalhos; currículo/exportação MIND não concluídos |
| Coach Voice | Implementada sem validação completa | vozes PT-BR reais detectadas; leitura SAN/controles; áudio físico não auditado |
| Reprodução guiada | Implementada sem validação completa | temporizador/fala por posição; sincronização por palavra e vídeo pendentes |
| Ollama opcional e conversa | Implementada parcialmente | seleção de evidências validada, mock HTTP e fallback; modelo real/conversa livre pendentes |
| Sessões educacionais ao vivo / checklist pré-lance | Não implementada | guarda continua bloqueando assistência em partida ativa |
| Perfis de cálculo e hardware | Implementada parcialmente | perfis seguros/customizados; sem controle global de GPU/VRAM |
| Syzygy externas | Implementada e testada | suíte independente 3–7 peças e exposição diferenciada de tablebase |
| Importação/exportação PGN e metadados | Implementada e testada | roundtrip, comentários, variantes e original preservado |
| Acessibilidade | Implementada parcialmente | teclado, foco, redução de movimento, fonte, texto; leitor de tela não auditado |
| Privacidade e offline | Implementada e testada | caminho padrão sem rede externa; modelo local explicitamente opcional |
| Instalador Windows x64 | Implementada e testada | mesmo SHA-256 aprovado em usuário padrão, Windows limpo e upgrade 5.0→5.1; WebView2 oficial incluído |
| Portátil Windows x64 | Implementada e testada | ZIP extraído executou sete grupos API, 19 MIND e WebView2 real; manifestos e CRC conferidos |
| Código-fonte distribuído | Implementada e testada | ZIP/manifestos, Cargo metadata locked/offline e 37 testes com cache compartilhado; build completo anterior, sem rebuild limpo de todas as dependências do ZIP |
| Assinatura pública Windows | Não implementada | candidatura SignPath não aprovada; nenhum certificado de produção emitido |

As observações do relatório de testes complementam esta matriz, especialmente quando um pacote final ainda aguarda execução. Preservação por hash não substitui teste manual de cada possibilidade de todas as modalidades.
