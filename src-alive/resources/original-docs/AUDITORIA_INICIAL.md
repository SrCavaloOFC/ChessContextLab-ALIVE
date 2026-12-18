# Auditoria inicial da distribuição 3.0

Inspeção anterior às modificações. O ZIP recebido em blocos foi conferido por SHA-256 e copiado para um diretório separado. Hash do arquivo original `1f987e1da1b95312ee0e9a716a89051d2294439b452d3fd10fbdd03a834aba5e`. Foram lidos 90 arquivos, com conferência de CRC e inventário por hash, incluindo os pacotes internos (91 entradas do Stockfish, 15 do wheel, 541 da biblioteca padrão). A distribuição não traz banco pessoal. Os dados de uso real precisam continuar fora do ZIP.

## Capacidades verificadas

* CPython portátil 3.13 x64, chess 2.0.0, Stockfish 17.1 com fonte e licença, Manrope e SVG locais. Scripts iniciar/instalar preparam o motor e o servidor escuta no loopback. Os pacotes chess e Stockfish coincidem com os hashes do preparador.
* As quatro partidas do PGN clássico foram lidas sem erro, com 45, 33, 82 e 87 meios-lances. O índice íntegro contém 2.048 problemas (400 a 2.786) e há 2.048 linhas de dados no CSV. O motor de treino confere as linhas e usa MultiPV nas alternativas. Não prova todas as defesas por enumeração.
* 31 perfis, opção de Stockfish integral, 12 estilos heurísticos, seis FENs de finais e 17 padrões de áudio Web Audio. Sem evidência de calibração por confrontos. A avaliação acústica ainda exige escuta.
* HTML, CSS, JS e capturas documentam a identidade em grafite e menta, tabuleiro Jade, cavalo e menu lateral. Já existem arraste, seleção, toque, promoção, premove, animação, anotações, revisão, laboratório, desafio diário, séries, conquistas e preferências.
* Treinos e perfil em training.sqlite3 (versão 3), catálogo em library.sqlite3, problemas em tactics.sqlite3. O histórico preserva o jogo efetivo. A migração da 2.0 já faz cópia, e há backups com restauração no reinício.
* Execução de referência em Linux x64, Python 3.12.14, wheel fornecido e Stockfish 17.1 AVX2 para Linux. Os 37 testes originais passaram em 14,011 s. Windows nativo, monitor e alto-falantes não foram testados.

## Problemas, riscos e prioridades

1. O trabalhador adiado guarda um objeto mutável e busca com a trava do aplicativo. Uma consulta pode encerrar uma partida por tempo durante o atraso inicial. Conferir ID, revisão, vez e validade da resposta imediatamente antes de gravar. O tempo de parede é necessário para retomada, mas saltos do relógio do sistema exigem cautela.
2. A inicialização 3.0 recusa uma porta ocupada. Duas instâncias sobre o mesmo perfil devem ser impedidas. A reanálise troca a versão anterior, a restauração não limita a expansão de ZIP e a migração não possui versão 4. Garantir backup prévio, transações, verificação de integridade, restauração ensaiada e cópia da análise antiga.
3. A grade recria as 64 casas por renderização, há 64 paradas de teclado e falta um modo de foco. O tamanho é limitado a 740 px. O resultado divide a área com a análise que inicia sempre. Preservar desenho, temas e controles e ampliar somente os componentes relevantes.
4. Estatísticas percorrem o histórico, a seleção filtrada usa OFFSET e a instalação inicia indexação ao detectar PGN. Medir lotes reais, evitar carregar todo o conteúdo na tela e nunca substituir bases pessoais para distribuir conteúdo.
5. Falta separar revisão espaçada e treino de decisões, mostrar amostras do histórico e justificar explicações. A classificação por perda e o detector de temas são aproximações. Evitar rótulos psicológicos, Elo oficial ou promessas de mate sem evidência.

## Estratégia

Trabalhar numa cópia. Primeiro fundação e preservação dos dados, depois Coach, modalidades contextuais, bots e conteúdo, por último variações e consolidação. Usar tabelas aditivas versionadas e preservar os registros legados. Testar migração e restauração em dados isolados. Repetir a suíte antiga, adicionar testes por fluxo, conferir os dois navegadores automatizados do projeto, as novas interações e a responsividade em diferentes larguras. Testar importação, volume, processo UCI e conteúdo do ZIP final. Registrar pendências sem promover a edição a estável.
