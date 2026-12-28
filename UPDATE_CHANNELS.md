# Atualizações Oficial e Testes

Cada edição é um produto Tauri separado. Oficial mantém `lab.chesscontext.alive` e o perfil existente. Testes usa `lab.chesscontext.alive.testing`, outro diretório de instalação, outro perfil e outra chave de verificação. Os dois aplicativos podem ficar instalados ao mesmo tempo. A biblioteca original e a interface AUREA permanecem; o painel de atualização fica em **Configurações → Geral**.

O aplicativo consulta seu próprio arquivo em `update-feeds/channels/official.json` ou `testing.json` no GitHub. O Tauri baixa o pacote assinado, verifica a assinatura e sua versão e guarda o pacote verificado para aplicar depois. A ação **Aplicar e reiniciar** exige confirmação, impede atualizações durante uma partida, treino cronometrado, análise ou importação, cria um backup SQLite/PGN e usa a atualização automática do Tauri/NSIS. O usuário não precisa procurar nem executar um instalador manualmente a cada versão. A ativação inicial exige substituir a versão 6.0, que ainda não possui esse recurso. O pacote do canal reutiliza o WebView2 instalado; numa primeira instalação, pode obter esse componente pela internet. O instalador completo padrão mantém a opção de runtime offline.

Os perfis não são sincronizados automaticamente entre os canais. Um erro na cópia de Testes não modifica as partidas e preferências de Oficial. Backups permanecem no perfil do respectivo canal. Downloads e verificações não alteram os arquivos instalados; uma assinatura inválida, interrupção ou erro de rede mantém a versão atual. A edição portátil não aplica o instalador automaticamente em outro diretório.

## Publicação

1. Faça as alterações e os testes em uma branch. O workflow **Windows release** precisa passar no commit exato.
2. Execute **Update channels → testing**, informando o commit aprovado no CI, ou aplique o label `ccl:publish-testing` no PR. O workflow gera, instala e homologa o candidato, publica somente Testes e faz uma atualização real em outra máquina descartável.
3. A atualização de Testes precisa passar com o hash exato desse instalador. A evidência fica em um artefato cujo nome identifica canal, versão, commit e hash. Um workflow falho, artefato expirado ou outro pacote não autoriza a etapa seguinte.
4. Execute **prepare-official** ou aplique `ccl:prepare-official`. O workflow exige a evidência de Testes, gera e homologa Oficial do mesmo commit e guarda seus bytes em uma release **draft**, sem alterar o canal oficial.
5. Teste a cópia e execute **promote-official** ou aplique `ccl:promote-official`. O resumo do workflow mostra a versão e os hashes fixados. O job para no environment **official**: use **Review deployments** e aprove somente depois de testar essa versão. O workflow confere o registro real dessa aprovação antes de publicar. Não há recompilação do instalador na promoção.
6. Depois da promoção, outra máquina descartável repete a atualização pelo canal Oficial e guarda seu resultado. Falhas aparecem no workflow; não há downgrade automático.

A aprovação fica vinculada à versão, ao commit, ao hash de Testes, ao hash Oficial e ao identificador da release preparada. Alterar qualquer um desses dados invalida a promoção pendente. A conta revisora exigida é a do dono do repositório. A automação nunca envia uma aprovação de deployment em nome do usuário.

Nunca aprove uma versão em nome do usuário apenas porque testes automáticos passaram. Uma aprovação vale somente para o candidato identificado. A primeira ativação de Oficial também aguarda a validação do usuário na cópia de Testes.

As versões publicadas são imutáveis e os arquivos dos canais avançam por commit Git atômico. O histórico dos arquivos e das aprovações é preservado na branch `update-feeds`. Uma correção posterior usa um número de versão maior; o aplicativo não faz downgrade automático.

Incremente a versão antes de publicar outra atualização em Testes. Para repetir uma verificação sem publicar, use **verify-only**. Se a publicação de Testes já terminou e apenas a atualização real falhou, use **Re-run failed jobs** no mesmo workflow: os artefatos originais serão reutilizados, sem reconstruir ou substituir o pacote publicado.

## Assinatura e automação

As chaves de atualização são distintas por canal. As chaves privadas locais ficam fora do repositório, protegidas pelo Windows DPAPI e pelas permissões do usuário. Somente chaves públicas entram no código. Essa assinatura é a autenticação dos pacotes do atualizador; ela não substitui o certificado Authenticode do Windows.

`configure-update-environments.mjs` configura `testing`, `official-build` e `official`. `official-build` assina e homologa o rascunho; **official** é a barreira de revisão para publicar. Somente o dono pode iniciar o workflow por label ou pela página Actions. A opção **verify-only** e o label `ccl:verify-updates` executam a homologação completa sem publicar uma versão nem avançar os arquivos de canal.

A promoção pelo workflow baixa os bytes já preparados e recompila somente o verificador a partir do código homologado. Não executa um verificador recebido no pacote. Os comprovantes de testes e hashes precisam corresponder ao candidato; a assinatura é novamente validada pelo próprio plugin Tauri.

## Homologação

**Windows release** roda em cada PR e em cada alteração de `main`. Instala a versão candidata sobre a edição anterior, confere os dados e extrai um backup para validar seu conteúdo. Depois executa a mesma rodada de sete suítes: retorno das peças, movimentos, interface do atualizador, seis verificações de assinatura, regras de publicação e dois testes nativos no WebView2. Há casos para o final de torres relatado, rejeições consecutivas, respostas atrasadas, falhas HTTP, cancelamento de promoção e roque correto. Os dados de jogadas ficam em perfis temporários.

`qualify-update-channel.mjs` exige esses sete comprovantes e o teste do instalador com preservação dos dados. O publicador recusa evidência parcial. Assinaturas de teste usam bytes e assinaturas públicas fixas; os testes de PR não recebem chaves privadas.

A troca real pelo Tauri roda depois de publicar Testes e depois de promover Oficial: download assinado, bloqueio por partida e treino cronometrado, retomada do pacote, backup e reinício. O baseline `0.0.0` serve apenas para essa máquina de teste; nunca é uma versão pública. O runner Windows do GitHub já é uma VM descartável, portanto não depende de Windows Sandbox ou virtualização aninhada. O script recusa instalações ou perfis de jogador já existentes.

Os artefatos `ccl-windows-qualification`, `ccl-channel-qualification` e os diagnósticos de atualização guardam relatórios, logs e capturas, inclusive quando um teste falha. A retenção é de 30 dias. Se a evidência de Testes expirar antes da aprovação, execute **retest-testing** (ou `ccl:retest-testing`) com o commit dessa versão: o pacote publicado é baixado e reutilizado, sem reconstrução ou republicação. Falhas anteriores à promoção mantêm Oficial inalterado.

Referência do protocolo e do mecanismo padrão: https://v2.tauri.app/plugin/updater/.
