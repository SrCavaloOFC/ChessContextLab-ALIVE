# Atualizações Oficial e Testes

Cada edição é um produto Tauri separado. Oficial mantém `lab.chesscontext.alive` e o perfil existente. Testes usa `lab.chesscontext.alive.testing`, outro diretório de instalação, outro perfil e outra chave de verificação. Os dois aplicativos podem ficar instalados ao mesmo tempo. A biblioteca original e a interface AUREA permanecem; o painel de atualização fica em **Configurações → Geral**.

O aplicativo consulta seu próprio arquivo em `update-feeds/channels/official.json` ou `testing.json` no GitHub. O Tauri baixa o pacote assinado, verifica a assinatura e sua versão e guarda o pacote verificado para aplicar depois. A ação **Aplicar e reiniciar** exige confirmação, impede atualizações durante uma partida, treino cronometrado, análise ou importação, cria um backup SQLite/PGN e usa a atualização automática do Tauri/NSIS. O usuário não precisa procurar nem executar um instalador manualmente a cada versão. A ativação inicial exige substituir a versão 6.0, que ainda não possui esse recurso. O pacote do canal reutiliza o WebView2 instalado; numa primeira instalação, pode obter esse componente pela internet. O instalador completo padrão mantém a opção de runtime offline.

Os perfis não são sincronizados automaticamente entre os canais. Um erro na cópia de Testes não modifica as partidas e preferências de Oficial. Backups permanecem no perfil do respectivo canal. Downloads e verificações não alteram os arquivos instalados; uma assinatura inválida, interrupção ou erro de rede mantém a versão atual. A edição portátil não aplica o instalador automaticamente em outro diretório.

## Publicação

1. Faça as alterações e os testes em uma branch. O workflow **Windows release** precisa passar no commit exato.
2. Gere e homologue Testes com `build-update-channel.mjs testing <versão> <diretório-absoluto>` e `qualify-update-channel.mjs <diretório>`.
3. `publish-update-channel.mjs testing <diretório>` publica a versão experimental e avança somente o arquivo de Testes.
4. Gere e homologue Oficial a partir do mesmo commit e da mesma versão. `publish-update-channel.mjs prepare-official <diretório>` guarda o candidato em uma release **draft**. Isso não altera o canal oficial.
5. O usuário testa a cópia e aprova explicitamente esse candidato. A aprovação deve identificar versão, commit e hash do instalador de Testes. Somente então `promote-official <diretório> <aprovação.json>` publica o candidato preparado e avança Oficial. Não há recompilação do instalador na promoção.

Nunca aprove uma versão em nome do usuário apenas porque testes automáticos passaram. Uma aprovação vale somente para o candidato identificado. A primeira ativação de Oficial também aguarda a validação do usuário na cópia de Testes.

As versões publicadas são imutáveis e os arquivos dos canais avançam por commit Git atômico. O histórico dos arquivos e das aprovações é preservado na branch `update-feeds`. Uma correção posterior usa um número de versão maior; o aplicativo não faz downgrade automático.

## Assinatura e automação

As chaves de atualização são distintas por canal. As chaves privadas locais ficam fora do repositório, protegidas pelo Windows DPAPI e pelas permissões do usuário. Somente chaves públicas entram no código. Essa assinatura é a autenticação dos pacotes do atualizador; ela não substitui o certificado Authenticode do Windows.

`configure-update-environments.mjs` configura os segredos dos environments `testing` e `official`; Oficial exige revisão do dono do repositório. O workflow **Update channels** permite publicar Testes, preparar o candidato Oficial e promover um candidato já preparado. No PR, somente o dono do repositório pode dispará-lo pelos labels `ccl:publish-testing`, `ccl:prepare-official` e `ccl:promote-official`. Depois da integração na branch padrão, também fica disponível por `workflow_dispatch`.

A promoção pelo workflow baixa os bytes já preparados e recompila somente o verificador a partir do código homologado. Não executa um verificador recebido no pacote. Os comprovantes de testes e hashes precisam corresponder ao candidato; a assinatura é novamente validada pelo próprio plugin Tauri.

## Homologação

Os testes incluem bloqueio por partida ativa, backup antes da instalação, bloqueio de novas gravações durante a troca, interface e confirmação, falhas de conexão, versão assinada, chave do canal, pacote alterado, origem do download, monotonicidade e aprovação do candidato. A troca real de versão é exercitada separadamente no Windows Sandbox, mantendo a instalação e os dados do usuário fora do ambiente de teste.

Referência do protocolo e do mecanismo padrão: https://v2.tauri.app/plugin/updater/.
