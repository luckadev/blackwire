# Chamada entre Android e Chromium em CI

O [relatório de projeção](../benchmarks/android-projection.md) explica as recusas durante a chamada e o ensaio separado com uma superfície de cores. Sem opções, o teste recusa o compartilhamento em dois pontos e verifica o aviso, a chamada, os sensores e o serviço. A opção `patterns` substitui essa etapa pelo envio de duas cores na cópia temporária do APK no runner. A opção `markers` continua reservada à câmera e tem prioridade quando as duas estão marcadas. O controlador comum não aceita a captura da tela do sistema. O [teste da projeção de tela inteira](https://github.com/luckadev/blackwire/actions/runs/52164561582/job/161305078655) foi executado separadamente, com autorização para um emulador sem contas de sistema e apenas um receptor local. O [acionamento correspondente foi retirado](https://github.com/luckadev/blackwire/commit/cb53a462914035bd3b13799d9c257bc38e013e43).

O [teste do controle do sistema no Android 16](https://github.com/luckadev/blackwire/actions/runs/52169420128/job/161320780819) usou o mesmo isolamento. O [acionamento automático foi desativado](https://github.com/luckadev/blackwire/commit/546f3a5eed2715a70bee6456d916ff2b2da43718).

Na [nova verificação em Android 15](https://github.com/luckadev/blackwire/actions/runs/52167868576/job/161315742440), o teste exigiu que as faixas de câmera e microfone tivessem terminado antes da segunda chamada. O diálogo de autorização apareceu na primeira consulta, concluída em 3.258 ms. A procura pelo diálogo obrigatório usa o tempo decorrido em vez de um número fixo de leituras. A [falha anterior e a repetição](../benchmarks/remote-video-stop.md) ficaram registradas. O prazo do laboratório não altera o pedido de consentimento no aplicativo.

Após recusar a projeção, cada cliente informa apenas [contadores de conteúdo e transporte](../benchmarks/android-projection.md#contadores-após-a-recusa) e estados dos controles. Um pacote sem conteúdo pode aparecer. Nenhum byte de conteúdo de vídeo, quadro enviado ou recebido é admitido.

Este ensaio usa o aplicativo para cadastrar duas contas em uma instância descartável, aceitar amizade, trocar mensagens em ambos os sentidos e entrar por convite numa sala privada onde o anfitrião já fala. O cliente móvel é um WebView no emulador Android 15 x86_64. O outro cliente é Chromium num processo separado do mesmo runner. O banco, o Auth, o Realtime e o transporte WebRTC são reais. Os microfones e as câmeras são virtuais.

O [teste da parada no receptor](../benchmarks/remote-video-stop.md) verifica o vínculo com a fonte, o modo de exibição e o áudio. Consulte [o guia da alpha.8](ANDROID-SCREEN.md) para distinguir o APK de teste conectado ao piloto da cópia usada pelo laboratório.

## Consentimento e reprodução

O [ensaio](../qa/android-call/run.mjs) primeiro recusa o pedido de microfone pelo controle do sistema. Exige que o cliente volte ao estado de repouso sem pares ativos e sem permissões concedidas. Na segunda tentativa, concede só o microfone durante o uso. A câmera depende de outra solicitação. A troca de câmera precisa encerrar a faixa anterior e mudar a orientação ou o dispositivo.

Cada medição exige pelo menos 2,2 segundos adicionais de áudio recebido, avanço do relógio do reprodutor superior a 350 ms e aumento de pacotes, bytes e amostras nas duas pontas. O valor RMS é a raiz da razão entre as variações de energia e de duração calculadas pelo [WebRTC Stats](https://www.w3.org/TR/webrtc-stats/#dom-rtcinboundrtpstreamstats-totalaudioenergy). O limite para sinal ativo é superior a 0,001. No mudo, apenas a recepção no Chromium deve cair abaixo de 0,0001. Com vídeo, os dois receptores precisam mostrar imagem e decodificar novos quadros. A saída do Android precisa encerrar os dois pares.

## Como o ambiente fica isolado

* O [workflow](../.github/workflows/android-call.yml) usa um runner Linux padrão do GitHub e exige o proprietário do repositório. Não consome vagas de convidados do serviço hospedado.
* O [preparo do APK](../qa/android-call/stage.sh) trabalha em uma cópia temporária. O pacote termina em `.medialab.test`. Só essa cópia habilita a inspeção local da WebView. Uma autoridade de teste assina um certificado de um dia para localhost. A cópia confia nessa autoridade apenas nesse domínio e a chave da autoridade é apagada após o uso.
* O [relay de teste](../qa/android-call/relay.sh) roda em uma rede interna do Docker sem publicar portas, com credencial aleatória temporária. O caminho usa TCP via ADB e duas alocações TURN. O único destino de retransmissão admitido é o próprio relay. A conexão direta entre o emulador e o navegador [não se completou no primeiro ensaio](https://github.com/luckadev/blackwire/actions/runs/52068492394/job/160997594780).
* O [teste do APK de avaliação](../apps/android/smoke.sh) rejeita certificados de laboratório, a API de depuração e endereços do ambiente descartável no pacote de avaliação. Não há servidor TURN no serviço público.

O teste não grava som, imagem ou mensagens. Os logs mostram contadores agregados e estados do aplicativo. A energia mede o áudio recebido. O avanço do reprodutor acrescenta evidência de reprodução no software. A qualidade percebida, o volume no alto-falante, o Bluetooth, o eco acústico, o desempenho ARM64 e chamadas entre redes diferentes dependem do [ensaio com aparelhos e pessoas](QA.md).

## Diagnóstico do microfone emulado

Uma [primeira medição](https://github.com/luckadev/blackwire/actions/runs/52138829402/job/161222698485) mostrou avanço dos dois reprodutores. A fonte no emulador, porém, marcou energia zero. O [driver WAV](https://github.com/luckadev/blackwire/actions/runs/52140356250/job/161227634133) e a [entrada virtual por gRPC](https://github.com/luckadev/blackwire/actions/runs/52140480545/job/161228023323) também não produziram sinal suficiente. No [ensaio nativo anterior à captura WebView](https://github.com/luckadev/blackwire/actions/runs/52141282904/job/161230632850), a origem de comunicação do Android 15 registrou RMS de 0,0000605 em 43.200 amostras.

O [experimento sem rede](https://github.com/luckadev/blackwire/tree/a6364ba8a3316d23baeb6ed96b86875fbffbb154/qa/avd-probe) retirou WebView, WebRTC, Supabase e a permissão de internet. Uma atividade de teste pediu a permissão de microfone do Android. Dois tipos de entrada do [AudioRecord](https://developer.android.com/reference/android/media/AudioRecord) mediram somente a energia de amostras virtuais.

| Placa solicitada no emulador Android 15 | Microfone | Comunicação por voz |
|---|---:|---:|
| [VirtioSndCard ligada](https://github.com/luckadev/blackwire/actions/runs/52141568119/job/161231564523) | 0,00000735 | 0,08848 |
| [VirtioSndCard desligada](https://github.com/luckadev/blackwire/actions/runs/52141568119/job/161231563985) | 0,70700 | 0,70700 |

Os números são RMS de cada leitura, com 43.200 amostras por entrada. O runner registrou 0,20693 na fonte sintética antes de iniciar o emulador. A [seleção de dispositivo no AOSP](https://android.googlesource.com/platform/external/qemu/+/emu-master-dev/android-qemu2-glue/main.cpp#1398) varia com a configuração. O Android não permitiu consultar a placa efetiva em /proc/asound. A tabela registra os parâmetros de inicialização. Os níveis diferentes não demonstram que o emulador reproduziu fielmente a forma de onda de entrada.

No [Android 16 com varredura de frequência](https://github.com/luckadev/blackwire/actions/runs/52141303317/job/161230700152), a fonte de comunicação nativa marcou 0,15239. No receptor em Chromium, o nível ativo ficou perto de 0,0001, abaixo do requisito. As leituras nativas e WebRTC são consecutivas e usam mecanismos de captura distintos. Esse ensaio por si só não identifica qual estágio atenuou o sinal.

Na [chamada completa com Android 15](https://github.com/luckadev/blackwire/actions/runs/52142006841/job/161233236961), a configuração com VirtioSndCard desligada passou sem o código de medição nativa. O cliente Android usou a captura de microfone normal do WebView. Antes do vídeo, o receptor Chromium mediu RMS de 0,459 e o Android mediu 0,488. No mudo do Android, o Chromium mediu 0,000031 e o Android continuou recebendo áudio. A voz voltou após a reativação. Depois da troca de câmera, os dois clientes ainda reproduziam som e receberam novos quadros.

O teste de publicação usa essa configuração. A fonte é virtual. A medição confirma que os receptores receberam áudio com energia e avançaram na reprodução, sem afirmar que os sinais são acusticamente idênticos. O [teste do Windows](WINDOWS-AUDIO.md) cobre separadamente o WebView2.

## Ensaio complementar no Android 16

Com o WebView 133, a [tentativa com fala sintetizada e placa padrão](https://github.com/luckadev/blackwire/actions/runs/52142191690/job/161233502370) apresentou sinal muito baixo. A [repetição com a placa virtual alternativa](https://github.com/luckadev/blackwire/actions/runs/52143304809/job/161237055582) passou. A única alteração entre as execuções foi a [opção de inicialização do emulador](https://github.com/luckadev/blackwire/commit/a6d6cdf31cce7be8b68593abe25fa29937dd8ab3). O Chromium mediu RMS de 0,24287 antes do vídeo, 0,000031 no mudo e 0,23399 na retomada. Depois da troca de câmera, os receptores decodificaram seis e doze quadros novos. O nível medido no receptor não revela qual forma de onda a placa de som virtual entregou. Não houve transcrição nem escuta humana.

Esses resultados indicam que o ensaio é sensível ao dispositivo virtual. Não permitem concluir que um telefone Android 16 apresenta o mesmo problema. Os testes de mídia usam um pacote temporário com identidade própria. O APK público não contém o relay, a autoridade de certificação de teste nem a configuração de depuração do laboratório.


## Continuidade após a troca

O modo padrão mantém as câmeras virtuais em movimento, troca de lente, mede pelo menos 12 segundos e repete na volta. O [coletor](../qa/android-call/continuity.mjs) acompanha os dois reprodutores e os contadores de cada conexão. Exige áudio com energia, quando mensurável, recepção de pacotes e progresso de reprodução e vídeo. O teste pode passar com travamentos. Consulte as [medições](../benchmarks/camera-timing.md) antes de interpretar uma execução verde.

Para medir a mudança visual de origem, execute manualmente **Android and Chromium WebRTC** em main com **markers** ativado. Essa opção troca as câmeras móveis por campos de cor diferentes gerados no runner. O [observador](../qa/android-call/markers.mjs) confere a cor inicial nos dois lados e espera a mudança na prévia e na recepção. Não grava imagens ou áudio. Nenhum desses arquivos é incorporado ao APK de avaliação.


No [controle de voz](https://github.com/luckadev/blackwire/actions/runs/52148167458/job/161252626776) a WebView não pediu acesso à câmera. No [ensaio em direções alternadas](https://github.com/luckadev/blackwire/actions/runs/52148968994/job/161255185520) cada participante ligou a câmera separadamente na mesma chamada. Consulte os resultados e os limites em [medições por direção](../benchmarks/camera-timing.md). Os dois ensaios adicionais estão em branches de laboratório e não mudam os pacotes.

## Perfil de câmera e prévia

A rotina de [teste](../qa/android-call/run.mjs) preserva as duas janelas de comparação após a troca de câmera. No modo padrão, depois das duas janelas pede o perfil **Economia**. Confere largura, altura, taxa de captura e continuidade da faixa. Oculta a prévia local, exige a mesma conexão e o mesmo transmissor com a faixa ativa, verifica quadros e áudio recebidos nos dois sentidos e restaura a imagem local antes de sair. O modo com marcadores de cor continua dedicado à latência da troca.

Os [ensaios com prévia local](../benchmarks/camera-timing.md) incluem medições com a resolução fixa. A ausência de prévia não desliga a câmera. A afirmação sobre consumo de CPU vale somente para o processo do emulador. O teste não mediu consumo de bateria no celular.

## Voltar à tela inicial durante a troca de câmera

O [ensaio no Android 15](https://github.com/luckadev/blackwire/actions/runs/52155289921/job/161275440288) inicia outra chamada depois da saída normal. O aparelho virtual já tem as duas permissões do sistema. A confirmação do aplicativo ainda é necessária. O teste aprova a chamada, verifica áudio e vídeo nas duas direções e pede uma troca de câmera. A câmera anterior termina antes do novo consentimento. O microfone permanece ativo nesse momento.

O teste envia Home com a confirmação pendente. O Chromium removeu o par antes da volta ao aplicativo. O controlador observou 9.031 ms entre o comando e a confirmação da saída remota. A medição inclui automação e comunicação entre clientes. Ela não indica o instante em que o microfone desligou. A mesma WebView retornou ao repouso, com o pedido negado, zero novas concessões, as duas faixas encerradas e o par fechado. As permissões do sistema permaneceram concedidas.

O ensaio usou um relay restrito ao laboratório. Ainda falta verificar os indicadores do aparelho físico, a troca entre fone e alto-falante e a tela de bloqueio. O aplicativo encerra a chamada quando a atividade para. Não oferece chamadas contínuas em segundo plano.

## Variação no tempo da troca de câmera

Um [ensaio do candidato](https://github.com/luckadev/blackwire/actions/runs/52156919310/job/161280632643) encontrou duas câmeras no Android e excedeu o prazo na primeira troca. Os dois pares ainda estavam conectados e os dois reprodutores de voz estavam ativos. As estatísticas indicaram perda de pacotes nas duas pontas. Não há evidência de que isso tenha causado o erro. O diagnóstico não separa espera pelo botão, diálogo nativo e abertura da nova lente.

A [repetição](https://github.com/luckadev/blackwire/actions/runs/52156919310/job/161284044320) também excedeu o prazo na mesma etapa. O [ensaio de publicação](https://github.com/luckadev/blackwire/actions/runs/52157776940/job/161283406774) passou pelas trocas, pela saída normal e pelo uso de Home. Uma execução bem-sucedida não elimina o risco intermitente. O diagnóstico seguinte separou o acionamento, o consentimento e a troca de faixa sem registrar imagens ou identificadores.

O [teste de identidade entre instalações](https://github.com/luckadev/blackwire/actions/runs/52158300742/job/161285006490) usou dois pacotes modificados exclusivamente para o laboratório, com o serviço de autenticação no próprio runner. O convidado do primeiro permaneceu no primeiro após dois reinícios. O segundo abriu sem sessão. Veja o [relatório da avaliação](../benchmarks/alpha-6.md).

## Quando o diálogo da câmera aparece depois da primeira consulta

O [ensaio com medição por etapa](https://github.com/luckadev/blackwire/actions/runs/52158871586/job/161286830438) usou o código da alpha.6. Na primeira troca, o controlador encontrou a tela do dispositivo sem o botão de confirmação na primeira consulta válida. A rotina anterior encerrava a procura nessa situação e passava a esperar uma faixa de vídeo, sem ter aprovado o pedido. Essa condição explica como o teste poderia exceder o prazo. Os dois registros anteriores não tinham essa medição, por isso não é possível atribuir os dois erros à mesma causa.

| Troca | Observação do diálogo | Fim do comando de confirmação | Outra lente ativa |
|---|---:|---:|---:|
| Primeira | 8.572 ms | 9.120 ms | 10.992 ms |
| Retorno | 6.822 ms | 7.180 ms | 9.508 ms |

Os intervalos começam depois do comando de troca. Incluem a leitura da interface do Android pelo controlador. Não medem o tempo exato em que a janela apareceu nem o primeiro quadro apresentado no aparelho remoto. O teste exige que a faixa antiga termine, que a nova esteja ativa e que a orientação mude. A etapa seguinte mede áudio e vídeo nos dois clientes.

O teste agora exige o diálogo nativo na troca de lente. Procura o controle em até seis consultas e só confirma depois de conferir o pacote de laboratório e o texto que identifica a câmera. A espera pela nova faixa continua limitada a 15 segundos depois do comando de confirmação. A pergunta ao usuário no aplicativo e os arquivos da publicação permanecem inalterados. Falta repetir em hardware real.

## Pausa de vídeo com a câmera do Android ligada

O [ensaio do receptor](../benchmarks/receiver-video.md) acrescenta cinco janelas ao percurso de videochamada. Usa o painel do emulador sem redimensionar. Depois das duas trocas de lente e da seleção do perfil econômico, o Android alterna a prévia, pausa o vídeo que recebe e restaura as duas imagens em ordem inversa. Cada etapa tem 2,4 s de estabilização e pelo menos 12 s de medição. O limite do processo Node passou de 330 para 450 segundos para incluir essas cinco janelas. Os prazos individuais de recuperação, de troca de lente e de permissão continuam iguais.

O ensaio exige que a voz continue nos dois sentidos, que o Chromium siga recebendo vídeo do Android e que a imagem volte na mesma conexão. A leitura opcional de CPU soma os tempos de usuário e de sistema do processo QEMU. Se o runner não identificar um único processo ou se ele reiniciar, registre a medição como indisponível. O resultado não estima consumo de bateria em ARM64.

O [ensaio separado com três perfis de envio](../benchmarks/android-remote-profile.md) manteve as duas imagens ativas. A primeira versão da medição rejeitava a câmera em retrato. A segunda versão confere a orientação observada ao iniciar. O roteiro adicional permanece na branch de laboratório.

## Limite por destinatário

Depois das cinco janelas do ensaio de pausa, o laboratório mantém a prévia local e a câmera do Android no perfil econômico. Seguem três janelas de pelo menos 12 s com as duas imagens visíveis. A primeira mede o envio habitual. Na segunda, cada receptor solicita o limite de 12 fps. Na terceira, os dois retiram o pedido. O teste mantém as faixas e os pares e verifica os parâmetros nos dois remetentes. A taxa de codificação medida vem do Chromium, e a fluidez é observada no Android. O prazo de execução do processo Node passou de 450 para 510 segundos para incluir essa medição. O roteiro e os resultados estão no [relatório de cadência](../benchmarks/receive-rate.md).

## Live sem permissão de captura

O [teste de espectador](../benchmarks/receive-rate.md#live-no-android-antes-de-autorizar-sensores) começa depois da amizade e das mensagens em conversa direta, antes de o Android solicitar acesso aos sensores. O ensaio verifica a imagem e o áudio, a escolha de 12 fps, a pausa, a retomada e a retirada do limite. Confere os pedidos à API de captura, as permissões do sistema, as faixas de envio e os bytes de mídia transmitidos pelo espectador. O encerramento pelo apresentador precisa fechar a conexão no Android. O limite do processo Node passou de 510 para 580 segundos para incluir as cinco janelas e a negociação adicional. Os demais testes e os prazos individuais foram mantidos.
