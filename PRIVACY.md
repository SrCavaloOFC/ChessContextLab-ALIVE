# Política de privacidade

O Chess Context Lab ALIVE armazena preferências, histórico de partidas, resultados de treino, repertório e demais dados do jogador localmente no perfil do aplicativo. A interface comunica-se com um serviço Rust na interface de loopback do computador. O aplicativo não exige conta ou serviço de armazenamento remoto para as operações de xadrez.

O Stockfish e as tabelas Syzygy fornecidas pelo usuário são executados ou consultados localmente. Os links externos escolhidos pelo jogador podem abrir páginas no navegador padrão. O jogador pode adquirir arquivos Syzygy de fornecedores independentes. Esses serviços têm as próprias políticas de privacidade.

MIND guarda revisões, evidências, intenções voluntárias, anotações, exercícios e preferências de treinador no mesmo perfil local. A integração Ollama é desativada por padrão e exige ativação explícita; quando ativada, envia a pergunta e evidências somente ao serviço local 127.0.0.1:11434. Não há provedor de nuvem ou telemetria obrigatória. Vozes são filtradas como locais pelo WebView2. Limpar Coach Memory preserva partidas, análises e anotações; o backup/restauração do perfil inclui esses registros.

Durante a instalação, o instalador Windows pode consultar os serviços da Microsoft para obter o runtime Microsoft Edge WebView2 quando necessário. O runtime é um componente do sistema com suas próprias condições e configurações de privacidade.

Os bancos de dados pessoais, backups e perfis utilizados durante os testes de desenvolvimento são mantidos fora do repositório público. Os dados de xadrez redistribuídos no projeto incluem partidas e problemas provenientes de coleções públicas, com atribuições e licenças documentadas.
