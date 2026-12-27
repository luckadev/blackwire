# Perfil de quem envia e fluidez no Android

**EXPERIMENTAL** · O perfil **Economia** teve menos congelamentos que o **Equilibrado** na primeira chamada. Na repetição, a contagem variou de 5 a 8 com **Economia** e ficou em 7 com **Equilibrado**. O aplicativo continua com a seleção manual e sem mudança do padrão. Quem testa uma conexão instável pode pedir à pessoa que transmite para experimentar **Economia** em **Qualidade da câmera** ou **Qualidade de vídeo e tela**. Em grupo, mudar o perfil da própria câmera afeta todos os destinatários.

## O ensaio

A [execução no GitHub Actions](https://github.com/luckadev/blackwire/actions/runs/52185250754/job/161371932080) usou o [cliente em desenvolvimento](https://github.com/luckadev/blackwire/tree/e667668acbffa817dc96eba40c07800a2e06f7b1) e um [roteiro de laboratório](https://github.com/luckadev/blackwire/blob/d3878a41d15ef33d59e1e84e0a76c6b3c385ff6d/qa/android-call/run.mjs#L655-L691). O Chromium variou o perfil com as duas câmeras virtuais ativas. O Android 15 manteve a prévia visível, a câmera em 270 × 480 a 12 fps e a mesma conexão. O relay e a autenticação ficaram no runner. O teste usou somente contadores agregados.

Na [primeira tentativa](https://github.com/luckadev/blackwire/actions/runs/52184234539/job/161368637073), o teste exigia 480 × 270 em paisagem. A câmera abriu em retrato e o teste parou antes da primeira janela. A [correção](https://github.com/luckadev/blackwire/commit/d3878a41d15ef33d59e1e84e0a76c6b3c385ff6d) aceita as duas orientações iniciais. Antes de cada janela, confere se dimensões, taxa de quadros, faixa e conexão permanecem as mesmas no Android. A comparação ampliou o tempo do ensaio somente na branch de laboratório.

## O que chegou ao Android

O [coletor](../qa/android-call/continuity.mjs) mediu cinco janelas na ordem abaixo. Antes de cada uma, houve 2,4 s para estabilização. A primeira coluna de tamanho descreve a câmera do Chromium. A segunda mostra a dimensão do último quadro recebido no Android. Os tempos estão em milissegundos. A saída de áudio usa a variação de `totalSamplesDuration` do reprodutor WebRTC.

| Perfil | Captura no Chromium | Último quadro | Janela | Decodificados | Descartados | Congelamentos | Tempo congelado | Saída de áudio |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Equilibrado | 960 × 540 a 20 fps | 320 × 180 | 12360 | 248 | 0 | 5 | 1328 | 10720 |
| Economia | 480 × 270 a 12 fps | 480 × 270 | 12336 | 148 | 0 | 3 | 956 | 10260 |
| Poucos dados | 320 × 180 a 10 fps | 320 × 180 | 12305 | 126 | 0 | 1 | 366 | 10540 |
| Economia | 480 × 270 a 12 fps | 480 × 270 | 12446 | 151 | 0 | 0 | 0 | 10440 |
| Equilibrado | 960 × 540 a 20 fps | 960 × 540 | 12395 | 215 | 26 | 4 | 1899 | 10080 |

Com **Equilibrado**, a mesma câmera de 960 × 540 terminou uma janela em 320 × 180 e a outra em 960 × 540 no receptor. A dimensão do último quadro não revela todas as mudanças de resolução. A saída de áudio avançou nas cinco janelas. O Chromium decodificou entre 129 e 133 quadros do Android em cada uma.

## Repetição em outra ordem

A [segunda execução](https://github.com/luckadev/blackwire/actions/runs/52186658368/job/161376508617) inverteu os perfis das pontas e do centro da sequência. O [roteiro](https://github.com/luckadev/blackwire/tree/e5649a9a2cee9585db911d8467e1413312ad4a7a/qa/android-call) manteve os dois vídeos ativos e a prévia visível. A câmera virtual do Android continuou em 270 × 480 a 12 fps. Para identificar mudanças de resolução, o coletor registrou as dimensões no começo de cada janela e voltou a consultá-las depois de cada espera de 400 ms. As dimensões não mudaram nas amostras de uma mesma janela. Uma transição mais curta pode passar despercebida.

| Perfil | Imagem no Android | Janela em ms | Bytes de vídeo | Decodificados | Descartados | Congelamentos | Tempo congelado em ms | Saída de áudio em ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Poucos dados | 320 × 180 | 12.363 | 126.840 | 124 | 0 | 3 | 966 | 9.260 |
| Economia | 480 × 270 | 12.174 | 172.681 | 147 | 0 | 8 | 2.316 | 9.720 |
| Equilibrado | 960 × 540 | 12.532 | 761.964 | 160 | 75 | 7 | 3.581 | 9.900 |
| Economia | 480 × 270 | 12.327 | 174.044 | 148 | 0 | 5 | 1.568 | 9.900 |
| Poucos dados | 320 × 180 | 12.371 | 103.653 | 125 | 0 | 0 | 0 | 9.850 |

Com Equilibrado, o receptor descartou 75 quadros e acumulou 3.581 ms de congelamento. Com Economia e Poucos dados, o contador de descarte não avançou. Mesmo assim houve congelamentos em três dessas quatro janelas. Na última janela, com Poucos dados, o contador de congelamentos ficou em zero. O perfil também produziu uma imagem menor, de 320 × 180. Conferir a legibilidade antes de escolher essa opção para a câmera. O ensaio foi de câmera, sem avaliar texto em compartilhamento de tela.

## Limites

A [definição de congelamento](https://www.w3.org/TR/webrtc-stats/#dom-rtcinboundrtpstreamstats-freezecount) leva em conta o intervalo médio entre quadros. Mudar a cadência altera também o limiar. O [tempo acumulado](https://www.w3.org/TR/webrtc-stats/#dom-rtcinboundrtpstreamstats-totalfreezesduration) pode atravessar a borda da janela. Foram dez janelas em duas chamadas. A primeira teve uma passagem por Poucos dados e a segunda teve uma passagem por Equilibrado. A comparação não separa adaptação do codificador, carga da máquina e variação do receptor. Não há medida de nitidez percebida, bateria ou escuta humana.

Na próxima comparação, separar o efeito do limite de quadros por destinatário do efeito da resolução de captura. Em Android ARM64, manter o mesmo enquadramento e a mesma rede, avaliar a legibilidade e ouvir nos dois sentidos com consentimento e sem gravação. O [teste de pausa seletiva](receiver-video.md) mede outro cenário, em que a pessoa escolhe receber apenas a voz de um participante.
