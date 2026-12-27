# O que acontece com o vídeo depois da parada

**TESTED** · Na versão de desenvolvimento, o receptor pausa o reprodutor, desconecta a imagem e pede ao navegador que saia da tela cheia ou da janela flutuante. O áudio continua separado. A [alpha.6](alpha-6.md) não contém a mudança.

## Reprodução do problema

O [teste inicial](https://github.com/luckadev/blackwire/actions/runs/52165847990/job/161309241024) usou duas conexões WebRTC reais em uma página do Chromium. A sinalização ficou na própria página. O navegador forneceu o microfone e a câmera virtuais. Uma porta de teste entregou imagens de desenho e a mensagem de parada que o Android enviaria. O receptor entrou em tela cheia por um clique. A verificação ocorreu 500 ms depois de o receptor indicar o fim do vídeo.

| Estado do receptor | Antes | [Após a correção](https://github.com/luckadev/blackwire/actions/runs/52165977594/job/161309657720) |
|---|---|---|
| Elemento oculto | Sim | Sim |
| Reprodutor ligado a uma fonte | Sim | Não |
| Reprodução pausada | Não | Sim |
| Estado do elemento de mídia | 4 | 0 |
| Vídeo em tela cheia | Sim | Não |
| Faixa do receptor | Ativa | Ativa |

O primeiro ensaio mostrou que ocultar o elemento mantinha a fonte e o estado de tela cheia. O vídeo estava sem área visível na página. O resultado não prova que a imagem estivesse visível ou que o emissor continuasse transmitindo.

## Tratamento

A [aplicação](../apps/web/media.js) separa a faixa que pertence ao receptor WebRTC do fluxo ligado ao elemento de vídeo. O receptor pode manter a mesma faixa enquanto o emissor troca de fonte com [replaceTrack](https://www.w3.org/TR/webrtc/#dom-rtcrtpsender-replacetrack). A parada desconecta `srcObject`. O aplicativo chama [exitFullscreen](https://fullscreen.spec.whatwg.org/#dom-document-exitfullscreen) ou [exitPictureInPicture](https://www.w3.org/TR/picture-in-picture/#dom-document-exitpictureinpicture) apenas quando a apresentação pertence àquele vídeo. O comportamento dessas APIs depende do navegador.

A aplicação também acompanha os [eventos da faixa recebida](https://www.w3.org/TR/mediacapture-streams/#mediastreamtrack). O [teste de retorno à câmera](../qa/projection/controls.mjs) confirmou que a faixa do receptor e o fluxo de áudio originais continuaram em uso. A troca de fonte não precisou de outra chamada.

## Perda do aviso de parada

Em outro [teste no Chromium](https://github.com/luckadev/blackwire/actions/runs/52166368466/job/161310908413), a sinalização omitiu o primeiro aviso de que a câmera havia sido desligada. O navegador não emitiu o evento de interrupção da faixa. Após 11.089 ms, o elemento continuava conectado à fonte e a janela flutuante permanecia aberta. A voz continuou.

A correção acompanha o avanço do contador de quadros recebidos nas leituras habituais de [estatísticas WebRTC](https://www.w3.org/TR/webrtc-stats/#dom-rtcinboundrtpstreamstats-framesreceived), aproximadamente a cada dois segundos. Quando esse dado não está disponível, usa os quadros decodificados ou os bytes recebidos. Se o contador ficar parado por pelo menos seis segundos, o cliente desconecta o vídeo e avisa que está aguardando imagem. Retoma a reprodução quando o tráfego de vídeo volta. Não registra identificadores, conteúdos ou endereços dos participantes.

O [primeiro teste da correção](https://github.com/luckadev/blackwire/actions/runs/52166579609/job/161311593513) registrou a janela fechada e o reprodutor livre em **6.526 ms**. O áudio permaneceu ativo e a câmera voltou na mesma conexão. Na [bateria integrada](https://github.com/luckadev/blackwire/actions/runs/52166745194/job/161312129766), o mesmo cenário levou **9.408 ms**. Na [repetição](https://github.com/luckadev/blackwire/actions/runs/52167868576/job/161315742757), foram **7.451 ms**. Os números descrevem observações em execuções diferentes. Não representam um limite máximo. Atraso do agendador, suspensão do aplicativo, indisponibilidade das estatísticas e características do navegador afetam a detecção. Uma fonte legítima sem novos quadros também pode ser temporariamente ocultada. Na tela Android, a ponte redesenha a imagem durante a inatividade para manter o receptor atualizado.

A reação local do reprodutor não revoga uma autorização do sistema e não impede que um destinatário grave o que recebeu. Se uma apresentação não terminar como esperado, encerre a chamada e verifique os indicadores do sistema. No cliente antigo, saia da tela cheia ou feche a janela flutuante.

## Revogação pelo Android

No [ensaio do Android 15](https://github.com/luckadev/blackwire/actions/runs/52166116091/job/161310096097), a projeção da tela do emulador chegou ao Chromium. O teste abriu o vídeo recebido em tela cheia. Encontrou a interface do sistema, mas nenhum dos controles de parada esperados na barra de status. Parou nessa verificação, sem tentar coordenadas arbitrárias. O número da API não identifica sozinho a atualização trimestral da imagem. O [indicador de projeção do Android](https://developer.android.com/media/grow/media-projection#status-bar-chip-and-auto-stop) está documentado a partir da versão 15 QPR1.


No [Android 16 emulado](https://github.com/luckadev/blackwire/actions/runs/52169420128/job/161320780819), a parada pelo próprio sistema encerrou a apresentação em tela cheia no Chromium e o serviço de projeção no emissor. O áudio continuou nos dois sentidos. Veja as [condições da captura](android-projection.md), incluindo a diferença entre o cliente de laboratório e o APK publicado.

## Imagem estática e segunda chamada

No [Android 15 com uma superfície sintética](https://github.com/luckadev/blackwire/actions/runs/52166745194/job/161312130086), o aplicativo recebeu a última mudança para azul e ficou 11 segundos sem atualizar o desenho de origem. Entre a leitura do vermelho e a do azul, o receptor registrou mais nove quadros e 955 bytes. O vídeo continuava disponível ao fim da espera. A interrupção pelo controle do aplicativo deixou o reprodutor sem imagem e manteve a voz. Esse cenário não lê a tela do Android.

A mesma execução **falhou** ao buscar a confirmação nativa da segunda chamada de vídeo. Seis leituras em cerca de 16,6 segundos não localizaram o botão. Câmera e microfone tinham permissão no sistema. Os registros não permitem concluir se o diálogo abriu. O teste agora mede o tempo de espera, exige o fim das duas faixas locais antes de entrar de novo e diferencia a captura da confirmação da sala. O limite de espera pelo diálogo é de 30 segundos. A aprovação da câmera e do microfone continua obrigatória.

A [segunda execução no emulador](https://github.com/luckadev/blackwire/actions/runs/52167868576/job/161315742440) passou nas duas chamadas. Câmera e microfone da primeira chamada já estavam encerrados antes da segunda. O teste detectou o novo pedido em 3.258 ms. Os clientes receberam áudio com energia e decodificaram 33 e 42 quadros em janelas de medição diferentes. Durante uma troca de lente pendente, o teste pressionou Início. O receptor removeu o par após 8.546 ms. O retorno mostrou uma solicitação negada, nenhuma aprovada, câmera e microfone encerrados e nenhum par. O resultado não comprova que ampliar o prazo resolveu a causa da falha anterior.

## Windows e WebView2

O [ensaio inicial em Windows Server 2025](https://github.com/luckadev/blackwire/actions/runs/52168163891/job/161316713140) usou o WebView2 no host WinForms de teste. Um segundo processo do Edge enviou áudio sintético e um desenho em movimento de 320 × 180 por WebRTC. O teste acionou o botão de tela inteira do vídeo recebido. O emissor substituiu a faixa por uma fonte nula e comunicou a parada. Na janela seguinte o receptor registrou **zero quadros novos** e 117.120 amostras adicionais de áudio. Ao final, a página indicava ausência de vídeo, mas o elemento ainda tinha a faixa e continuava em tela cheia. A medição verifica o estado do elemento no WebView2. Não houve captura do desktop nem verificação visual do monitor.

Na [execução com a correção](https://github.com/luckadev/blackwire/actions/runs/52168203285/job/161317354671), o WebView2 saiu da tela cheia, desconectou a imagem, pausou o elemento de vídeo e preservou a voz. O intervalo seguinte à parada registrou 111.840 amostras adicionais de áudio, 2.327 ms no relógio do reprodutor e zero quadros novos. A retomada usou a mesma faixa no receptor e acrescentou 23 quadros. Uma nova interrupção também deixou o reprodutor sem imagem. As duas recusas de captura do Windows e a saída passaram no mesmo ensaio. Consulte o [laboratório de voz](../docs/WINDOWS-AUDIO.md).

## Escopo da revisão

O [código integrado](https://github.com/luckadev/blackwire/commit/5f068dddec6541a370a0663003efb4a58ff26d18) reúne o controle do reprodutor, as verificações no Windows e Android e o APK experimental. Agentes trabalharam em paralelo na revisão do receptor, no empacotamento do APK e na pesquisa sobre os controles do Android. A coordenação reproduziu as falhas, integrou as mudanças e acompanhou os testes. O ciclo usou as skills BLACKWIRE, TDD, CI/CD, REA e humanizer. A [inspeção do pacote](../research/reverse-engineering/002-bundle.md) abrange apenas o JavaScript próprio. O laboratório usou instâncias descartáveis em runners públicos padrão e não criou convidados no serviço hospedado. [Custo adicional obrigatório de R$ 0](../docs/COSTS.md).

Na [verificação integrada](https://github.com/luckadev/blackwire/actions/runs/52168878257/job/161319016854), a perda do aviso resultou em 9.430 ms até a limpeza do vídeo. O teste de áudio com três participantes também passou. Os [36 testes de código](https://github.com/luckadev/blackwire/actions/runs/52168878257/job/161319017226), a análise de dependências e os [testes de instalação](https://github.com/luckadev/blackwire/actions/runs/52168878231) passaram nessa revisão, anterior à mudança do pacote para A7.

Na [verificação posterior à publicação](https://github.com/luckadev/blackwire/actions/runs/52173169184/job/161332817828), o receptor desconectou o vídeo e fechou a janela flutuante após 9.409 ms no ensaio de perda do aviso. A voz permaneceu ativa. Os testes de Sessions, live e continuidade da chamada de três participantes passaram na mesma execução.
