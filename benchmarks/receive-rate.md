# Limite de quadros por destinatário

**EXPERIMENTAL** · No código posterior à [alpha.8](alpha-8.md), use **Limitar a 12 fps** no cartão de uma pessoa para reduzir a frequência da imagem que ela envia a você. O pedido abrange câmera e tela. Para retirar o limite, toque no mesmo botão. Você também pode [pausar a imagem](receiver-video.md) sem perder sua escolha de cadência.

O botão aparece quando a outra ponta anuncia suporte. **O outro aplicativo confirmou o limite de 12 fps** indica que ele leu o novo parâmetro no transmissor. A taxa observada pode variar. Se o pedido falhar ou ficar oito segundos sem resposta, o cliente oferece **Repetir ajuste**. É possível pausar ou retomar a imagem enquanto isso. Ao sair da chamada, a escolha é descartada.

## Três participantes no Chromium

O [teste inicial](https://github.com/luckadev/blackwire/actions/runs/52186775403/job/161376872094) mediu 19,98 fps em seis direções e falhou pela ausência do controle individual. Na [primeira implementação](https://github.com/luckadev/blackwire/actions/runs/52186919407/job/161377334801), limitar o envio de A para B resultou em 12,03 fps no receptor B. C continuou recebendo a 19,97 fps da mesma faixa de A.

A [revisão de compatibilidade](https://github.com/luckadev/blackwire/actions/runs/52187367969/job/161378778589) reproduziu um problema com um cliente que só conseguia solicitar o ajuste. O par descartava o pedido ao ver que o remetente do comando não sabia aplicar o limite na própria câmera. O protocolo agora separa a capacidade de solicitar da capacidade de aplicar. O [teste corrigido](https://github.com/luckadev/blackwire/actions/runs/52187493877/job/161379185262) mediu as taxas abaixo em janelas de aproximadamente 4,4 s, após 1,7 s de estabilização.

| Situação | A codificou para B | B decodificou de A | C decodificou de A |
| --- | ---: | ---: | ---: |
| Câmera sem limite | 19,98 | 19,98 | 19,98 |
| B pediu o limite | 12,04 | 12,04 | 20,01 |
| B retomou após a pausa | 12,04 | 12,03 | 19,98 |
| B retirou o limite | 19,98 | 19,98 | 19,98 |
| Tela sintética, B com limite | 12,04 | 12,04 | 14,99 |

As taxas usam as diferenças de quadros codificados e decodificados divididas pelos intervalos dos relatórios RTP. São médias de janelas finitas. O limite da verificação automatizada é 13 fps para acomodar quadros na borda. A verificação sem limite exige mais de 15 fps na câmera de teste. A medição de tela usa outra fonte.

O teste usa três clientes num único processo Chromium com sinalização em memória, câmeras e microfones sintéticos e conexões WebRTC reais. Exige progresso do áudio e energia positiva nas seis direções. Exercita uma confirmação perdida, uma negativa ao aplicar o parâmetro, perda e retorno da fonte, mudanças de escolha durante a negociação e o caso em que só um dos pares entende o pedido. A pausa continua independente.

## Como o limite funciona

O [módulo do cliente](../apps/web/rate.js) guarda o teto anterior de cada camada da conexão. Ele usa o menor valor entre esse teto e 12. Ao restaurar, remove o parâmetro se ele estava ausente. Mantém a máscara de pausa, a escala de resolução e os parâmetros de bitrate. O [WebRTC](https://www.w3.org/TR/webrtc/#dom-rtcrtpencodingparameters-maxframerate) permite limitar a cadência em cada codificação. A aplicação verifica a leitura após [setParameters](https://www.w3.org/TR/webrtc/#dom-rtcrtpsender-setparameters) antes de confirmar.

O aplicativo não muda a resolução de captura a pedido do receptor. O transporte ainda pode adaptar a imagem e o bitrate. A implementação de um navegador pode compartilhar recursos entre destinatários. Uma redução na taxa de quadros não garante diminuição proporcional no uso de dados ou de CPU. Consulte a [comparação com mudança de perfil na origem](android-remote-profile.md).

## Videochamada, live e reconexão

O [teste integrado da revisão ae91127](https://github.com/luckadev/blackwire/actions/runs/52188255289/job/161381652380) usou dois processos Chromium com contas independentes, sinalização autenticada e serviços temporários. A coluna central mostra a taxa após pausar e retomar a imagem sem retirar o limite. As três taxas são médias da decodificação no receptor.

| Cenário | Com limite | Após retomar | Após retirar o limite |
| --- | ---: | ---: | ---: |
| Videochamada | 11,81 fps | 12,09 fps | 19,70 fps |
| Espectador de live | 11,84 fps | 12,10 fps | 19,98 fps |

O teste exigiu amostras de áudio com energia durante as medições. O espectador recebeu imagem sem publicar mídia. No ensaio de perda total de pacotes por 21.560 ms, o aplicativo substituiu as duas pontas da conexão. O vídeo no sentido ativo e as confirmações das preferências apareceram 1.282 ms depois de liberar o transporte. No outro sentido, o novo transmissor manteve a pausa com zero bytes e zero quadros. Após o comando de retomada, o receptor decodificou a 12,10 fps.

A mesma execução incluiu troca de câmera para tela sintética, perda de confirmação, recusa do ajuste pelo emissor e saída de um participante numa chamada a três. Consulte a [validação dos limites e da restauração de parâmetros](https://github.com/luckadev/blackwire/actions/runs/52188255289/job/161381652715).

## Windows e Android

No [WebView2](https://github.com/luckadev/blackwire/actions/runs/52187692805/job/161379827173), um emissor Edge independente enviou uma superfície animada e áudio sintético. A média do vídeo recebido foi de 23,89 fps antes do pedido, 12,08 fps com o limite, 12,30 fps depois da retomada e 24,16 fps depois de retirar o limite. O áudio avançou e a faixa de vídeo permaneceu a mesma. O laboratório não capturou uma janela real do computador.

No Android 15, o WebView e o Chromium usaram duas contas temporárias, dispositivos virtuais e relay no mesmo runner. As duas imagens permaneceram visíveis nas três janelas. A câmera do Android estava no perfil Economia, com teto de 12 fps. Os dois clientes solicitaram o limite na segunda janela e o retiraram na terceira. O laboratório verificou a leitura do parâmetro nas duas pontas. A coluna de fps usa os quadros **codificados no Chromium**. Os demais contadores da tabela são do **receptor Android**.

A [primeira execução](https://github.com/luckadev/blackwire/actions/runs/52187145116/job/161378075297) antecedeu a correção de compatibilidade. A [segunda execução](https://github.com/luckadev/blackwire/actions/runs/52187692805/job/161379826911) usou o código corrigido. As setas indicam mudanças de dimensão observadas nas amostras. Janela, congelamento acumulado e saída de áudio estão em ms.

| Teste | Etapa | Envio em fps | Resolução recebida | Janela | Bytes de vídeo | Decodificados | Descartados | Congelamentos | Tempo congelado | Saída de áudio |
| --- | --- | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | Antes | 20,01 | 640 × 360 → 960 × 540 | 12.149 | 477.109 | 225 | 14 | 11 | 3.034 | 10.440 |
| 1 | Com limite | 12,02 | 960 × 540 | 12.194 | 482.728 | 145 | 0 | 2 | 542 | 10.620 |
| 1 | Depois | 19,88 | 960 × 540 | 12.004 | 749.544 | 239 | 0 | 8 | 1.754 | 9.900 |
| 2 | Antes | 20,01 | 480 × 270 → 640 × 360 | 12.095 | 354.778 | 154 | 79 | 11 | 4.073 | 9.720 |
| 2 | Com limite | 12,01 | 640 × 360 → 960 × 540 | 12.117 | 258.218 | 146 | 0 | 5 | 1.636 | 9.450 |
| 2 | Depois | 19,56 | 960 × 540 → 640 × 360 | 12.307 | 286.894 | 170 | 60 | 15 | 6.192 | 9.170 |

Nas duas execuções, os descartes caíram a zero quando o limite estava ativo. Os congelamentos diminuíram e ainda ocorreram nos dois ensaios. O [limiar de congelamento](https://www.w3.org/TR/webrtc-stats/#dom-rtcinboundrtpstreamstats-freezecount) depende da duração média dos últimos 30 quadros apresentados. O próprio critério muda com a cadência. O emissor também adaptou a resolução. Na primeira chamada, a janela limitada teve mais bytes de vídeo que a janela inicial. A duração de áudio vem do contador de amostras da saída WebRTC e pode divergir do relógio de parede. O resultado não mede escuta humana, economia de bateria ou estabilidade em rede móvel.

## Live no Android antes de autorizar sensores

O [ensaio adicional em Android 15](https://github.com/luckadev/blackwire/actions/runs/52188389310/job/161382072141) abriu uma conversa direta entre duas contas de teste. Após a amizade e a troca de mensagens, o WebView entrou como espectador de uma live iniciada no Chromium. O [roteiro](https://github.com/luckadev/blackwire/blob/1a6e0b918de956abaa7436566f5adcae0120d123/qa/android-call/run.mjs) mediu cinco janelas na mesma conexão, antes de qualquer concessão de acesso à câmera ou ao microfone do Android.

| Etapa | Janela em ms | Quadros decodificados | Bytes de vídeo | Amostras de áudio | Avanço do reprodutor em ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Inicial | 5.621 | 95 | 199.872 | 231.360 | 5.187 |
| Com limite | 5.513 | 40 | 25.902 | 226.560 | 5.107 |
| Pausa | 5.504 | 0 | 0 | 256.800 | 6.031 |
| Retomada | 5.578 | 65 | 41.340 | 226.560 | 5.126 |
| Sem limite | 5.756 | 104 | 75.872 | 239.520 | 5.805 |

O aplicativo do espectador fez zero pedidos a `getUserMedia`. O sistema continuou sem conceder as duas permissões. Em todas as leituras, a conexão do espectador tinha zero faixas anexadas aos transmissores e zero bytes de mídia RTP de saída. Conexões WebRTC ainda trocam sinalização e pacotes de controle. O teste também exigiu energia positiva do áudio recebido. Ao sair o apresentador, a conexão fechou no Android. Em seguida, o mesmo ensaio completou o fluxo de convite, voz, vídeo, recusa de tela e encerramento de captura em segundo plano.

A verificação usou o APK de laboratório num emulador, uma câmera e um microfone virtuais no Chromium e um relay descartável. A medição se limita a um espectador nesse cenário. Não verifica a saída física de som nem autoriza ampliar a audiência.

Na continuação em chamada bidirecional, a janela anterior ao limite teve 10 congelamentos. Com o limite foram 4, e depois de retirá-lo foram 9. Os descartes foram 19, 0 e 19. O vídeo recebido variou entre 640 × 360 e 960 × 540 na primeira janela e permaneceu em 960 × 540 nas duas seguintes.
