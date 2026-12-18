# Progresso e retomada

A versão de trabalho é 5.0 ALIVE Alpha. O executável de entrada segue sendo `iniciar.bat`. O diretório raiz contém o código completo. Não é necessário remontar o projeto de uma conversa.

1. Leia [Relatório](RELATORIO.md) e [Limitações](KNOWN_ISSUES.md). Use [Arquivos](docs/ARQUIVOS.md) para localizar modificações, `docs/inventario-4.json` para comparar a base e `docs/calibracao-5.json` para reproduzir os 124 jogos.
2. A referência é o ZIP preservado da 4.0 Alpha. As 70 verificações anteriores passaram antes do trabalho. As mudanças estão no esquema 5. Não rebaixe `user_version` e não grave na instalação antiga. Migre para destino novo.
3. A entrega executa o percurso integrado, incluindo geração de mídia. Os detalhes e os comandos ficam em [Testes](TEST_REPORT.md). O aplicativo original usava a mesma instância de motor em revisão e partida. Preserve a separação e a validação dos identificadores ao continuar.
4. Para reprovar uma regressão, repita a sequência do rival, jogue um lance, abandone, espere a revisão, crie um ramo, volte à origem, investigue e salve a decisão. Refaça o exercício e confirme a Jornada. Exporte a posição. Em outra série, interrompa e retome uma mesa entre bots e valide a sequência gravada.
5. O próximo marco é uma Alpha validada em Windows nativo. Não promova para Beta por contagem de funções. Compare a base do usuário se uma cópia diferente ficar acessível. Consulte [Próximos passos](NEXT_STEPS.md).
