# Contribuir

Use um ambiente remoto descartável. Nunca copie segredos de um projeto hospedado para testes. O workflow [Communication](https://github.com/luckadev/blackwire/actions/workflows/verify.yml) cria uma instância Supabase temporária em um runner público padrão e encerra o ambiente com o job. Consulte o arquivo YAML para as versões usadas.

1. Descreva o comportamento esperado e um teste que reproduza o problema. Registre o estado inicial.
2. Execute `npm ci --ignore-scripts` no runner. Use `npm run lint`, `npm run typecheck` e `npm test`. A checagem estrita de tipos cobre o núcleo de normalização e histórico. Os módulos de UI ainda são JavaScript.
3. Rode os testes de servidor só em uma instância vazia de CI. Veja [server/GUESTS.md](server/GUESTS.md). Aplique as migrações na ordem do workflow. Nunca carregue os dados de teste no serviço público.
4. Use `BW_FIXTURES=1` com a chave anônima da instância descartável ao montar o cliente de teste. O pacote normal usa a configuração pública do projeto. Não adicione chaves de serviço. O piloto hospedado consome cota e fica fora da rotina de PR.
5. Teste em larguras de 390, 768, 1024 e 1440 pixels. Confira foco, teclado, nomes acessíveis, contraste, retorno do foco e redução de movimento. Não use a cor como único aviso.
6. Revise RLS, assinaturas, encerramento das trilhas, notificações e expiração antes de pedir revisão. Informe quais cenários não conseguiu avaliar.

Inclua um resumo no changelog e as evidências em docs. Contribuições próprias seguem a licença MIT. Preserve os avisos de terceiros.
