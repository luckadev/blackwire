# Reprodução de voz no WebView2

O [ensaio de parada de vídeo](../benchmarks/remote-video-stop.md) reproduziu a permanência em tela cheia no WebView2. O [novo teste](https://github.com/luckadev/blackwire/actions/runs/52168203285/job/161317354671) confirmou o encerramento da apresentação com continuidade do áudio, a volta do vídeo na mesma faixa e a segunda parada. O Edge enviou um desenho de teste. A escolha de uma janela real no Windows 11 continua pendente.

O [teste no Windows](../.github/workflows/windows-voice-render.yml) roda no Windows Server 2025. Uma cópia temporária do host WinForms carrega o módulo de mídia de BLACKWIRE numa página de teste. O WebView2 entra no modo de espectador. Outro processo Edge envia um sinal sintético por WebRTC. O emissor negocia vídeo desde o início, mas só envia quadros depois da verificação de voz. Essa sequência reproduz o cenário em que o áudio podia ficar parado.

O primeiro [ensaio de automação](https://github.com/luckadev/blackwire/actions/runs/52140340203/job/161227581554) não conseguiu se conectar ao WebView2. O teste passou a usar um canal nomeado acessível somente ao usuário do runner. Não há servidor de depuração, serviço hospedado ou conta. O controlador encaminha a sinalização em memória. A medição usa o [indicador nativo de reprodução](https://learn.microsoft.com/en-us/dotnet/api/microsoft.web.webview2.core.corewebview2.isdocumentplayingaudio), a posição do reprodutor e as estatísticas WebRTC. O receptor não pode pedir acesso a sensores nem à tela.

Na [primeira execução bem-sucedida](https://github.com/luckadev/blackwire/actions/runs/52140711111/job/161228759105), o relógio avançou 2.273 ms antes do primeiro quadro e o receptor contou 109.440 amostras. O RMS caiu de 0,15027 para zero quando o emissor silenciou e voltou a 0,15213. Durante o vídeo, 22 quadros foram decodificados e o áudio continuou após a retirada da faixa de imagem. O teste verificou o controle de saída e o fechamento dos pares.

O ensaio cobre o componente de reprodução. A integração com o backend, o instalador do Windows e a captura Android têm testes separados. O [roteiro com equipamentos reais](QA.md) inclui microfone físico e confirmação da escuta por duas pessoas.


Na [avaliação alpha.4](https://github.com/luckadev/blackwire/actions/runs/52148416721/job/161253496868), o teste aceitou somente o emissor previsto no laboratório. O receptor processou 110.400 amostras antes do vídeo, com avanço de 2.305 ms na reprodução, sinal RMS 0,15024, silêncio no mudo e retorno a 0,15217. A recepção continuou depois de retirar o vídeo. Esse ensaio de áudio usa o módulo de mídia numa cópia temporária do host. O [teste dos EXEs públicos](https://github.com/luckadev/blackwire/actions/runs/52149642165/job/161257304130) cobre instalação, perfil e saída da conta sem abrir sensores.

No [ensaio da alpha.5](https://github.com/luckadev/blackwire/actions/runs/52153289938/job/161269089479), antes da chegada de vídeo, o WebView2 processou 112.800 amostras e o relógio avançou 2.348 ms. O sinal RMS caiu de 0,15028 para zero com o microfone sintético no mudo e retornou a 0,15214. O receptor decodificou 24 quadros e manteve a reprodução de voz após a retirada da faixa de vídeo. As permissões de sensores não foram solicitadas. Veja a [matriz manual](QA.md) para a confirmação com fone e alto-falante.

## Recusa de tela com voz ativa

O [ensaio adicional](https://github.com/luckadev/blackwire/actions/runs/52155938071/job/161277508675) usa uma segunda chamada após o teste de recepção. O host de teste impede o seletor de abrir. O código de observação confirma essa política no host descartável e cancela a captura de forma síncrona. Os cliques automatizados em **Compartilhar tela** acionaram dois eventos [ScreenCaptureStarting](https://learn.microsoft.com/en-us/microsoft-edge/webview2/reference/win32/icorewebview2screencapturestartingeventargs). A página de teste recebeu duas negativas, mostrou os avisos e reabilitou o botão. Nenhum sensor foi solicitado ao sistema. O Edge recebeu zero bytes de vídeo.

O microfone da página de teste foi substituído por um sinal sintético. O Edge recebeu 51.360, 51.360 e 51.840 amostras de áudio antes, entre e depois das negativas. O relógio avançou 1.068, 1.069 e 1.070 ms. O teste exige um elemento de áudio em reprodução no Edge. Em ensaios anteriores, os contadores de transporte avançavam sem demonstrar decodificação. A saída encerrou a faixa.

A cobertura é específica da negativa no Windows Server 2025. Falta um operador escolher e interromper uma janela no Windows 11 e verificar a reprodução nos alto-falantes. Consulte o [roteiro](QA.md).

O [teste offline do instalador público da alpha.6](https://github.com/luckadev/blackwire/actions/runs/52158773439/job/161286531606) comparou os arquivos instalados e testou o aviso de convidado na cópia instalada. Não iniciou uma chamada. A recepção e as recusas de tela acima continuam sendo testes de laboratório.

## Pausa na recepção de vídeo

No [ensaio com WebView2](https://github.com/luckadev/blackwire/actions/runs/52181915352/job/161361161933), um processo Edge enviou um desenho em movimento e um sinal de áudio ao aplicativo de laboratório. O clique de pausa passou pelo controle do Windows. A função de produção suspendeu a codificação no Edge. O contador de vídeo permaneceu em 5.038 bytes enquanto o receptor recebeu 120.960 amostras de áudio. Na retomada, o total subiu a 8.245 bytes, com mais 26 quadros decodificados na mesma faixa. A negociação foi local. Nenhum seletor de tela ou sensor foi acionado nessa etapa. Consulte a [medição e os limites](../benchmarks/receiver-video.md).

Na [repetição com a preferência na negociação](https://github.com/luckadev/blackwire/actions/runs/52183028719/job/161364731832), o receptor manteve 4.761 bytes de vídeo durante a pausa, recebeu 120.960 amostras de áudio e decodificou mais 27 quadros na retomada. O [instalador de desenvolvimento](https://github.com/luckadev/blackwire/actions/runs/52184069560/job/161368101206) passou na abertura e desinstalação. O ensaio de mídia usa uma cópia instrumentada do host.

## Limite de quadros do vídeo recebido

No [teste de negociação](https://github.com/luckadev/blackwire/actions/runs/52187692805/job/161379827173), a animação geométrica produzida no Edge foi enviada como tela sintética. A taxa média decodificada no WebView2 passou de 23,89 para 12,08 fps. Depois de pausar e retomar, a taxa foi de 12,30 fps. Ao retirar o limite, chegou a 24,16 fps. O teste exigiu a mesma faixa e a mesma conexão, além do avanço das amostras de áudio. Não houve acesso à tela do computador. Os [resultados completos](../benchmarks/receive-rate.md) distinguem o emissor de laboratório do cliente distribuído.
