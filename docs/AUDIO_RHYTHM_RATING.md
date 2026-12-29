# 6.1.6 — espera, nove efeitos e pontuação por problema

Bots aguardam de 1 a 2 segundos após calcular a resposta, inclusive em partidas com relógio e quando seguem um lance já conhecido. Preferências antigas Instantâneo e Competitivo passam a Natural. Uma configuração personalizada tem mínimo de 1 segundo. Partidas locais e a entrada de lances humanos não recebem essa espera. O relógio continua contando no turno do bot.

Padrão, Metal e Mármore usam somente os nove arquivos fornecidos por pacote: captura, fim, início, lance do adversário, lance próprio, xeque, premove, promoção e roque. Silencioso e os controles de volume permanecem disponíveis. Alertas extras e ambientes sintetizados foram retirados. Preferências antigas de áudio passam a Padrão; dados de perfil, volume, silêncio e componentes visuais das mesas são preservados. A revisão recebe som habilitado na migração; uma escolha posterior de desativá-lo é respeitada.

A revisão com o treinador, suas variantes e a revisão rápida usam os mesmos arquivos dos lances reais. Avanço, retorno e salto direto para um lance reproduzem o efeito correspondente; ir à posição inicial e redesenhar a mesma posição não criam um novo som. A orientação dos problemas também usa esses efeitos, mantendo o avanço por clique.

Efeitos da partida são reproduzidos em sequência, inclusive quando o jogador responde instantaneamente ao bot ou usa premove. Só o áudio aguarda o fim do arquivo anterior; o lance e o relógio não aguardam a reprodução. Cancelar a apresentação ou trocar as preferências descarta também os sons pendentes. A revisão continua seguindo a navegação escolhida pelo jogador.

Em um problema elegível para rating, o primeiro erro cobra 10 pontos. Se a ajuda vier antes do erro — dica, solução ou análise assistida — cobra 15 pontos. A primeira penalidade fica fixa: dicas seguintes, erros, retomada e conclusão não cobram nem devolvem pontos. Uma ajuda após um primeiro lance correto também impede ganho e cobra 15 se ainda não houve penalidade. O limite inferior de rating já existente é mantido. Treino livre, revisão de problemas já praticados e outras modalidades sem rating continuam sem alterar pontos.

O primeiro registro e seu marcador na tentativa são gravados na mesma transação. Falha de gravação reverte ambos. Pedidos repetidos e respostas perdidas não duplicam a pontuação; notas históricas já registradas não são recalculadas. A ajuda deixa o problema aberto e os lances corretos permanecem preservados.

`test-audio-rhythm-rating.mjs` cobre oito grupos: erros repetidos, dicas repetidas, ajuda após progresso, novos problemas/acerto limpo/treino livre, concorrência e falha transacional, migração/nove efeitos, resposta real dos 32 bots/relógio/áudio/entrada humana e revisão dos três pacotes. Integra a qualificação instalada como nona suíte suplementar. O WebView2 nativo também valida o áudio da revisão e a primeira dica sem cobrança repetida ou ganho na conclusão.

Publicar primeiro em Testes; o Oficial exige aprovação do proprietário para o candidato exato.
