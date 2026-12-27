# Auditoria de estabilidade antes da reformulação visual

Este relatório registra a auditoria inicial dos fontes. A homologação posterior
do novo instalador 5.2.1 está em [INSTALLER_5_2_1_REPORT.md](INSTALLER_5_2_1_REPORT.md),
com comprovantes próprios e a atualização preservando os dados da versão 5.2.0.

Base: FLOW 5.2, commit `48d8b68`. Correções funcionais em `6bd8244`.
Os testes usam perfis isolados. Esta etapa não muda o visual, os recursos,
as coleções ou o esquema dos bancos pessoais.

## Problemas reproduzidos e corrigidos

| Problema | Reprodução | Correção |
|---|---|---|
| Lance confirmado ficava ausente da tela | Servidor executa e4; a resposta HTTP é descartada | Consultar o estado salvo antes de liberar os controles |
| Ajuda Blind não aparecia no contador | Ajuda é gravada; sua resposta é perdida | Recuperar revisão e contador persistidos |
| Abandono continuava parecendo uma partida ativa | Resultado salvo no servidor, resposta descartada | Recuperar o resultado e atualizar revisão e ações |
| Nova partida criada ficava inacessível na tela anterior | Resposta de criação é perdida | Consultar a partida ativa e abri-la |
| Erro HTTP com HTML exibia detalhes técnicos de JSON | Resposta 503 contém HTML | Mensagem compreensível de resposta inválida |
| Falha atrasada do destaque escapava após navegação | Destaque falha depois da troca de página | Conter a falha e verificar contexto e presença do elemento |

A recuperação faz somente consultas. Não repete automaticamente uma jogada,
ajuda, abandono ou criação de partida cujo resultado seja incerto. Os testes
contam os pedidos enviados e comparam a tela com o estado real do backend.
Rejeições JSON mantêm a explicação original. Uma falha também na consulta de
recuperação libera os controles; o retorno da comunicação é testado sem duplicar
o lance. Contra bot, a consulta e o acompanhamento da resposta são retomados.

Evidência anterior às correções: `reports/stability-before.json` e
`reports/stability-intermediate.json`. A segunda captura reproduz especificamente
a rejeição tardia do destaque. Os resultados atuais ficam em
`reports/stability-regression` e `reports/stability-additional`.

## Validação

Resultado local: **19 suítes aprovadas**, dez cenários novos de falha aprovados,
45 grupos FLOW aprovados e teste nativo Windows aprovado, sem erros JavaScript.

A regressão completa inclui API/UI ALIVE, MIND, aprendizado, sessões assistidas,
Journey, relatórios, finais, categorias especiais, dicas, layout, narração,
Studio, expressões, raízes MultiPV, Syzygy, inicialização, Ollama real e os dez
cenários novos de falha. Os recibos registram o código e os executáveis utilizados.
O sumário verificável fica em `reports/stability-summary.json`.

Os quatro grupos FLOW verificam movimentos (15), configurações/áudio (8), bots
(7) e corridas (15). O teste nativo usa o backend Rust homologado com os recursos
web corrigidos desta branch. Rust, Tauri, identificador do perfil e esquema SQLite
não foram alterados. Isso valida as correções no código; não homologa um novo
instalador. Os instaladores e ZIPs da entrega anterior permanecem preservados.

Para repetir a regressão, compile os executáveis de desenvolvimento/release,
instale as dependências de teste e configure os oráculos e o provedor local
conforme os scripts existentes. Em PowerShell:

```powershell
$env:CCL_REGRESSION_MODE = 'stability'
$env:CCL_PYTHON = 'C:/caminho/python.exe'
# CCL_OLLAMA_RUNTIME, CCL_OLLAMA_TEST_ROOT e CCL_OLLAMA_OFFLINE
# selecionam o runtime/modelo local previamente preparado.
node scripts/qualify-flow-regression.mjs
```

`CCL_ALIVE_APP` permite escolher o backend. O modo stability usa os recursos web
do checkout e relatórios separados, sem depender do staging privado de releases.

## Limites

Os cenários testados não constituem prova de ausência de todos os bugs. Falhas de
comunicação foram injetadas de forma controlada; não foi simulada toda combinação
de disco, driver, hardware ou queda de energia. A próxima mudança visual deve
preservar estes testes de comportamento, os dados e a cobertura de acessibilidade.
