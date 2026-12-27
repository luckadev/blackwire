# Câmera durante a chamada

Entre com vídeo ou ligue a câmera numa chamada de voz. Para mudar de fonte, use **Escolher câmera** e **Usar câmera escolhida**. Se o navegador informar a orientação das lentes, você também pode ver **Usar câmera frontal** ou **Usar câmera traseira**. As opções dependem da permissão e dos dispositivos disponíveis.

A câmera atual desliga antes da próxima solicitação. A outra pessoa pode perceber uma pausa na imagem. Se você cancelar ou recusar, o vídeo permanece desligado. Use **Ligar câmera** para recomeçar. O estado do microfone é independente. Uma falha ao substituir a faixa nos transmissores encerra a chamada para evitar que apenas parte do grupo receba a imagem.

Quem assiste a uma live não precisa liberar câmera ou microfone. Se você estiver compartilhando a tela, encerre a apresentação antes de trocar de câmera. Ao verificar a imagem, evite apontar a lente para informações privadas. Confira também se o outro participante continua ouvindo sua voz quando desliga o vídeo.

A alpha.4 permite cancelar também enquanto os transmissores ainda estão soltando a câmera anterior. O botão para ligar a câmera volta a ficar disponível ao fim dessa operação. Se você cancelar antes do novo pedido, não deve aparecer outra solicitação de acesso. Se já houver uma caixa de permissão do sistema, o aplicativo descarta qualquer autorização tardia.

## Antes de compartilhar uma janela

Na **alpha.5**, a câmera pode continuar transmitindo enquanto o seletor de tela está aberto. O controle para desligá-la fica indisponível durante o pedido. Desligue a câmera antes de abrir o seletor se precisar interromper a imagem. Se já o abriu, cancele pelo sistema e volte ao aplicativo.

Na alpha.6, o aplicativo mostra quando a câmera ainda está ligada. Se o sistema permitir interagir com o aplicativo durante a seleção, você tem duas opções.

* **Desligar câmera** interrompe a imagem e cancela o pedido de tela. A chamada de voz continua.
* **Cancelar pedido de tela** mantém a câmera como estava. A outra pessoa continua vendo a imagem se a câmera estava ligada.

Para desistir de ligar a câmera numa conversa de voz, use **Cancelar pedido de câmera**. Se o diálogo do sistema ainda estiver aberto, feche-o. O aplicativo não controla esse diálogo. Se a autorização chegar depois do cancelamento, o cliente descarta a faixa recebida.

Quando a fonte já estiver em preparação, use **Parar transmissão da tela** ou **Desligar câmera**. O cliente encerra a faixa local e aguarda a liberação dos transmissores antes de permitir outro pedido. Veja o [ensaio com duas contas](../benchmarks/capture-stop.md).

## Como o cliente escolhe a câmera

O [controle](../apps/web/camera.js) usa [restrições exatas de captura](https://www.w3.org/TR/mediacapture-streams/#dom-constraindomstringparameters-exact) e confere a fonte entregue antes de habilitá-la. Identificadores de dispositivos e nomes das fontes não fazem parte da sinalização. A faixa fica desativada até que todos os transmissores ativos concluam a [substituição](https://www.w3.org/TR/webrtc/#dom-rtcrtpsender-replacetrack). O cliente descarta permissões concedidas após o cancelamento.

O [teste com câmeras virtuais](../tests/cameras.mjs) verifica que a faixa anterior termina e que novos quadros chegam à outra ponta com o mesmo par WebRTC. Os [testes unitários](../tests/camera.test.js) exercitam seleção, cancelamento e falhas de troca. As verificações em [câmeras físicas](QA.md) continuam pendentes.

## Qualidade de vídeo na alpha.5

As opções a seguir ainda não estão nos instaladores da alpha.4. Abra **Qualidade de vídeo e tela** antes de entrar ou durante a chamada. Se o sistema só oferecer a câmera, procure **Qualidade da câmera**. Escolher um perfil antes de entrar não aciona os sensores. Quem apenas assiste à live não tem controles de captura.

| Perfil | Câmera | Tela |
|---|---|---|
| Poucos dados | 320 × 180 a 10 fps | 640 × 360 a 5 fps |
| Economia | 480 × 270 a 12 fps | 960 × 540 a 10 fps |
| Equilibrado | 960 × 540 a 24 fps | 1280 × 720 a 15 fps |
| Mais detalhes | 1280 × 720 a 24 fps | 1920 × 1080 a 12 fps |
| Mais movimento | 640 × 360 a 30 fps | 1280 × 720 a 30 fps |

O aplicativo começa em **Equilibrado**. Os dois primeiros perfis pedem limites de tamanho e de quadros por segundo. Os outros indicam preferências. A orientação do aparelho pode inverter a largura e a altura. **Captura atual** mostra os valores que o sistema informa para a faixa local. A conexão, o conteúdo e o aparelho de quem recebe influenciam a imagem entregue. Os perfis não garantem uma taxa de dados ou de quadros. Cada conversa mantém suas escolhas em memória enquanto está aberta.

O ajuste usa [applyConstraints](https://www.w3.org/TR/mediacapture-streams/#dom-mediastreamtrack-applyconstraints) na mesma faixa. O cliente mantém a seleção da câmera e informa se o sistema recusar a mudança. Você ainda pode parar de compartilhar durante o ajuste. A [captura de tela](https://www.w3.org/TR/screen-capture/#dom-mediadevices-getdisplaymedia) requer uma nova escolha no seletor do sistema a cada início. O aplicativo pede somente a imagem. A alpha.6 não envia tela no Android. O [experimento no Android](../benchmarks/android-projection.md) usa um perfil fixo e depende de autorização do sistema. A [alpha.7](ANDROID-SCREEN.md) serve para validar o comportamento sem as configurações do laboratório. O envio de áudio do sistema continua pendente.

**Ocultar prévia** retira sua imagem apenas da sua tela. A outra pessoa continua recebendo o vídeo e o aviso **Câmera ligada** fica visível. Para interromper o envio, use **Desligar câmera**. Para encerrar a apresentação, use **Parar transmissão da tela**.

## Receber até 12 fps

No código posterior à alpha.8, o botão **Limitar a 12 fps** aparece no cartão da pessoa quando o cliente dela oferece suporte. Toque uma vez para pedir o limite e aguarde a confirmação. Toque de novo para retirar o pedido. Se não houver confirmação, use **Repetir ajuste**. A voz e a pausa da imagem têm controles separados.

A escolha afeta o vídeo que você recebe dessa pessoa, inclusive quando ela apresenta a tela. Para voltar a acompanhar um movimento rápido, retire o limite. O perfil da sua própria câmera continua no painel de qualidade. Em uma live, o espectador pode pedir o limite sem ligar a câmera. Consulte os [resultados no laboratório](../benchmarks/receive-rate.md).
