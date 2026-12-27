# Revisão de acesso da alpha.2

Em 27/12/2026, o verificador do projeto Supabase concluiu as verificações de segurança, desempenho e saúde com filtro a partir de aviso. Retornou dois tipos de aviso de segurança. Não houve alerta crítico nessa consulta. O levantamento usou metadados de políticas e totais agregados. Não leu o conteúdo das conversas nem alterou o banco hospedado.

## Acesso de convidados

O [aviso de políticas para convidados](https://supabase.com/docs/guides/database/database-advisors?lint=0012_auth_allow_anonymous_sign_ins) identificou 13 tabelas. O papel `anon` representa acesso sem sessão. Um [convidado autenticado](https://supabase.com/docs/guides/auth/auth-anonymous) recebe o papel `authenticated`. Por isso, permitir leitura a esse papel exige conferir as políticas e as permissões de cada operação.

* No esquema público, RLS estava ativo nas dez tabelas. O papel sem sessão não tinha SELECT ou escrita direta por tabela. O papel autenticado tinha SELECT condicionado a políticas por linha e nenhuma permissão direta de INSERT, UPDATE, DELETE ou TRUNCATE por tabela. As operações da aplicação passam pelas funções do [esquema](../server/schema.sql) e pelas [regras dos convidados](../server/guests.sql).
* Nas duas tabelas cron indicadas, a combinação de acesso ao esquema e privilégios de tabela não dava leitura ou escrita direta a esses dois papéis.
* Na tabela de infraestrutura `realtime.messages`, ambos tinham privilégios de tabela e RLS ativo. A consulta a pg_policies não retornou uma política nessa tabela. Essa tabela trata de [autorização de canais](https://supabase.com/docs/guides/realtime/authorization). O histórico da aplicação fica em `public.messages`, que exige participação ativa na sala e aplica a regra de bloqueio. Revisar os canais antes de introduzir Broadcast ou Presence do serviço.

Os [testes de convidados](../server/guest-test.sql) no [ambiente descartável](https://github.com/luckadev/blackwire/actions/runs/52065129340/job/160986977044) incluem presença antes e depois da amizade, bloqueio, limites de salas, live e moderação. A permissão ampla para sessões autenticadas continua sujeita a revisão a cada mudança. Os testes não garantem ausência de exposição. Não ampliar a cota de [convidados](../server/GUESTS.md) antes de validar proteção contra abuso e definir retenção e exclusão de contas.

## Senhas

A [proteção contra senhas vazadas](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection) está desativada. O provedor exige o plano Pro ou superior para esse recurso. O projeto permanece no plano Free. O acesso por email continua restrito. Não desativar confirmação de email para resolver o limite do serviço de envio. Avaliar os fluxos de cadastro e recuperação antes de abrir a terceiros.

Consulte [segurança e privacidade](../SECURITY.md) e [custos](COSTS.md). O verificador do provedor e estes testes internos têm escopo limitado. A revisão independente permanece pendente.
