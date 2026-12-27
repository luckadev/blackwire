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

| Ensaio e destino | Tempo observado (ms) | Relógio de áudio (ms) | Áudio recebido (ms) | Substituídas | Quadros decodificados | Descartes | Congelamentos | Total congelado (ms) | Maior intervalo adjacente (ms) |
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

O tempo observado vem de `performance.now()`. O relógio de áudio vem de `currentTime`. A duração recebida vem de `totalSamplesDuration` no fluxo de entrada, incluindo amostras de substituição. Os congelamentos e sua duração vêm de `freezeCount` e `totalFreezesDuration` do [WebRTC Stats](https://www.w3.org/TR/webrtc-stats/). O limiar de congelamento depende da duração média dos 30 quadros anteriores. Por isso, o número de ocorrências pode aumentar enquanto o tempo total cai. Os contadores de vídeo e de áudio podem ser atualizados em instantes diferentes. Nenhuma dessas medidas permite inferir o que uma pessoa ouviu.

O maior intervalo adjacente compara o tempo de apresentação de dois quadros sucessivos, identificados por `presentedFrames` com diferença de uma unidade. Um [callback de vídeo](https://wicg.github.io/video-rvfc/) pode pular apresentações. No Android de A, a primeira janela teve 56 callbacks e uma diferença de 95 entre o primeiro e o último contador, com 40 apresentações sem callback próprio. A comparação usa apenas os pares adjacentes observáveis. Lacunas que envolvem vários quadros ficam fora dessa coluna.

Nos seis intervalos mais discrepantes do Android, um por janela, o relógio avançou entre 3.692 e 3.860 ms a mais que o tempo local. Na volta de C, avançou 4.265 ms em 475,3 ms. A duração de áudio recebida cresceu 280 ms, com 665 amostras substituídas. A chamada a `getStats()` levou 9,5 ms no fim desse intervalo. O contador de síntese na saída permaneceu em zero nas seis janelas completas. Essa medida da saída é distinta da substituição de amostras pelo receptor. Os dados não isolam a causa do salto.

## Decisão

Manter a configuração do aplicativo. Nas duas janelas do Android de C houve zero quadros descartados, contra 129 em A, mas também houve 26 congelamentos contra 19. O tempo somado em congelamentos ficou em 7.813 ms contra 8.886 ms. Cada ensaio usa outro runner e as duas janelas de cada chamada são correlacionadas. As resoluções se sobrepõem. O teste não isola o efeito da resolução nem sustenta uma recomendação para celulares reais.

A próxima comparação deve desligar as duas câmeras e manter a mesma rota de áudio. Confirmar com escuta humana, hardware físico e mudança de rede antes de ampliar o piloto.
