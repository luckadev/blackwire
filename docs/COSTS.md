# Orçamento de operação

A interface da alpha.9 usa SVG e Web Audio no cliente, sem biblioteca, serviço de áudio, servidor de imagens ou plano adicional. O canal de contatos assina também inserções de mensagens visíveis pela política de acesso para contar novidades nas demais salas. Na sala aberta, esse evento também pode chegar pelo canal da conversa. O cliente elimina o aviso duplicado por ID. As entregas consomem a franquia Realtime. As contagens visuais não medem a cota. Os ensaios usam instâncias descartáveis nos runners padrão do repositório público, sem criar contas no projeto hospedado.

Cotas consultadas em 27 de dezembro de 2026. O BLACKWIRE tem teto adicional de R$ 0. As cotas abaixo pertencem aos provedores. Não representam capacidade testada nem consumo medido do aplicativo. Antes de cada implantação, conferir plano e saldo real. Se o recurso exigir faturamento, interromper a ativação. Não depender de períodos de teste.

## Serviços de dados

| Serviço | Franquia e consequência para o projeto |
| --- | --- |
| [Supabase Free](https://supabase.com/pricing) | Até dois projetos ativos. Após uma semana de inatividade o serviço pode pausar. Banco de 500 MB por projeto. A organização compartilha 50 mil usuários ativos/mês, 1 GB em arquivos, saída mensal de 5 GB sem cache e outros 5 GB com cache. |
| [Realtime](https://supabase.com/docs/guides/realtime/limits) e [Edge Functions](https://supabase.com/docs/guides/platform/billing-on-supabase) | 200 conexões simultâneas, 100 mensagens por segundo e 20 eventos de presença por segundo. Por mês, 2 milhões de mensagens e 500 mil invocações de funções. Cada [alteração do banco](https://supabase.com/docs/guides/platform/manage-your-usage/realtime-messages) conta uma vez por destinatário. Usar o canal para sinalização e dados da sala. Um [worker Edge Free](https://supabase.com/docs/guides/functions/limits) dura até 150 s, com 2 s de CPU e 256 MB. |
| [Supabase Auth](https://supabase.com/docs/guides/auth/auth-smtp) | SMTP padrão só atende a equipe, até 2 emails/h. Para verificar emails e recuperar contas fora da equipe, configurar um remetente gratuito autorizado. |
| [Firebase Spark](https://firebase.google.com/pricing) | Alternativa com 100 conexões simultâneas no Realtime Database, 1 GB armazenado e 10 GB/mês de download. FCM gratuito. [Auth](https://firebase.google.com/docs/auth/limits) permite 1.000 emails de verificação e 150 de recuperação por dia. [Cloud Storage exige Blaze](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024), fora do orçamento. |
| [Cloudflare Workers Free](https://developers.cloudflare.com/workers/platform/pricing/) | Alternativa com 100 mil requisições/dia e 10 ms de CPU/invocação. [Durable Objects SQLite](https://developers.cloudflare.com/durable-objects/platform/pricing/) para WebSockets com hibernação tem cotas próprias de 100 mil requisições e 13 mil GB·s/dia. [D1](https://developers.cloudflare.com/d1/platform/pricing/) permite 5 milhões de linhas lidas e 100 mil escritas por dia, 5 GB no total. Essa opção exigiria adaptar a camada de identidade e autorização. |

O banco limita cada conta a 60 mensagens e 240 sinais de mídia por minuto. Cada sala aceita até 32 membros, contando convites. Esses limites reduzem abuso individual. Uma combinação de várias contas ou muitas entregas pode esgotar a franquia bem antes do limite de conexões. Por exemplo, 1.000 inserções entregues a dez assinantes geram 10 mil eventos, além do tráfego de presença e negociação de mídia.

## Mídia

Começar com chamadas WebRTC entre duas pessoas. Só trocar ICE após aceite, pois os participantes [podem conhecer o IP](https://www.w3.org/TR/webrtc/#revealing-ip-addresses) um do outro. O [STUN público gratuito](https://developers.cloudflare.com/realtime/turn/faq/) usa [stun.cloudflare.com na porta 3478](https://developers.cloudflare.com/realtime/turn/). Sem TURN algumas redes restritivas impedem chamadas. Preservar o chat e avisar sobre essa falha.

[TURN e SFU da Cloudflare](https://developers.cloudflare.com/realtime/sfu/platform/pricing/) dividem 1.000 GB/mês e cobram US$ 0,05/GB excedente. Manter desligados. [Open Relay](https://www.metered.ca/tools/openrelay/) oferece 20 GB/mês com conta. [LiveKit Build](https://docs.livekit.io/deploy/admin/quotas-and-limits/) bloqueia novas solicitações ao esgotar 5.000 minutos de participante ou 50 GB de saída mensais. Ambos exigem autorização, verificação do plano e credenciais protegidas.

O servidor limita a mídia a quatro participantes ativos por sala, incluindo espectadores. É uma precaução inicial. A 1 Mbit/s de vídeo por destinatário, uma live P2P para três espectadores exigiria cerca de 3 Mbit/s de upload do apresentador, antes de somar áudio e protocolos. Essa estimativa precisa de validação em redes reais.

## Compilação e distribuição

Usar apenas [runners padrão de repositório público](https://docs.github.com/en/actions/reference/runners/github-hosted-runners), com aceleração Android no Linux e Windows x64. O [limite por job](https://docs.github.com/en/actions/reference/limits) é de seis horas. Evitar retenção de artefatos e não ampliar [cotas de cache](https://docs.github.com/en/billing/concepts/product-billing/github-actions). [Releases](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases) aceitam até 1.000 arquivos por versão, cada um abaixo de 2 GiB. Nunca hospedar o serviço em Actions.

## Controle de uso

Acompanhar no painel da organização o tamanho do banco, o tráfego, as conexões e as mensagens. Quando uma cota chegar a 70%, revisar retenção e volume de eventos. A 90%, restringir novos ingressos e uploads. Esses procedimentos são manuais até que haja monitoramento automatizado. Registrar no checkpoint apenas totais agregados e manter os serviços fora de planos cobrados por uso.

## Medição do piloto

Na consulta agregada de 27/12/2026 às 05h30 UTC, o projeto registrou seis convidados no dia, de 24 permitidos. O banco ocupava 13.063.859 bytes segundo pg_database_size e as dez tabelas do esquema público tinham RLS habilitado. Isso equivale a 25% da cota interna diária de cadastro e aproximadamente 13,1 MB de banco, incluindo objetos de sistema. Essa consulta não mede tráfego ou consumo mensal da organização. Os ensaios hospedados tiveram contas sintéticas próprias e foram encerrados. Sair não apaga perfis ou mensagens. A massa de teste descartável de CI não ocupa o banco hospedado.

O [EXE e o APK da alpha.1](../benchmarks/alpha-1.md) ocupam 37.722.767 bytes somados. O verificador de downloads não depende de plano pago e não executa os arquivos baixados. Não ativar ensaios recorrentes no backend hospedado sem orçamento de cota e uma política de retenção.


## Após a avaliação alpha.2

Na consulta agregada de 27/12/2026 às 06h09 UTC, o piloto tinha nove novos convidados de 24 permitidos no dia, ou 37,5% da cota interna. O banco ocupava 13.104.819 bytes segundo pg_database_size. As dez tabelas do esquema público tinham RLS habilitado. Os [testes dos instaladores](../benchmarks/alpha-2.md) usaram duas contas sintéticas nos APKs e uma no Windows. As três sessões foram encerradas. As contas e mensagens de teste ainda ocupam espaço. Os dois arquivos de instalação desta versão ocupam 37.733.080 bytes no total. Nenhuma mudança de plano ou contratação. Tráfego, armazenamento e consumo mensal da organização não foram medidos por essa consulta.

## Após a avaliação alpha.5

Em 27/12/2026 às 18h47 UTC, o piloto registrava 18 convidados novos no dia, de um limite interno de 24. Foram usados 75% do limite diário. Havia 15 antes dos testes dos pacotes públicos da alpha.5. A atualização do Windows usou uma conta de teste, e o ensaio do APK com Chromium usou duas. Os três acessos de teste foram encerrados. A saída não exclui os dados nem libera uma vaga na cota diária. O banco ocupava 13.235.891 bytes segundo pg_database_size. As dez tabelas do esquema público estavam com RLS habilitado. Esta consulta agregada não mede o consumo mensal de tráfego, armazenamento, Realtime ou minutos do Actions.

Os [instaladores da alpha.5](../benchmarks/alpha-5.md) somam 37.699.345 bytes. O projeto usou runners padrão em repositório público e o serviço Supabase Free dedicado. A validação de voz e câmera usa um relay e uma instância de teste descartáveis no runner. O piloto publicado não depende de uma instância sempre ligada no Actions. Custo adicional obrigatório de R$ 0, sem contratação, compra ou troca de plano neste ciclo.

## Ensaios de permissão e de acesso depois da alpha.5

A consulta agregada de 27/12/2026 às 19h05 UTC registrou as mesmas 18 entradas de convidado no dia, 13.235.891 bytes no banco e RLS nas dez tabelas públicas. A contagem de convidados é um limite da aplicação, separado dos limites do provedor. O laboratório usou serviços descartáveis no GitHub Actions. Não houve contratação nem uso de convidados adicionais para testar as mudanças de mídia. A leitura não informa quanto resta nas franquias mensais.

## Publicação da alpha.6

O [EXE e o APK](../benchmarks/alpha-6.md) somam 37.712.696 bytes. A [execução de publicação](https://github.com/luckadev/blackwire/actions/runs/52157776940) usou os runners padrão do GitHub Actions e serviços de laboratório restritos ao runner.

Em 27/12/2026 às 19h19 UTC, a contagem do piloto permanecia em 18 convidados novos, de um limite diário de 24 para o conjunto dos usuários. O banco registrou 13.235.891 bytes e RLS nas dez tabelas públicas. O levantamento não informa as franquias mensais restantes. O custo adicional obrigatório deste ciclo foi de R$ 0.

## Laboratório de tela no Android

Em 27/12/2026 às 19h45 UTC, o projeto dedicado registrou 18 novos convidados de um limite de 24 por dia UTC, 13.244.083 bytes no banco e RLS nas dez tabelas públicas. São valores agregados do piloto. As cotas mensais restantes não foram medidas. O [laboratório](../benchmarks/android-projection.md) usou serviços descartáveis, sem provisionar relay público ou plano pago. Custo adicional obrigatório de R$ 0.

## Encerramento remoto e avaliação do compartilhamento

Em 27/12/2026 às 20h25 UTC, a leitura agregada do piloto indicou 18 de 24 convidados no dia, 13.244.083 bytes no banco e RLS nas dez tabelas públicas. A consulta não mede a franquia mensal de tráfego. Os testes de comunicação usaram instâncias descartáveis e runners públicos padrão. A instalação do APK separado conferiu o login sem criar conta. O pacote usado durante o desenvolvimento deu lugar à [alpha.7](ANDROID-SCREEN.md). A publicação usa artefatos temporários com retenção de um dia. Custo adicional obrigatório de R$ 0.

## Publicação da alpha.7

Em 27/12/2026 às 21h13 UTC, após a [conferência dos sete downloads](https://github.com/luckadev/blackwire/actions/runs/52172100459/job/161329356486) e a [instalação dos pacotes públicos](https://github.com/luckadev/blackwire/actions/runs/52172138169), o banco ocupava 13.252.275 bytes. O contador continuava em 18 de 24 novos convidados no dia. As dez tabelas públicas estavam com RLS habilitado. O laboratório usa serviços temporários em runners padrão. Os artefatos intermediários de publicação têm retenção de um dia. Não foram contratados serviços, planos pagos ou certificados. Custo adicional obrigatório de R$ 0. A leitura não informa consumo mensal de tráfego, Realtime, armazenamento, minutos ou cotas da organização.

O [ciclo da alpha.8](../benchmarks/alpha-8.md) usou apenas runners padrão do GitHub em repositório público e o projeto Supabase Free. Em 2026-12-27 22:17 UTC, o banco ocupava 13260467 bytes. Havia 18 novos convidados no dia, de um máximo de 24, com RLS habilitado nas dez tabelas públicas. A leitura é agregada. Nenhuma franquia mensal de rede ou de armazenamento foi inferida a partir desse retrato. Custo adicional obrigatório de R$ 0.

No ciclo de [pausa do vídeo recebido](../benchmarks/receiver-video.md), os ensaios usaram serviços temporários nos runners padrão. Não foi criada outra conta de teste no piloto. Em 2026-12-27 22:44 UTC, o banco ocupava 13.268.659 bytes. O contador diário permanecia em 18 de 24 convidados. As dez tabelas públicas tinham RLS ativo. A consulta não mede tráfego mensal, usuários ativos no mês nem franquias compartilhadas. Custo adicional obrigatório de R$ 0.

Na [medição da cadência por destinatário](../benchmarks/receive-rate.md), os testes usaram runners padrão, autenticação temporária e um relay local ao laboratório. Em 2026-12-27 23:28 UTC, o banco do piloto ocupava 13.383.347 bytes. O contador diário continuava em 18 de 24 convidados. As dez tabelas públicas tinham RLS ativo. A consulta agregada não informa o uso mensal de tráfego nem as demais cotas da organização. O piloto continua sem relay de produção e com custo adicional obrigatório de R$ 0.


## Avaliação alpha.9

Os [instaladores](../benchmarks/alpha-9.md) somam 37758735 bytes. A [compilação](https://github.com/luckadev/blackwire/actions/runs/52193391036) e a [conferência pública](https://github.com/luckadev/blackwire/actions/runs/52195015308) usaram runners padrão do repositório público. O custo adicional obrigatório permanece em R$ 0. Os ensaios com Supabase descartável não medem o saldo de tráfego do projeto hospedado.
