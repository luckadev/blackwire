# Câmera durante a chamada

Entre com vídeo ou ligue a câmera numa chamada de voz. Para mudar de fonte, use **Escolher câmera** e **Usar câmera escolhida**. Se o navegador informar a orientação das lentes, você também pode ver **Usar câmera frontal** ou **Usar câmera traseira**. As opções dependem da permissão e dos dispositivos disponíveis.

A câmera atual desliga antes da próxima solicitação. A outra pessoa pode perceber uma pausa na imagem. Se você cancelar ou recusar, o vídeo permanece desligado. Use **Ligar câmera** para recomeçar. O estado do microfone é independente. Uma falha ao substituir a faixa nos transmissores encerra a chamada para evitar que apenas parte do grupo receba a imagem.

Quem assiste a uma live não precisa liberar câmera ou microfone. Se você estiver compartilhando a tela, encerre a apresentação antes de trocar de câmera. Ao verificar a imagem, evite apontar a lente para informações privadas. Confira também se o outro participante continua ouvindo sua voz quando desliga o vídeo.

A alpha.4 permite cancelar também enquanto os transmissores ainda estão soltando a câmera anterior. O botão para ligar a câmera volta a ficar disponível ao fim dessa operação. Se você cancelar antes do novo pedido, não deve aparecer outra solicitação de acesso. Se já houver uma caixa de permissão do sistema, o aplicativo descarta qualquer autorização tardia.

## Como o cliente escolhe a câmera

O [controle](../apps/web/camera.js) usa [restrições exatas de captura](https://www.w3.org/TR/mediacapture-streams/#dom-constraindomstringparameters-exact) e confere a fonte entregue antes de habilitá-la. Identificadores de dispositivos e nomes das fontes não fazem parte da sinalização. A faixa fica desativada até que todos os transmissores ativos concluam a [substituição](https://www.w3.org/TR/webrtc/#dom-rtcrtpsender-replacetrack). O cliente descarta permissões concedidas após o cancelamento.

O [teste com câmeras virtuais](../tests/cameras.mjs) verifica que a faixa anterior termina e que novos quadros chegam à outra ponta com o mesmo par WebRTC. Os [testes unitários](../tests/camera.test.js) exercitam seleção, cancelamento e falhas de troca. As verificações em [câmeras físicas](QA.md) continuam pendentes.
