# IA local opcional

MIND funciona sem internet, GPU, Ollama ou modelo. O caminho padrão é Stockfish + semântica + regras + personalidade. Não há chamadas a provedores de nuvem.

Para usar um modelo local já instalado, abra Personalizar/Conversar sobre a posição, marque explicitamente a integração e informe o nome do modelo. O aplicativo consulta somente `127.0.0.1:11434/api/chat`. Não baixa modelos, não instala provedores, não aceita endereços remotos e não executa comandos. A ativação permanece nas preferências locais.

O modelo recebe os fatos/avaliações da posição selecionada e a pergunta. Sua saída só pode conter `fen` e `evidence_ids`. O aplicativo verifica o FEN e os índices, rejeita campos extras e reconstrói a resposta a partir do texto factual já validado. Isso limita a naturalidade em troca de impedir que o modelo acrescente ameaças, peças ou avaliações.

Há no máximo uma consulta local por vez, com timeout e resposta limitada a 256 KiB. A fila de revisão espera o fim dessa consulta. O pedido usa duas threads de CPU, contexto 4096, geração limitada e `keep_alive=0`. Não há medição/controlador de VRAM nem garantia de descarga imediata por provedores diferentes. O hardware detectado foi Ryzen 7 9800X3D, cerca de 32 GB de RAM e Radeon RX 580 2048SP; o aplicativo não escolhe um modelo automaticamente.

Testes: provedor HTTP simulado compatível com Ollama, aceitação de IDs válidos, rejeição de conteúdo extra/FEN desatualizado/IDs inválidos e fallback sem provedor. Não foi instalado ou validado um modelo generativo real. Conversa generativa livre e paráfrase factual irrestrita não são entregues nesta versão.
