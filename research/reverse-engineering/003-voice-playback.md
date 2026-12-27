# Da recepção de pacotes à reprodução de voz

## Escopo e reprodução

Análise da aplicação própria, de seus artefatos e das métricas públicas dos navegadores. O objetivo foi explicar uma chamada que aparecia conectada e recebia amostras sem iniciar o reprodutor.

No [primeiro ensaio com relay](https://github.com/luckadev/blackwire/actions/runs/52070503987/job/161004003794), emulador e Chromium receberam milhares de pacotes. O [teste de regressão anterior à correção](https://github.com/luckadev/blackwire/actions/runs/52071824324/job/161008189442) reproduziu o problema em dois navegadores. Cada um recebeu 599.040 ou 600.960 amostras, mas o elemento de mídia continuou no instante zero. A recepção tanto de dados quanto de áudio com energia mensurável era insuficiente para provar que o usuário ouviria a conversa.

## Localização e correção

A aplicação negociava transceptores de voz e vídeo na entrada. Um único reprodutor recebia também a faixa de vídeo antes que houvesse imagem. O [ajuste em main](https://github.com/luckadev/blackwire/commit/579ad4a1d92588022443e1d73c4ee8019bbf0868) isolou cada faixa em seu elemento. O áudio concentra controle de volume, silenciamento e escolha da saída. O vídeo fica sem som. A retirada de um participante invalida solicitações de saída ainda em curso.

Na [repetição](https://github.com/luckadev/blackwire/actions/runs/52138732735/job/161222386922), a reprodução já passava de quatro segundos em ambas as pontas com as câmeras desligadas. O mesmo teste registrou mais de 24 segundos com câmera e mais de 33 segundos após desligá-la. Os reprodutores sinalizaram avanço, com readyState igual a 4. O teste em grupo verifica a reprodução em cada direção. As versões alpha.1 e alpha.2 permanecem inalteradas e podem apresentar o problema.

Consulte [HTMLMediaElement](https://html.spec.whatwg.org/multipage/media.html#htmlmediaelement), [MediaStream](https://www.w3.org/TR/mediacapture-streams/#mediastream) e o [procedimento no Android](../../docs/ANDROID-CALL.md).

## Vinculação ao pacote

O [job REA](https://github.com/luckadev/blackwire/actions/runs/52143237788/job/161236944785) inspecionou o único JavaScript empacotado em um ambiente isolado, conforme o [procedimento de inspeção](002-bundle.md). O resultado registra 275.236 bytes, 74.127 nós de sintaxe, nenhum arquivo ignorado e nenhuma falha de análise. O SHA-256 do arquivo é `131634861d9e5159dccaa93dff84862f184ce464c3aedcfdd9c759b8c443f40e`. A [verificação do download](https://github.com/luckadev/blackwire/actions/runs/52144353281/job/161240360770) comparou esse valor com o conteúdo de assets/app.js no APK público.

A inspeção estática identifica o arquivo e sua estrutura. As evidências de áudio provêm dos ensaios de execução. A análise não comprova ausência de vulnerabilidades.
