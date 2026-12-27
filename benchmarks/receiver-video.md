# Pausar o vídeo de uma pessoa

**EXPERIMENTAL** · Recurso em desenvolvimento, ausente dos instaladores da [alpha.8](alpha-8.md). Durante uma chamada ou ao assistir a uma live, escolha **Pausar vídeo recebido** no cartão da pessoa. A imagem some deste aparelho. O microfone, a própria câmera e o vídeo dos demais continuam no estado que você escolheu. Para recuperar a imagem, use **Voltar a receber vídeo**. Para parar de enviar sua própria imagem, use os controles de câmera ou de compartilhamento.

## O que o outro aplicativo confirma

O receptor esvazia o reprodutor de vídeo e preserva o de áudio. Se o outro cliente anunciar suporte durante a negociação, a preferência segue para a conexão daquela pessoa. O remetente desativa as codificações do transmissor de vídeo dessa conexão. Ele confere o resultado antes de confirmar. Na volta, restaura só as camadas que estavam ativas. O código não solicita permissão de câmera, não inicia captura e não substitui uma fonte que já parou.

O pedido e a resposta usam o canal autenticado de sinalização. Só valem para o par, a sessão e a negociação em curso. A revisão crescente impede que um pedido atrasado desfaça o mais recente. A preferência dura até a saída da chamada. Ao restabelecer uma conexão, o receptor mantém a imagem oculta e repete o pedido se o outro aplicativo aceitar. Pode haver tráfego antes da nova confirmação.

Sem suporte, em caso de recusa ou após oito segundos sem confirmação da pausa, o aviso informa que o envio pode continuar. Se a imagem voltar mas o recibo de retomada se perder, o botão de pausa continua disponível. A opção de repetir a retomada fica separada. A [primeira tentativa](https://github.com/luckadev/blackwire/actions/runs/52181279133/job/161359115131) falhou nesse cenário. A [correção](https://github.com/luckadev/blackwire/actions/runs/52181568060/job/161360047985) passou também com a sessão vencida.

## Por que medir o envio

No [ensaio inicial](https://github.com/luckadev/blackwire/actions/runs/52181003364/job/161358198482), tirar a imagem da tela ainda deixou chegar 72.590 bytes de vídeo e 43 quadros decodificados em cerca de 2,1 s. A [especificação WebRTC](https://www.w3.org/TR/webrtc/#dom-rtcrtpencodingparameters-active) permite suspender o envio de uma codificação sem remover o transmissor. O contador [bytesReceived](https://www.w3.org/TR/webrtc-stats/#dom-rtcinboundrtpstreamstats-bytesreceived) mede a carga útil RTP. Zero no intervalo observado não significa que a conexão inteira parou de consumir dados.

Na [prova com três participantes](https://github.com/luckadev/blackwire/actions/runs/52181568060/job/161360047985), o Chromium usou três conexões WebRTC locais, com seis objetos RTCPeerConnection, com roteamento de sinalização em memória e fontes sintéticas. Cada intervalo veio após 1,7 s para esvaziar a fila. Ao pausar A para B, o envio e a recepção de vídeo nessa direção ficaram em zero bytes e zero quadros. C recebeu 79.012 bytes de A. As seis direções de áudio continuaram. Depois de retomar, B recebeu 73.950 bytes e decodificou 42 quadros de A. A execução incluiu a parada e o reinício da câmera com a pausa ativa.

## Clientes independentes

O [teste de integração](https://github.com/luckadev/blackwire/actions/runs/52181730262/job/161360567561) usou dois processos Chromium, duas contas autenticadas e um ambiente temporário com Auth, Postgres e Realtime. A pausa e a confirmação passaram pelo servidor. A medição começou após 1,4 s de áudio e cobriu mais dois segundos de amostras.

| Cenário | Bytes de vídeo no início e no fim da pausa | Quadros no início e no fim | Quadros após retomar | RMS de áudio na pausa |
| --- | ---: | ---: | ---: | ---: |
| Videochamada | 271.038 | 130 | 158 | 0,514 |
| Espectador de live | 148.467 | 139 | 157 | 0,471 |

O espectador não publicou mídia. No teste separado de três participantes, o emissor mudou da câmera para uma tela sintética durante a pausa. O contador de envio para B ficou inalterado desde antes da troca. Na janela de medição seguinte, C decodificou 32 quadros. O [WebView2 no Windows](../docs/WINDOWS-AUDIO.md) também recebeu, pausou e retomou a imagem de outro processo.

## Android 15

No [emulador com painel original](https://github.com/luckadev/blackwire/actions/runs/52181395675/job/161359519708), a câmera virtual do Android enviou a 480 × 270 e até 12 fps. O [coletor](../qa/android-call/playout.mjs) esperou 2,4 s antes de cada intervalo. Os dois lados usaram o mesmo par, as mesmas faixas e um relay de teste no runner. A tabela mede o que chegou ao Android. A coluna de CPU soma o tempo das threads do processo QEMU e divide pela duração real. Por isso pode ultrapassar 1.

| Prévia local | Vídeo recebido | Janela em ms | Bytes de vídeo | Quadros | Tempo de amostras de áudio em ms | CPU em s/s |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Visível | Ativo | 12.110 | 464.266 | 225 | 9.170 | 3,220 |
| Oculta | Ativo | 12.099 | 679.203 | 238 | 10.350 | 3,142 |
| Oculta | Pausado | 12.008 | 0 | 0 | 11.810 | 1,342 |
| Oculta | Retomado | 12.076 | 303.735 | 240 | 9.900 | 3,181 |
| Visível | Ativo | 12.021 | 298.227 | 242 | 9.720 | 3,273 |

Ao pausar, a taxa de CPU do emulador ficou 57,6% abaixo da média das duas janelas vizinhas com a prévia oculta. O Android recebeu 566.880 amostras de áudio e o Chromium decodificou 137 quadros enviados pelo Android. A duração acumulada das amostras é um contador do receptor. Ela pode divergir do relógio do reprodutor. Um ensaio com sensores virtuais não mede a bateria de um celular, a percepção de voz nem o efeito isolado de cada componente.

Antes do ensaio, o Android registrou 5 e 15 congelamentos nas duas trocas de lente. A [fluidez após trocar de câmera](android-receiver-a8.md) ainda precisa de investigação. A pausa voluntária ajuda quem quer priorizar o áudio. A câmera e a tela devem funcionar com vídeo ativo.

## Retorno à chamada

A [primeira medição](https://github.com/luckadev/blackwire/actions/runs/52182744971/job/161363820198) reteve por 1,5 s o pedido enviado depois da conexão. Um cliente que saiu e voltou teve um novo transmissor. Antes de o pedido chegar, A enviou 28 quadros e 26.698 bytes a B. Ao inverter os papéis, B enviou 27 quadros e 26.614 bytes a A. A imagem permanecia oculta no receptor.

O [teste direcionado da correção](https://github.com/luckadev/blackwire/actions/runs/52182869387/job/161364215682) enviou a preferência com a descrição do WebRTC. Os contadores do novo transmissor não indicaram bytes nem quadros nos dois sentidos. A retomada durante a negociação também passou.

A [revisão e667668](https://github.com/luckadev/blackwire/commit/e667668acbffa817dc96eba40c07800a2e06f7b1) leva a preferência na oferta e na resposta. Se a pessoa mudar de ideia antes de chegar a resposta, o cliente atualiza o pedido ao conectar. A confirmação da pausa continua separada. Um cliente que não reconhece a preferência inicial ainda pode enviar vídeo antes de reagir ao pedido posterior.

No [teste com duas contas autenticadas](https://github.com/luckadev/blackwire/actions/runs/52183101786/job/161364973888), o Chromium interrompeu o transporte de mídia por 21.531 ms. A sinalização ficou ativa. Os clientes negociaram um novo par durante a perda. Após liberar a mídia, o vídeo ativo e a confirmação da pausa foram observados em 1.279 ms. A voz continuou avançando no receptor que escolheu pausar. O novo transmissor tinha uma faixa ligada, todas as codificações inativas e um relatório de vídeo com zero bytes e zero quadros codificados. Depois da medição e da retomada manual, os dois vídeos estavam ativos aos 5.098 ms. Esse segundo tempo inclui a espera deliberada e a interação do teste.

No [Windows](https://github.com/luckadev/blackwire/actions/runs/52183028719/job/161364731832), a segunda execução manteve 4.761 bytes de vídeo antes e depois da pausa. O receptor recebeu 120.960 amostras de áudio nesse intervalo. Com a retomada, o total de vídeo chegou a 8.330 bytes e o reprodutor decodificou mais 27 quadros na faixa original.

Na [repetição em Android 15](https://github.com/luckadev/blackwire/actions/runs/52183028719/job/161364732161), o vídeo recebido ficou em zero bytes e zero quadros por 12.005 ms. Nesse período chegaram 571.200 amostras de áudio. O Chromium decodificou 137 quadros do Android. Sem prévia local, as taxas de CPU do emulador antes, durante e depois da pausa foram 3,086, 1,828 e 2,969 s/s. O valor durante a pausa ficou 39,6% abaixo da média das janelas adjacentes. A diferença entre os ensaios indica que não há uma taxa fixa de economia. Nas duas trocas de câmera dessa repetição, com o vídeo ativo, o Android registrou 11 e 19 congelamentos.

Na [execução da main](https://github.com/luckadev/blackwire/actions/runs/52184069593/job/161368101030), o intervalo de perda durou 21.837 ms. O vídeo ativo e a confirmação de pausa voltaram em 1.282 ms. O transmissor pausado produziu um relatório com zero bytes e zero quadros. Após a retomada manual, os dois vídeos estavam ativos aos 5.134 ms. A execução confirmou a recuperação do áudio acima do limiar do teste nos dois sentidos. Também verificou a interrupção do vídeo na troca para tela, o encerramento da live diante de falha de autorização e a continuidade do par restante após a remoção de uma pessoa.
