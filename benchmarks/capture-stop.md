# Interrupção de vídeo durante uma chamada

## Falha reproduzida

O [teste de controle](https://github.com/luckadev/blackwire/actions/runs/52155235482/job/161275264857) partiu do cliente da alpha.5. Com a câmera ligada, o cliente pediu acesso à tela. O teste atrasou a entrega da faixa virtual ao aplicativo. O segundo cliente continuou decodificando novos quadros da câmera e o botão para desligá-la estava desabilitado. O controle falhou na asserção de disponibilidade do botão.

Na [execução com a correção](https://github.com/luckadev/blackwire/actions/runs/52155669358/job/161276646013), os cinco cenários passaram. O teste prosseguiu com a troca para a tela, decodificou mais dez quadros no segundo intervalo e verificou a saída da chamada. A correção é posterior aos pacotes da alpha.5.

## Condições do teste

Dois processos Chromium em um runner Linux, contas independentes, Supabase descartável e transporte WebRTC entre os clientes. Câmera, tela e microfone virtuais. O [teste](../tests/capture-stop.mjs) usa a chamada de captura no próprio clique. Atrasar a entrega da faixa ao aplicativo não reproduz o bloqueio de foco pelo seletor de cada sistema.

| Ação | O que o teste exige |
|---|---|
| Desligar a câmera enquanto aguarda a tela | A câmera termina, a faixa tardia de tela termina sem entrar no transmissor e o cliente remoto fica sem imagem e com voz. |
| Interromper a tela enquanto o transmissor conclui a troca | O transmissor recebe a faixa desabilitada. O cliente a encerra antes de liberar a promessa de troca e depois a remove. |
| Perder a fonte durante a mesma troca | Um evento sintético de fim da faixa exercita o tratamento da perda sem religar a captura. |
| Cancelar o pedido de câmera e tentar outra vez | A faixa tardia termina. A próxima tentativa entrega vídeo. |
| Cancelar só o pedido de tela | A câmera original continua no transmissor. O outro cliente recebe mais quadros e o histórico de conexões não cresce. |

A avaliação de áudio usa a energia do sinal no receptor. O teste não inclui escuta humana nem mede a latência até o último quadro no monitor. O diálogo nativo pode exigir cancelamento pelo próprio sistema. Ainda é necessário interromper uma janela escolhida com consentimento no Windows 11 e repetir o teste com câmera física.

## Referências

O [W3C](https://www.w3.org/TR/screen-capture/#dom-mediadevices-getdisplaymedia) exige uma nova autorização de tela durante uma interação do usuário. O teste preserva o gesto e solicita apenas vídeo. A operação de [troca da faixa](https://www.w3.org/TR/webrtc/#dom-rtcrtpsender-replacetrack) é assíncrona. O [encerramento local](https://www.w3.org/TR/mediacapture-streams/#dom-mediastreamtrack-stop) e o evento de fim por causa externa são caminhos distintos.
