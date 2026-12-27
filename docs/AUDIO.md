# Microfone e saída de áudio

## Microfone ao entrar

Na alpha.8, selecione o modo antes de entrar por voz ou vídeo, ou de iniciar uma live. A opção acompanha você entre salas até sair da conta ou recarregar o aplicativo. Confira a escolha sempre que abrir o BLACKWIRE. **Assistir à live** continua sem abrir o seu microfone.

* **Aberto** é o padrão. Os participantes podem ouvir você assim que a chamada conectar.
* **Silenciado** mantém o envio em silêncio até você clicar em **Ativar microfone**.
* **Apertar para falar** envia sua voz enquanto você segura o botão. Com o foco nele, mantenha pressionado Espaço ou Enter. Para usar um atalho com a janela ativa, escolha F8 ou F9 antes de entrar. **Só o botão** desativa esses atalhos. O aplicativo ignora o atalho enquanto você digita ou escolhe uma opção. Ao mudar para outra janela, solte a tecla e aperte de novo quando voltar. Escape interrompe a fala. Se você desativar o modo durante a chamada, o microfone volta a ficar aberto, salvo se também estiver silenciado.

Os três modos pedem acesso ao microfone. O sistema pode mostrar o indicador mesmo quando você envia silêncio. Para encerrar a captura, saia da chamada. Ao trocar a entrada, o envio pausa até a confirmação. Se a troca falhar em modo aberto, ative o microfone anterior apenas quando quiser voltar a falar.

## Antes de entrar

Abra **Configurar áudio** dentro de uma conversa e escolha **Testar microfone**. Autorize apenas se quiser usar o microfone. Fale normalmente e observe o nível. **Sinal detectado** indica que o medidor recebeu som. Um teste local não confirma se a outra pessoa está ouvindo.

O teste usa [Web Audio](https://www.w3.org/TR/webaudio-1.0/#AnalyserNode). A análise fica na memória do cliente. O som não toca nos alto-falantes, não é gravado em arquivo e não entra na chamada. A captura cessa após 15 segundos, ao clicar em **Parar teste**, fechar o painel, ocultar a página ou sair da conversa. Uma permissão concedida depois do cancelamento não inicia a análise. Para entrar na chamada, escolha o botão de voz ou vídeo.

## Em chamada

Se houver dispositivos identificados, abra **Dispositivos de áudio**. O sistema pode ocultar nomes até autorizar o uso. A lista considera apenas as entradas e saídas disponíveis para esta origem. A preferência só dura enquanto a conversa permanece aberta. Nenhum identificador de hardware é salvo no servidor.

* **Microfone** · Quando a permissão chega, a nova faixa começa desligada. O cliente troca os transmissores antes de liberar o som e preserva o estado de mudo e de apertar para falar. Se apenas parte das trocas funcionar, tenta voltar ao microfone anterior. Se essa volta falhar, encerra a chamada. Se o microfone ativo desconectar, a chamada também se encerra.
* **Saída de áudio** · A lista depende de suporte e autorização. O cliente silencia o elemento durante a troca. A escolha anterior não pode terminar por cima da nova. Se o sistema negar o dispositivo selecionado, o áudio afetado fica silenciado. Selecione outra saída ou use **Voltar à saída padrão**. Confira o destino no sistema antes de ativar o som.
* **Android** · A WebView pode oferecer apenas o controle de áudio do sistema. Mudar a entrada também pode alterar a saída. Testes em Bluetooth, alto-falante e fone físico continuam pendentes. A aplicação pode encerrar a chamada quando for para segundo plano.
* **Quem assiste a uma live** · Não há botão de teste nem seleção de entrada na transmissão. Assistir não pede acesso ao microfone ou à câmera.

## Decisões e evidência

A troca usa [RTCRtpSender.replaceTrack](https://www.w3.org/TR/webrtc/#dom-rtcrtpsender-replacetrack). A [exposição de dispositivos](https://www.w3.org/TR/mediacapture-streams/#device-information-exposure) varia por permissão. O navegador decide se pode usar [setSinkId](https://www.w3.org/TR/audio-output/#dom-htmlmediaelement-setsinkid). No [Chromium usado como referência](https://github.com/chromium/chromium/blob/591a7345b28e38a73c0c83f4adfa4114cbf389b5/third_party/blink/renderer/platform/runtime_enabled_features.json5#L892-L897) esse recurso está desabilitado no Android. O cliente verifica a capacidade disponível a cada sessão.

A suíte contém [testes de ciclo de vida](../tests/audio.test.js), [controles de dispositivo em Chromium](../tests/devices.mjs) e [recepção de mídia](../tests/media.mjs). Consulte o [estado de desenvolvimento](DEVELOPMENT_STATE.md) para distinguir testes sintéticos de verificações físicas.

## Se a chamada conectar sem som

Nas avaliações alpha.1 e alpha.2, a reprodução podia ficar parada à espera da câmera. Para testar a correção, use a alpha.4 nos dois dispositivos. Mantenha as câmeras desligadas no início e confirme que cada pessoa ouve a outra. Verifique também se o volume individual está aberto e se a saída escolhida está disponível. Ao perder uma saída configurada, o cliente silencia o áudio afetado. Em **Dispositivos de áudio**, escolha a saída correta antes de continuar.

A partir da alpha.3, o cliente usa um elemento de áudio por participante. A [troca de câmera](CAMERA.md) não muda a saída de som. O [teste de regressão](../research/reverse-engineering/003-voice-playback.md) acompanha a reprodução antes, durante e depois do vídeo.


## Retomada e diagnóstico na alpha.4

Se a reprodução pausar durante a chamada, use **Retomar áudio** ou **Retomar vídeo** junto ao nome da pessoa. Para retomar áudio e vídeo juntos, use **Ativar reprodução**. Ao usar o teclado, o foco volta ao volume daquela pessoa. O botão mantém o volume, a saída e o estado de silêncio. O [nome acessível](https://www.w3.org/WAI/WCAG22/Understanding/label-in-name.html) começa pelo texto do botão e inclui o nome da pessoa. A detecção usa os [eventos do reprodutor HTML](https://html.spec.whatwg.org/multipage/media.html#event-media-pause). Uma falha de rede que deixa o elemento em reprodução pode não emitir uma pausa. Com a escuta desativada, o relógio pode voltar a andar sem que você ouça som.

Abaixo de cada participante, o cliente usa os [contadores WebRTC](https://www.w3.org/TR/webrtc-stats/#dom-rtcinboundrtpstreamstats-concealedsamples) disponíveis no receptor. Os valores usam a diferença entre duas leituras, em geral com dois segundos de intervalo.

* **Amostras de voz substituídas** mostra a porcentagem do áudio recebido que o navegador precisou gerar localmente para preencher lacunas. Pode incluir silêncio. O cálculo divide a variação de `concealedSamples` pela de `totalSamplesReceived`, que já inclui as amostras substituídas.
* **Buffer de voz** mostra quantos milissegundos, em média, as amostras aguardaram na fila que compensa a variação da chegada dos pacotes. O cálculo divide a variação de [jitterBufferDelay](https://www.w3.org/TR/webrtc-stats/#dom-rtcinboundrtpstreamstats-jitterbufferdelay) pela de `jitterBufferEmittedCount` e converte segundos em milissegundos. O tempo total de uma fala até o outro aparelho inclui outras etapas.

O painel omite a medida se faltar um contador necessário ou se o denominador for zero. Uma nova origem, mais de um fluxo de áudio recebido no mesmo par ou um intervalo superior a oito segundos exigem outra leitura. Identificadores ficam na memória do cliente. Os números ajudam a investigar falhas. A confirmação da qualidade exige escuta.

## Volume e descartes na alpha.5

Na alpha.4, se uma pessoa sair e voltar, confira o controle de volume dela. Ele pode voltar a 100%. Na alpha.5, o volume individual continua valendo mesmo se o aplicativo precisar recriar a conexão. A reprodução começa no volume que você escolheu, inclusive se estiver em zero. Quando você sair da chamada, suas preferências de volume dessa chamada serão apagadas.

O painel também indica quantos pacotes de voz chegaram cedo ou tarde demais para a reprodução no intervalo medido. O cálculo usa a variação de [packetsDiscarded](https://www.w3.org/TR/webrtc-stats/#dom-rtcinboundrtpstreamstats-packetsdiscarded). Só aparece com dois valores válidos do mesmo fluxo. A perda na rede e as amostras substituídas têm contadores próprios. Não some as três medidas. Se a voz falhar durante o vídeo, experimente **Desligar câmera** e confirme com a outra pessoa se houve melhora.
