# Chess Context Lab — FLOW 5.2.1

Atualização de estabilidade antes da reformulação visual. Mantém a interface,
as opções, as coleções, o identificador do aplicativo e o esquema dos dados.

Corrige a recuperação da tela quando o servidor confirma uma jogada, ajuda
Blind, abandono ou criação de partida e a resposta se perde. A recuperação usa
consultas ao estado salvo, sem repetir automaticamente operações de escrita.
Também melhora a mensagem para respostas HTTP inválidas e contém falhas tardias
do destaque da página inicial após navegação.

A auditoria e os casos reproduzidos estão em BUG_AUDIT_REPORT.md. O instalador
5.2.1 tem recibos próprios com SHA-256, testes nativos, testes de instalação e
atualização; resultados de versões anteriores não qualificam este arquivo.

A assinatura pública de produção continua indisponível. Esta atualização não
introduz a nova identidade visual.
