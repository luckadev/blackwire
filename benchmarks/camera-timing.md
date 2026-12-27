# O que acontece ao trocar a câmera

O Android 15 emulado enviou a imagem de uma segunda lente virtual ao Chromium em duas chamadas distintas. Nos dois ensaios a maior parte da espera ocorreu antes de a automação enviar o toque de confirmação. Houve travamentos em ensaios com vídeo em movimento. O avanço do relógio de reprodução, por si só, não demonstrou que a voz estava contínua.

## Quando a nova imagem apareceu

Os dois [alvos sintéticos](../qa/android-call/targets.py) são campos vermelho e azul. O [observador](../qa/android-call/markers.mjs) compara a cor inicial e a nova na prévia do Android e na imagem do Chromium. A câmera antiga precisa encerrar e a nova precisa ter outra orientação ou outro identificador. A execução usa [câmeras virtuais do Android Emulator](https://developer.android.com/studio/run/emulator-commandline), uma WebView de teste e TURN privado dentro do mesmo runner. Nenhum quadro é salvo.

| Marco em ms | [Primeira chamada](https://github.com/luckadev/blackwire/actions/runs/52146025826/job/161245737236) | [Repetição](https://github.com/luckadev/blackwire/actions/runs/52147095721/job/161249187766) |
|---|---:|---:|
| Toque em trocar câmera observado pelo controlador | 0 | 0 |
| Faixa antiga removida do transmissor | 591 | 110 |
| Pedido da próxima câmera | 600 | 110 |
| Comando para aceitar a confirmação no Android | 7.822 | 5.441 |
| Nova faixa obtida | 9.225 | 7.723 |
| Nova faixa vinculada ao transmissor | 9.275 | 7.727 |
| Outra cor na prévia local | 10.742 | 7.998 |
| Outra cor na reprodução remota | 11.124 | 8.397 |
| Diferença entre comando de confirmação e nova cor remota | 3.302 | 2.956 |

O controlador marca a chegada das notificações dos dois clientes num único relógio. A leitura da interface do emulador e o comando de toque levam tempo. O comando indica o início da ação automatizada. A resposta do sistema ocorre depois. A comparação não estima o tempo de reação de uma pessoa nem a latência de uma rede externa.

A própria WebView mediu 8.634 e 7.651 ms à espera de captura, incluindo o consentimento. Da captura ao fim de `replaceTrack`, mediu 9 e 2 ms. No Chromium, a diferença entre `receiveTime` e o callback da nova cor foi de 60 e 390 ms. Essa diferença inclui a fila e a execução do JavaScript. Os contadores de quadros enviados e decodificados são amostrados a cada 130 ms e podem incluir imagens anteriores. Na repetição, a observação do envio chegou depois da cor remota. Use a cor para identificar a mudança. Não some tempos de relógios diferentes.

## Vídeo em movimento e áudio após a troca

O [coletor](../qa/android-call/continuity.mjs) mede duas janelas na mesma chamada, uma depois da troca e outra depois de voltar à câmera original. Cada janela dura pelo menos 12 segundos, após uma primeira confirmação de progresso. Os campos de cor do teste acima ficam desativados. As fontes são virtuais e o transporte WebRTC é real.

* A · A [primeira execução](https://github.com/luckadev/blackwire/commit/0e1d47a8d5b0f494836b03287e01c3b67f9fe2fb) solicitou 960 × 540 a 24 fps como preferência. A resolução efetiva não foi registrada.
* B · [Repetição com as três correções](https://github.com/luckadev/blackwire/commit/952410abdbd7726c5d6edb05e23a24ec470a165f), mesmo pedido de captura. Na última amostra de cada janela, o Android recebia 320 × 180 e 480 × 270. O ensaio de mídia Android passou. O receptor de teste Windows dessa execução precisava declarar seu emissor permitido. O [ensaio com essa correção](https://github.com/luckadev/blackwire/actions/runs/52147420259/job/161250216700) passou.
* C · A [variante com teto menor](https://github.com/luckadev/blackwire/commit/81193d4d55d2e6f97f0fdd5434d4371900da1ea9) pediu no máximo 480 × 270 a 12 fps. A captura do Android reportou 270 × 480 e a do Chromium, 480 × 270. As duas reportaram 12 fps nas configurações. O Android recebeu 320 × 180 e 480 × 270. O Chromium recebeu 180 × 320 e 270 × 480.

| Ensaio e destino | Tempo observado (ms) | Relógio de áudio (ms) | Áudio recebido (ms) | Substituídas | Quadros decodificados | Descartes | Pausas do vídeo | Total em pausas (ms) | Maior intervalo adjacente (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| [A ida · Chromium](https://github.com/luckadev/blackwire/actions/runs/52146151569/job/161246142963) | 12049 | 12049 | 12070 | 0,00% | 79 | 0 | 1 | 458 | 467,8 |
| [A ida · Android](https://github.com/luckadev/blackwire/actions/runs/52146151569/job/161246142963) | 12097 | 14616 | 6820 | 2,15% | 139 | 58 | 9 | 3873 | 2089,5 |
| [A volta · Chromium](https://github.com/luckadev/blackwire/actions/runs/52146151569/job/161246142963) | 12077 | 12077 | 12100 | 0,00% | 84 | 0 | 1 | 443 | 431,5 |
| [A volta · Android](https://github.com/luckadev/blackwire/actions/runs/52146151569/job/161246142963) | 12339 | 12421 | 8170 | 0,21% | 140 | 71 | 10 | 5013 | 1773,2 |
| [B ida · Chromium](https://github.com/luckadev/blackwire/actions/runs/52147095721/job/161249188126) | 12068 | 12068 | 12070 | 1,35% | 59 | 0 | 0 | 0 | 499,7 |
| [B ida · Android](https://github.com/luckadev/blackwire/actions/runs/52147095721/job/161249188126) | 12117 | 11690 | 7540 | 1,26% | 127 | 82 | 14 | 5866 | 599,1 |
| [B volta · Chromium](https://github.com/luckadev/blackwire/actions/runs/52147095721/job/161249188126) | 12068 | 12068 | 12090 | 0,00% | 82 | 0 | 0 | 0 | 401,9 |
| [B volta · Android](https://github.com/luckadev/blackwire/actions/runs/52147095721/job/161249188126) | 12222 | 11165 | 6990 | 1,54% | 121 | 93 | 10 | 5340 | 1245,4 |
| [C ida · Chromium](https://github.com/luckadev/blackwire/actions/runs/52147113093/job/161249242964) | 12064 | 12063 | 12080 | 0,00% | 79 | 0 | 0 | 0 | 432,5 |
| [C ida · Android](https://github.com/luckadev/blackwire/actions/runs/52147113093/job/161249242964) | 12221 | 12220 | 8090 | 0,59% | 151 | 0 | 11 | 3176 | 458,3 |
| [C volta · Chromium](https://github.com/luckadev/blackwire/actions/runs/52147113093/job/161249242964) | 12066 | 12066 | 12090 | 0,00% | 109 | 0 | 0 | 0 | 266,4 |
| [C volta · Android](https://github.com/luckadev/blackwire/actions/runs/52147113093/job/161249242964) | 12530 | 11942 | 7630 | 0,18% | 150 | 0 | 15 | 4637 | 390,1 |

## Como interpretar

O tempo observado vem de `performance.now()`. O relógio de áudio vem de `currentTime`. A duração recebida vem de `totalSamplesDuration` no fluxo de entrada, incluindo amostras de substituição. As pausas e sua duração vêm de `freezeCount` e `totalFreezesDuration` do [WebRTC Stats](https://www.w3.org/TR/webrtc-stats/). Os contadores de vídeo e de áudio podem ser atualizados em instantes diferentes. Nenhuma dessas medidas permite inferir o que uma pessoa ouviu.

O maior intervalo adjacente compara o tempo de apresentação de dois quadros sucessivos, identificados por `presentedFrames` com diferença de uma unidade. Um [callback de vídeo](https://wicg.github.io/video-rvfc/) pode pular apresentações. No Android de A, a primeira janela teve 56 callbacks e uma diferença de 95 entre o primeiro e o último contador, com 40 apresentações sem callback próprio. A comparação usa apenas os pares adjacentes observáveis. Lacunas que envolvem vários quadros ficam fora dessa coluna.

Nos seis intervalos mais discrepantes do Android, um por janela, o relógio avançou entre 3.692 e 3.860 ms a mais que o tempo local. Na volta de C, avançou 4.265 ms em 475,3 ms. A duração de áudio recebida cresceu 280 ms, com 665 amostras substituídas. A chamada a `getStats()` levou 9,5 ms no fim desse intervalo. O contador de síntese na saída permaneceu em zero nas seis janelas completas. Essa medida da saída é distinta da substituição de amostras pelo receptor. Os dados não isolam a causa do salto.

## Decisão

Manter a configuração do aplicativo. Nas duas janelas do Android de C houve zero quadros descartados, contra 129 em A, mas também houve 26 congelamentos contra 19. O tempo somado em congelamentos ficou em 7.813 ms contra 8.886 ms. Cada ensaio usa outro runner e as duas janelas de cada chamada são correlacionadas. As resoluções se sobrepõem. O teste não isola o efeito da resolução nem sustenta uma recomendação para celulares reais.

## Controle com as câmeras desligadas

O [teste de voz sem vídeo](https://github.com/luckadev/blackwire/actions/runs/52148167458/job/161252626776) manteve a rota de áudio do primeiro ensaio, o controle de mudo e a retomada. O emulador não recebeu permissão de câmera. O [código do controle](https://github.com/luckadev/blackwire/commit/b8a3f6d2a3bdcfe6404b5c8690133f649db33980) registra duas janelas depois da retomada.

| Destino e janela | Tempo observado (ms) | Relógio (ms) | Duração recebida (ms) | Maior desvio absoluto por intervalo (ms) | Buffer médio (ms) |
|---|---:|---:|---:|---:|---:|
| Chromium 1 | 12.026,1 | 12.026,1 | 12.050 | 0,1 | 155,9 |
| Android 1 | 12.051,7 | 12.131 | 11.990 | 78,7 | 265,6 |
| Chromium 2 | 12.028,6 | 12.028,6 | 12.040 | 0,1 | 146,5 |
| Android 2 | 12.088,9 | 12.114 | 11.990 | 77,3 | 280,6 |

Não houve amostras substituídas pelo receptor, intervalos com o relógio parado ou desvios de um segundo nessas quatro medições. A diferença com as chamadas com vídeo justifica investigar a carga de captura, envio, recepção e composição separadamente. Os ensaios não permitem afirmar que a câmera causou os saltos ou que a voz está boa em hardware real.

## Uma câmera de cada vez

Na [chamada seguinte](https://github.com/luckadev/blackwire/actions/runs/52148968994/job/161255185520), ambos enviaram voz pelo mesmo par. O Chromium ligou a câmera primeiro. O teste confirmou o encerramento da faixa, da transmissão e da apresentação remota antes de ligar a câmera do Android. O [código de medição](https://github.com/luckadev/blackwire/commit/499ff6396db3c5d0ad4b5cb14b2408615fd99900) confere a direção dos fluxos e o encerramento final. Esses resultados usam a base dos ensaios anteriores. A comparação não executou o APK público.

| Origem da imagem | Destino do áudio | Observado (ms) | Áudio recebido (ms) | Relógio (ms) | Pior diferença por intervalo (ms) | Amostras substituídas | Quadros recebidos e decodificados |
|---|---|---:|---:|---:|---:|---:|---:|
| Chromium | Chromium | 12.056,2 | 12.070 | 12.056,3 | −0,1 | 0 | Sem recepção de vídeo |
| Chromium | Android | 12.290,1 | 10.900 | 11.347 | −226,7 | 0 | 147 |
| Android | Chromium | 12.072,8 | 12.090 | 12.072,9 | +0,1 | 0 | 104 |
| Android | Android | 12.003,6 | 7.720 | 11.805 | +3.727,1 | 960 | 0 |

Na primeira janela, o Android registrou 89 descartes e 15 congelamentos de vídeo por 5.222 ms. Na segunda, o Chromium não registrou descartes ou congelamentos. O maior salto do relógio de áudio do Android ocorreu na segunda janela, em um intervalo de 527,9 ms. A posição do reprodutor avançou 4.255 ms, a duração recebida avançou 280 ms e o Android não recebeu novos bytes de vídeo nessa janela.

Portanto, não foi preciso receber vídeo para observar o salto. A ordem fixa das câmeras e uma única chamada ainda misturam captura, prévia local, codificação, tempo de conexão e carga do runner. Repetir em ordem inversa e acompanhar a carga do ambiente antes de atribuir causa. Confirmar com escuta humana e aparelhos reais.

## Android começa a enviar vídeo

O [controle com ordem inversa](https://github.com/luckadev/blackwire/actions/runs/52150633123/job/161260487695) manteve o mesmo par e alternou a câmera do Android, a do Chromium e a voz sem vídeo. O [código de laboratório](https://github.com/luckadev/blackwire/commit/fec5a4980ca018d0bb1d677e225a8596077391d3) usa um APK isolado com fontes virtuais. Não é o APK de distribuição. Todas as linhas abaixo correspondem à medição do receptor de voz no Android.

| Imagem enviada por | Janela na página (ms) | Áudio recebido (ms) | Relógio do áudio (ms) | Maior desvio em um intervalo (ms) | CPU do emulador em núcleos equivalentes |
|---|---:|---:|---:|---:|---:|
| Android | 12.204 | 7.080 | 16.025 | +4.624,7 | 3,16 |
| Chromium | 12.280,1 | 10.270 | 11.368 | −250,5 | 3,16 |
| Nenhum | 12.102 | 11.990 | 13.360 | +160,7 | 2,25 |

Quando o Android enviava imagem, a posição do reprodutor avançou 5.127 ms em 502,3 ms. Nesse intervalo, chegaram 30 pacotes de áudio. Os contadores de áudio recebido e de reprodução avançaram 270 ms cada. Não houve bytes de vídeo recebidos nem amostras de voz substituídas nesse trecho. No sentido oposto, o Chromium recebeu 100 quadros de vídeo na janela completa. Quando o Android passou a receber vídeo, registrou 173 quadros decodificados, 61 descartes e 11 congelamentos, que somaram 3.569 ms.

A duração recebida voltou a acompanhar de perto o tempo observado depois de desligar as duas câmeras. Ainda havia 1.696,6 ms de espera média no buffer e 65.787 amostras removidas para acelerar a reprodução. Não se pode concluir que o áudio se normalizou.

O salto no envio do Android reapareceu com as duas ordens. A coluna de CPU soma o tempo das threads do processo do emulador e divide pela duração medida pelo controlador. Inclui trabalho fora do aplicativo. O custo agregado parecido nas duas primeiras janelas não explica sozinho a diferença. O [relógio do elemento de mídia](https://www.w3.org/TR/mediacapture-streams/#mediastreams-in-media-elements), o transporte e a saída não são medidas intercambiáveis. A [implementação do WebView usado no teste](https://github.com/chromium/chromium/blob/124.0.6367.219/third_party/blink/renderer/modules/mediastream/web_media_player_ms.cc#L1016-L1025) ajuda a interpretar a posição. Ainda é preciso medir em hardware e ouvir os dois sentidos.

## O que chegou e o que o receptor descartou

No [teste com contadores de descarte](https://github.com/luckadev/blackwire/actions/runs/52150948782/job/161261496114), o Chromium enviou vídeo primeiro. Na segunda janela, quem enviou vídeo foi o Android. O [coletor](https://github.com/luckadev/blackwire/commit/83941506cf0b2a003dce21d8156ef7598447a762) acompanhou a variação dos contadores no mesmo aparelho. Não foram gravadas conversas.

| Medição no Android | Recebendo imagem | Enviando imagem |
|---|---:|---:|
| Tempo observado | 12.034,2 ms | 12.338,6 ms |
| Duração de captura do microfone | 11.940 ms | 12.280 ms |
| Pacotes de áudio recebidos | 597 | 614 |
| Variação da perda líquida | 0 | 0 |
| Pacotes de áudio descartados | 0 | 400 |
| Duração de saída de áudio | 9.910 ms | 7.730 ms |
| Avanço do relógio do reprodutor | 10.596 ms | 16.501 ms |

Houve dois intervalos com 200 descartes cada. No primeiro, a posição do áudio avançou 4.335 ms em 490,1 ms enquanto a saída contabilizou 370 ms. No segundo, avançou 4.303 ms em 573,7 ms enquanto a saída contabilizou 460 ms. O Android capturou 112 quadros, codificou 110 e não decodificou vídeo nessa segunda janela. O Chromium registrou zero descartes de áudio nas duas janelas.

A [definição de packetsDiscarded](https://www.w3.org/TR/webrtc-stats/#dom-rtcinboundrtpstreamstats-packetsdiscarded) cobre pacotes que chegam cedo ou tarde demais para a reprodução. O intervalo de descarte e o intervalo de recepção podem ser diferentes. O buffer já estava com atraso antes do primeiro salto. Portanto, não se deve calcular uma taxa de perda dividindo 400 por 614. Na WebView 124.0.6367.219, a [saída de áudio](https://github.com/chromium/chromium/blob/124.0.6367.219/third_party/blink/renderer/modules/webrtc/webrtc_audio_device_impl.cc#L60-L117) e o relógio do elemento têm medições separadas. A causa continua em investigação.

## Prévia local na mesma chamada

No [controle da prévia](https://github.com/luckadev/blackwire/actions/runs/52151550057/job/161263408214), o Android enviou a mesma faixa de vídeo pela mesma conexão nas três janelas. O [ensaio](https://github.com/luckadev/blackwire/commit/4f9c418ac00070f861cc8883eb80f423f152c53d) conferiu se a prévia estava sem fonte, com a fonte original e novamente sem fonte. O Chromium recebeu a imagem durante as três janelas. A medição de CPU agrega todas as threads do emulador.

| Prévia | Áudio recebido / tempo observado no Android | Pior diferença por intervalo | Tempo de CPU | Quadros codificados no Android | Quadros recebidos no Chromium |
|---|---:|---:|---:|---:|---:|
| Oculta | 11.810 / 12.248,5 ms | −213,4 ms | 28,33 s | 138 | 141 |
| Visível | 8.540 / 12.066,8 ms | +3.824,4 ms | 41,29 s | 104 | 105 |
| Oculta | 11.900 / 12.189,8 ms | +144,1 ms | 26,93 s | 138 | 138 |

Com a prévia visível, o reprodutor avançou 4.230 ms em 405,6 ms. O áudio recebido avançou 270 ms e houve 2.793 amostras substituídas nesse intervalo. O Chromium registrou dois congelamentos que somaram 785 ms. Na última janela, o relógio ainda acumulou 1.662,2 ms a mais que o tempo observado.

As janelas de envio e recepção não começaram e terminaram simultaneamente. A resolução final da imagem recebida variou entre 180 × 320, 270 × 480 e 360 × 640. A mudança de carga coincidiu com a prévia ativa. Para isolar o efeito, repetir a comparação com resolução fixa, ordem inversa e equipamentos reais. A opção de ocultar a prévia permanece voluntária e vem com um aviso de câmera ligada.

## Prévia com resolução fixa em duas ordens

Os dois ensaios abaixo usaram o [laboratório de direções](https://github.com/luckadev/blackwire/commit/4f9c418ac00070f861cc8883eb80f423f152c53d). Os ensaios partiram de uma branch experimental anterior à alpha.5. Não executaram o APK público. Cada runner manteve uma chamada entre Android 15 emulado e Chromium, com voz nos dois sentidos. Só o Android enviou vídeo. O teste alternou a prévia local sem trocar a câmera nem a conexão.

1. [Visível, oculta, visível](https://github.com/luckadev/blackwire/actions/runs/52155123726/job/161274914458) no [primeiro ensaio](https://github.com/luckadev/blackwire/commit/2b1e1ea5c304678da588b0a83d43e04d91799842).
2. [Oculta, visível, oculta](https://github.com/luckadev/blackwire/actions/runs/52155986626/job/161277666726) em [outro runner](https://github.com/luckadev/blackwire/commit/c6415dcc085f5849523eb358d24f04a83f27bc5b).

O pedido de 480 × 270 a 12 fps foi aceito com prioridade para manter a resolução. As medições no emissor e no receptor indicaram 270 × 480 na orientação do aparelho. A cadência de captura observada variou de 9,04 a 11,31 fps. O tempo de CPU soma todas as threads do emulador e pode ultrapassar o tempo decorrido. A coluna de saída compara a duração indicada pelas estatísticas de reprodução do Android com o tempo observado no mesmo aparelho virtual.

| Ensaio | Prévia | Saída / tempo em ms | Proporção | Pacotes descartados | Atraso médio do buffer em ms | CPU em s | Quadros capturados / codificados | Codificação em ms |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | Visível | 7.730 / 12.493,2 | 61,9% | 200 | 1.128,389 | 41 | 113 / 103 | 4.681 |
| 1 | Oculta | 11.720 / 12.208,1 | 96% | 0 | 903,175 | 27,01 | 137 / 137 | 653 |
| 1 | Visível | 8.090 / 12.528,8 | 64,6% | 200 | 1.127,56 | 41,65 | 118 / 113 | 3.853 |
| 2 | Oculta | 11.540 / 12.154,6 | 94,9% | 0 | 1.566,977 | 28,29 | 135 / 135 | 360 |
| 2 | Visível | 10.630 / 12.112,8 | 87,8% | 0 | 1.878,427 | 40,64 | 129 / 128 | 1.318 |
| 2 | Oculta | 11.800 / 12.199 | 96,7% | 0 | 1.225,062 | 28,1 | 138 / 138 | 350 |

Quando a prévia ficou visível, o emulador usou mais CPU e a saída de áudio acompanhou uma parcela menor do tempo observado. A perda líquida de pacotes de voz foi zero em todas as janelas. Houve descartes em dois lotes de 200 no primeiro ensaio. O momento dos descartes nem sempre coincidiu com os saltos do relógio. No segundo ensaio, não houve descartes nem saltos de um segundo ou mais.

Esses resultados não medem a proporção de palavras inteligíveis, o consumo de bateria nem o comportamento de um aparelho físico. As janelas da mesma ligação compartilham histórico e filas de áudio. Uma chamada por ordem não isola o efeito da prévia. O padrão de captura permanece o mesmo. Quem desejar pode ocultar a própria imagem com a câmera ligada.
