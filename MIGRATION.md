# Atualização para FLOW 5.2

A identidade do aplicativo, executável, perfil e diretório de dados permanecem os
mesmos da edição Rust/Tauri v2. O esquema legado `user_version=5` e a extensão
`mind_schema=1` são preservados. As novas preferências são chaves JSON aditivas;
as preferências desconhecidas e os dados existentes continuam armazenados.

Não há migração destrutiva de partidas, progresso, notas, análises, estudos ou
estatísticas. As migrações MIND anteriores ainda fazem os backups necessários se
detectarem uma extensão incompleta. Uma atualização de 5.1.1, com o esquema já
completo, não precisa criar outra extensão SQLite. Backups existentes permanecem
disponíveis, assim como a exportação/restauração do perfil.

O instalador mantém a opção de instalação por usuário. Desinstalar os binários
preserva o perfil; reinstalar recupera seus dados. A homologação deve conferir a
atualização real a partir de 5.1.1, além da instalação limpa. O resultado
desses testes é vinculado ao SHA-256 do instalador no recibo de qualificação; a
existência desta documentação não substitui o teste real.

Os artefatos 5.1.0 e 5.1.1 anteriores são preservados. Não restaurar uma cópia sobre
um perfil aberto nem tentar abrir dados de esquema desconhecido: o programa
continua recusando uma versão de esquema incompatível sem apagá-la.
