# Enviar a tela pelo Android

**EXPERIMENTAL** · No Android 11 ou posterior, a alpha.8 permite projetar a tela durante uma chamada. A [alpha.6](../benchmarks/alpha-6.md) permanece sem esse recurso. Nenhuma autorização dada no emulador se aplica a outros dispositivos.

## Pacote de teste

O ícone **BLACKWIRE A8** identifica o pacote `io.github.luckadev.blackwire.alpha8.test`. O arquivo de avaliação é [Blackwire-Android-universal-test.apk](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.8/Blackwire-Android-universal-test.apk). [Conferir a publicação](https://github.com/luckadev/blackwire/releases/tag/v0.1.0-alpha.8). Confira a versão, o resultado dos testes e o SHA-256 da publicação antes de instalar. Não apague instalações anteriores se precisar do acesso de convidado. Cada pacote de teste tem seu próprio perfil e uma chave descartável.

O aplicativo usa o serviço gratuito do piloto e tenta uma conexão WebRTC direta. Cada novo convidado consome uma das 24 vagas diárias compartilhadas. Não use dados pessoais ou conversas confidenciais.

## Uso com consentimento

1. Combine um teste com a outra pessoa. Prepare uma tela de cores ou formas sem dados privados. Considere que a projeção da tela inteira pode incluir mensagens, notificações e controles do Android. Evite áreas protegidas e não grave a chamada.
2. Entre por voz. Desligue a câmera antes de pedir a tela se quiser parar o envio da sua imagem durante a escolha. O microfone mantém o estado da chamada. O áudio do sistema não é enviado.
3. Toque em **Compartilhar tela**. Leia o aviso do BLACKWIRE. **Cancelar** deixa a tela desligada. **Abrir seletor** apresenta a escolha do Android. Confirme apenas a área prevista. O sistema pode não oferecer todas as opções em todas as versões.
4. Mantenha o BLACKWIRE visível. O seletor de outro aplicativo pode ocultá-lo e encerrar a chamada. A tela dividida ainda precisa de verificação no aparelho. A barra **Compartilhando a tela · Parar** aparece fora da página da chamada. A notificação pode estar oculta.
5. Para terminar, toque na barra de parada. Verifique os indicadores do Android e a saída do vídeo no outro cliente. A pessoa deve poder continuar ouvindo a voz, se o microfone estiver aberto. Cada novo compartilhamento exige autorização do sistema.

## Alcance dos testes

Antes da publicação, o [verificador](../apps/android/check-projection.py) confere as seis permissões, a identidade do pacote, os componentes da projeção e os arquivos do aplicativo. O [teste de instalação](../apps/android/smoke.sh) mantém a A7 no emulador e exige que o serviço esteja ocioso na abertura da A8. O pacote de distribuição permanente continua sem o serviço.

O [controle de parada no Android 16](https://github.com/luckadev/blackwire/actions/runs/52169420128/job/161320780819) encerrou o vídeo em tela cheia no Chromium. A voz continuou na mesma chamada. O [ensaio de captura](../benchmarks/android-projection.md) usa outra cópia de laboratório, com servidor e relay privados. Consulte também [o teste do receptor](../benchmarks/remote-video-stop.md). Ainda faltam a escuta entre pessoas, o teste da A8 com uma conexão externa e as medições de consumo e legibilidade no Galaxy S24 FE.

No [teste da candidata A7](https://github.com/luckadev/blackwire/actions/runs/52169309939/job/161320417080), os sete pacotes foram instalados no mesmo emulador. A A6 reabriu com a mesma identidade do sistema e a A7 recebeu outra. O Android abriu o novo cliente sem serviço de projeção em execução e sem acesso ao microfone ou à câmera. A [instalação no Windows](https://github.com/luckadev/blackwire/actions/runs/52169309939/job/161320416969) e o [ensaio do WebView2](https://github.com/luckadev/blackwire/actions/runs/52169309939/job/161320416695) também passaram. A compilação de publicação repete os testes e usa uma nova assinatura de avaliação.
