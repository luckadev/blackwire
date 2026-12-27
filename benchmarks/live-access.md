# Atualização de acesso durante a live

## Cenário de controle

No [ensaio com o cliente da alpha.5](https://github.com/luckadev/blackwire/actions/runs/52155835282/job/161277170490), três contas de teste abriram um grupo em uma instância descartável. O proprietário promoveu outro membro, que iniciou a live. O espectador recebeu áudio e vídeo por WebRTC. Quando o proprietário retirou o cargo, o teste atrasou a resposta de membros ao apresentador e devolveu HTTP 503 ao espectador. O teste esperou 7,5 segundos pelo encerramento no espectador. Os dois participantes ainda tinham um par conectado no diagnóstico de falha.

A [correção de presença](media-controls.md) já permite aplicar o novo cargo quando só a presença falha. A falha de leitura de membros é outra situação. Até a alpha.5, **encerre a live e confirme a saída dos espectadores antes de alterar cargos**.

## O que muda no cliente

A consulta de perfis, contatos, salas, membros e bloqueios forma um conjunto. Se uma dessas leituras falhar ou o conjunto ficar pendente por 10 segundos, o aplicativo interrompe a live local. Essa regra vale também para quem assiste e para pedidos de entrada em andamento. O cliente fecha os pares e interrompe a mídia local antes de esperar a resposta de saída. Se os dados ainda estiverem desatualizados, a próxima tentativa exige uma nova consulta antes de pedir câmera ou microfone ou de iniciar a sinalização. A presença online continua opcional.

A aplicação usa [AbortController nas consultas do Supabase](https://supabase.com/docs/reference/javascript/using-modifiers-abortsignal) e um temporizador no cliente. O intervalo começa na consulta, não no instante da alteração de cargo no servidor. O temporizador não é uma garantia de revogação em dez segundos. Uma WebView suspensa pode executar o código mais tarde. [A entrega de mudanças](https://supabase.com/docs/guides/realtime/postgres-changes#database-instance-and-realtime-performance) também pode demorar. Uma falha em uma consulta do conjunto, mesmo de contatos, pode interromper uma live ainda autorizada. A retomada requer outra ação do usuário.

## Verificação

O [teste de grupo](../tests/group-voice.mjs) retém as conexões e faixas por referência para verificar o encerramento. O laboratório confirma que as faixas remotas terminam, os dois reprodutores são desligados e uma nova tentativa não cria outro par com os dados antigos. No apresentador, o teste observa quando a faixa de câmera termina. A recuperação da lista deve refletir o novo cargo sem retomar a captura. Os mesmos clientes voltam a conversar por voz.

O [teste da correção](https://github.com/luckadev/blackwire/actions/runs/52156138360/job/161278164541) passou. O espectador encerrou a recepção e a tentativa com dados desatualizados não criou outro par. A câmera terminou no apresentador. Após a recuperação, o cargo refletiu a alteração e os três clientes estabeleceram seis fluxos de entrada de voz. Quando uma pessoa foi removida, as duas conexões com ela terminaram e a conversa entre as outras duas continuou.

## Entrada sem confirmação do servidor

Na [primeira execução](https://github.com/luckadev/blackwire/actions/runs/52156535912/job/161279404073), o teste falhou ao liberar uma requisição retida. O [controle com diagnóstico separado](https://github.com/luckadev/blackwire/actions/runs/52156846913/job/161280392716) confirmou que as duas faixas locais continuavam ativas após 18.506 ms. Não havia outro par conectado. A observação demonstra captura local e não demonstra transmissão para outro cliente.

Na alpha.6, a espera pela confirmação inicial da chamada tem prazo próprio de 15 segundos. Ele começa após as perguntas de câmera e microfone, quando o cliente envia o registro à sala. O prazo também vale para a entrada em voz e vídeo. Se a confirmação não chegar, o cliente interrompe as faixas e sai. Se o servidor confirmar depois da saída, o cliente tenta liberar o registro pelo identificador daquela sessão. A aplicação não reabre câmera nem microfone. Uma falha de rede ou de autorização pode impedir a limpeza remota. O servidor expira registros inativos após 90 segundos.

No [ensaio da correção](https://github.com/luckadev/blackwire/actions/runs/52156919310/job/161280632751), a câmera e o microfone virtuais terminaram em cerca de 15 segundos. O teste reteve o primeiro registro antes de ele chegar ao servidor. A saída chegou primeiro. Quando o registro atrasado foi liberado, o cliente fez outra solicitação de saída para a mesma sessão. Outro apresentador autorizado conseguiu iniciar a live. O teste não garante a limpeza se a rede cair ou se duas instalações usarem a mesma identidade simultaneamente.

## Limites

Cada lote de leituras tem seu próprio prazo. Se o evento chegar quando já houver uma consulta em andamento, pode ser necessário esperar mais de um lote. Uma conexão direta não tem um servidor central de mídia para interromper o tráfego de clientes que ignoram a revogação. O teste pressupõe que o cliente receba um evento ou inicie a atualização. Não cobre perda total do evento, aplicativo modificado ou navegador suspenso. O limite de exibição continua em um apresentador e um espectador testados. Consulte [segurança](../SECURITY.md).
