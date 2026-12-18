# Auditoria da ALIVE Alpha

O [diagnóstico de partida](AUDITORIA_5_INICIAL.md) foi produzido antes das alterações. A referência original está descrita em `docs/inventario-4.json`. O inventário identifica os arquivos, seus tamanhos e hashes e as definições dos módulos Python. `AUDITORIA_INICIAL.md` e `docs/AUDITORIA_3.md` conservam a história anterior. A comparação final por arquivo está em [Arquivos](docs/ARQUIVOS.md).

## Achados e ações

| Área examinada | Alteração e verificação | Risco restante |
|---|---|---|
| Grade e eventos | A pintura anterior substituía a grade. A nova usa mapa de casas e reconciliação. Playwright verificou identidade dos nós e animações. | A mudança de posição ainda percorre 64 casas e há vistas laterais reconstruídas. |
| Resposta e análise | A partida e a revisão disputavam o mesmo motor. O processo de revisão tem orçamento próprio e captura de configuração. | O orçamento de hash não equivale à memória total de processo. |
| Estado e navegação | Versões de sessão, identidade de tarefa, tokens de exercício, contador de navegação e bloqueio da assistência. | Várias abas do mesmo perfil não são uma configuração validada. |
| Histórico e árvore | Sessões originais independentes. Verificação de FEN ao exportar. Corrigido uso de `node.comments` no chess 2.0.0. | Ramos sem movimento não têm nó exportável no PGN. |
| Agenda e títulos | Eventos pessoais e partidas confirmadas. Sem rating nos exercícios repetidos. Pausa sem pontuação nas mesas automáticas. | Não há estudo de validade psicométrica. |
| Arquivos locais | Cópia por SQLite, conferência de integridade, prevenção de destino ocupado e revisão de restauração de ZIP. | Use apenas perfis e motores locais de confiança e faça cópia independente. |
| Áudio e movimento | Controle por categoria, limitação de sobreposição, dois ambientes manuais, síntese e preferência de redução verificadas. | Avaliação auditiva e física ainda necessária. |
| Portabilidade | Lançador, caminhos com acento, arquivos distribuídos, bloqueio de segunda instância e encerramento ensaiados em Wine. | Não há certificação para Windows 10 ou 11. |

## Fontes e autoria

Os fatos dos desafios vêm de `games/classicos.pgn`. O teste `test_historical_lessons` reconstitui cada posição e confere a jogada. Os cabeçalhos Source são referências herdadas. O ensaio verificou a coerência do registro local. Os comentários didáticos explicam pontos observáveis na partida. Não se infere o estilo de toda a carreira de uma pessoa com base em um jogo.

As notas biográficas próprias foram conferidas nos verbetes [Anderssen](https://en.wikipedia.org/wiki/Adolf_Anderssen), [Kieseritzky](https://en.wikipedia.org/wiki/Lionel_Kieseritzky), [Morphy](https://en.wikipedia.org/wiki/Paul_Morphy), [Donald Byrne](https://en.wikipedia.org/wiki/Donald_Byrne), [Fischer](https://en.wikipedia.org/wiki/Bobby_Fischer), [Kasparov](https://en.wikipedia.org/wiki/Garry_Kasparov) e [Topalov](https://en.wikipedia.org/wiki/Veselin_Topalov). As páginas externas são referências opcionais. Não são requisitadas pelo aplicativo. Os retratos e os textos das fontes não foram incorporados.

A auditoria considera os arquivos preservados, leitura estática e verificação dinâmica por amostragem. Não é uma revisão humana de cada linha do runtime, parecer jurídico, auditoria de segurança independente ou medição das outras plataformas. A origem das bibliotecas, do motor, das redes, da fonte e dos dados está em `LICENSE.txt`.

## Montagem e conferência

A distribuição usa o diretório superior `ChessContextLab`. Inclui fontes, runtime, wheel, arquivo oficial do Stockfish, coleções, PGNs, documentos, testes e licenças. São excluídos diretórios pessoais de dados, logs e backups, caches, instância, históricos de desenvolvimento e arquivos extraídos do motor. O motor é extraído no primeiro início. Os bancos de coleção passam por `PRAGMA integrity_check`. O pacote tem verificação de CRC e um arquivo externo `SHA256.txt`. O usuário pode comparar o hash com `Get-FileHash` no PowerShell.
