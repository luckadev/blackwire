# Acesso de convidados

## Como funciona

A entrada usa [signInAnonymously](https://supabase.com/docs/guides/auth/auth-anonymous). O Supabase cria um usuário com ID próprio e sessão autenticada. A pessoa não fornece email e não recebe uma identidade verificada. O aplicativo deve exigir uma ação explícita para criar a conta e avisar antes de sair.

> Seu acesso de convidado fica neste dispositivo. Se sair ou apagar os dados do aplicativo, você perde o acesso à conta.

A recuperação por email e o acesso de outro dispositivo exigem uma identidade permanente. Para uma futura conversão, [vincular uma identidade](https://supabase.com/docs/guides/auth/auth-anonymous/convert) na sessão existente e conferir se o ID continua o mesmo. O uso de OAuth exige provedor configurado, lista restrita de redirecionamentos, PKCE e vínculo manual habilitado. Não iniciar um segundo cadastro para promover a sessão.

## Implantação

1. Em CI com Supabase descartável, executar os arquivos na ordem abaixo. Os testes inserem identidades sintéticas, simulam os papéis do banco e fazem rollback. Eles não verificam a API Auth por HTTP.
2. No projeto dedicado, aplicar apenas as duas migrações em ordem, cada uma uma única vez. O esquema privado `bw` deve ficar fora do PostgREST. A segunda migração para se já houver identificadores com o prefixo reservado `guest_`. Conferir eventuais conflitos sem renomear contas automaticamente.
3. Atualizar os clientes para buscar `presence(id,last_seen)` separadamente. A coluna `profiles.last_seen` deixa de existir. Usar `touch()` uma vez por minuto com o aplicativo visível. Recarregar perfis e encerrar as conexões de mídia sem autorização quando chegar uma mudança em `changes`.
4. Habilitar Anonymous Sign-ins só depois dos testes e da atualização do cliente. Manter a confirmação de emails. Fazer dois acessos reais de convidado em clientes separados, conferir IDs distintos, amizade, chat e encerramento. O teste de cota deve continuar restrito ao ambiente descartável.

```sh
psql -v ON_ERROR_STOP=1 "$DB_URL" -f server/schema.sql -f server/guests.sql \
  -f server/test.sql -f server/guest-test.sql
```

## Limites e permissões

O projeto aceita até 24 cadastros de convidado por dia UTC após a ativação da migração. Um [gatilho em auth.users](https://supabase.com/docs/guides/auth/managing-user-data) atualiza o contador diário de forma atômica na transação do cadastro. O gatilho só dispara para inserções com `is_anonymous=true`. A cota cheia rejeita a transação com o código SQL `BW024`. A API Auth pode devolver uma mensagem genérica de erro de banco. Um erro de cadastro isolado não prova que a cota acabou. Consultar apenas o total em `bw.guest_days`. Não registrar dados de contas.

O servidor consulta `auth.users.is_anonymous`. A [documentação de controle de acesso](https://supabase.com/docs/guides/auth/auth-anonymous/access-control) explica por que o papel `authenticated` sozinho não separa convidados de usuários permanentes. Só o servidor escolhe o identificador de convidado, formado por `guest_` e os primeiros 16 caracteres hexadecimais do UUID. O nome de exibição é livre e não comprova identidade.

| Operação | Convidado |
| --- | --- |
| Amizade e convites | Até 3 pedidos de amizade e 6 convites enviados por minuto |
| Salas próprias | Uma sala privada e um grupo, cada um com até 4 pessoas contando o criador e convites pendentes |
| Salas de terceiros | Entrada por convite, incluindo comunidades. A pessoa só pode ler o histórico após aceitar |
| Conversas diretas | Exigem amizade aceita, sem bloqueio de nenhum lado |
| Comunicação | 20 mensagens e 180 eventos de negociação de mídia por minuto. Permite voz, câmera e assistir a lives |
| Restrições | Não cria comunidades nem salas de música, não inicia lives, não recebe cargo de moderador e não promove ou expulsa membros |

A presença só aparece para o próprio usuário e para amigos aceitos. Para bloquear alguém, é preciso haver pedido de amizade, amizade ou sala compartilhada com ambos os membros ativos. Um bloqueio novo sinaliza aos dois usuários que os dados mudaram. Esse aviso não contém o motivo da mudança. O bloqueio corta acesso a mensagens e sinalização entre as partes. Um canal P2P já negociado precisa ser fechado no cliente.

## Riscos operacionais

Os limites por operação só contam transações concluídas. Uma única pessoa ainda pode esgotar a cota de novos convidados. Avaliar [CAPTCHA](https://supabase.com/docs/guides/auth/auth-captcha) nos clientes e testar as WebViews antes de ativá-lo. Em caso de abuso, desativar novos acessos anônimos no painel. Isso não remove contas existentes nem encerra as sessões em andamento.

O Supabase não apaga convidados automaticamente. O limite diário não contém o crescimento acumulado de mensagens e contas. A exclusão de um perfil proprietário pode apagar salas e históricos por cascata. Antes de qualquer remoção, definir retenção, avisos e transferência de propriedade. Não executar limpeza em massa. Os testes de banco não medem essas políticas em uso real.
