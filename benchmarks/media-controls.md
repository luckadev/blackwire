# Qualidade de vídeo e continuidade da voz

Testes de desenvolvimento da [alpha.5](alpha-5.md). Os [instaladores da alpha.4](https://github.com/luckadev/blackwire/releases/tag/v0.1.0-alpha.4) não têm as mudanças descritas aqui.

## Mesma chamada, nova qualidade

No [controle inicial](https://github.com/luckadev/blackwire/actions/runs/52150684843/job/161260655318), o navegador não encontrou a opção de qualidade antes da captura. A [nova execução](https://github.com/luckadev/blackwire/actions/runs/52151139629/job/161262096794) usou duas sessões autenticadas no serviço descartável do runner. O transporte WebRTC foi real, com entradas virtuais do Chromium.

* O painel coube sem rolagem horizontal nas larguras de 320, 390, 768 e 1280 pixels. Escolher o perfil antes de entrar não deixou o microfone aberto.
* A câmera começou em 480 × 270 a 12 fps. Com a prévia escondida, a outra ponta continuou a decodificar vídeo e a receber sinal de áudio. Na mudança para 320 × 180 a 10 fps, a faixa e a conexão foram mantidas. A imagem remota ficou dentro do novo limite e o mudo permaneceu ativo até a pessoa reativar o microfone.
* Uma recusa induzida impediu a troca de perfil. O perfil anterior continuou selecionado e um novo ajuste passou na mesma faixa. A captura de tela virtual entregou 480 × 360 a 5 fps, com limite pedido de 640 × 360. Parar a tela durante um ajuste com resposta atrasada encerrou a faixa e impediu a resposta de alterar a escolha.
* Depois de 18.781 ms de perda emulada de mídia, houve recepção nos dois sentidos em 1.254 ms após a liberação. A criação de novos pares já havia começado durante a interrupção. Essa medição não garante um prazo de recuperação.
* O espectador recebeu a live sem transmitir mídia. O teste não solicitou câmera ou microfone do espectador.

O [ensaio Android 15](https://github.com/luckadev/blackwire/actions/runs/52151139629/job/161262096797) usou a WebView do emulador, um cliente Chromium e um relay restrito ao laboratório. A câmera virtual mudou para 480 × 270 a 12 fps sem trocar a faixa ou o par. Ao retirar a prévia da tela do Android, o Chromium decodificou mais 28 quadros e o Android mais 55. Houve energia de áudio nos dois sentidos. A prévia voltou com a mesma faixa. O teste mede a continuidade por um período curto. Ver também as [divergências nos relógios](camera-timing.md).

No [Windows Server 2025](https://github.com/luckadev/blackwire/actions/runs/52151139629/job/161262096853), o WebView2 recebeu 111.840 amostras antes do vídeo e avançou 2.326 ms. O sinal RMS foi de 0,1505 para zero no mudo e voltou a 0,1501. A recepção continuou ao ligar e desligar o vídeo do emissor. O teste de recepção não abre o seletor de tela real.

## Volume e diagnóstico

A [falha com três pessoas](https://github.com/luckadev/blackwire/actions/runs/52150834263/job/161261204705) ocorreu quando o retorno de uma delas criou outro reprodutor de áudio. A [correção](https://github.com/luckadev/blackwire/actions/runs/52151366293/job/161262830291) restabeleceu 0% e 25% para ouvintes diferentes antes do primeiro pedido de reprodução. Ao sair e voltar, o primeiro ouvinte perdeu a preferência da chamada anterior. O segundo manteve a sua. O teste verificou seis direções de áudio. Ao remover uma pessoa, os outros dois mantiveram a conexão.

A leitura de descartes foi testada com [contadores conhecidos](https://github.com/luckadev/blackwire/actions/runs/52151397745/job/161262932264). Uma revisão independente identificou um risco de recontagem quando o instante da leitura retrocede. O [teste de regressão](https://github.com/luckadev/blackwire/actions/runs/52151899443/job/161264529629) mostrou 20 em vez de 10. A [correção](https://github.com/luckadev/blackwire/actions/runs/52151990639/job/161264824608) ignora a amostra antiga e mantém a referência. Os 33 testes unitários passaram. As leituras fora de ordem foram injetadas no teste, sem evidência de que tenham ocorrido no Android.

No [primeiro teste de perda prolongada com dois volumes](https://github.com/luckadev/blackwire/actions/runs/52151802205/job/161264220283), a medição exigiu energia positiva de uma saída em zero. A [repetição](https://github.com/luckadev/blackwire/actions/runs/52152265711/job/161265692944) mediu a chegada dos pacotes e o volume antes de reativar o som. Depois de 19.013 ms de perda emulada, o aplicativo tinha criado um novo par em cada lado. O primeiro receptor manteve o volume em zero e recebeu 68 pacotes com energia zero. O outro manteve 25% e recebeu 65 pacotes com energia positiva. Após restabelecer 100% nos dois, os níveis RMS ficaram em 0,501 e 0,490. Os dois lados receberam mais 40 quadros cada.

## Atualização da live

A [versão anterior](https://github.com/luckadev/blackwire/actions/runs/52152097551/job/161265168111) aguardava a lista de membros e a presença na mesma operação. O teste entregou a lista de membros e devolveu HTTP 503 apenas para a presença do espectador. Ao mesmo tempo, atrasou a lista do apresentador. A mudança de cargo não apareceu no espectador e o par permaneceu conectado durante os 18 segundos de espera.

A [correção](https://github.com/luckadev/blackwire/actions/runs/52152381042/job/161266065386) aplica os dados essenciais antes de solicitar presença. O espectador encerrou o par antes que o apresentador recebesse a nova lista. O estado do contato passou a **Status desconhecido** e voltou a **Online** depois da consulta bem-sucedida. A revisão do código cobriu a proteção contra respostas antigas. O teste automatizado de falha de presença injetou um erro HTTP. Atrasos ou falhas na entrega das informações essenciais ainda podem manter uma conexão direta por algum tempo. Sempre encerre a live antes de mudar o cargo.

## Sugestões em Sessions

O [controle inicial da interface](https://github.com/luckadev/blackwire/actions/runs/52152358764/job/161265993673) não oferecia a opção de apoiar um link de outra pessoa. A [ordenação](https://github.com/luckadev/blackwire/actions/runs/52152443821/job/161266270750) usa o número de autores distintos e, no empate, a primeira ocorrência. Os [testes integrados](https://github.com/luckadev/blackwire/actions/runs/52152611689/job/161266824830) usaram uma referência fictícia por serviço e dois usuários em uma sala privada. Cada pessoa apoiou a sugestão da outra. As duas filas mostraram duas referências, com dois autores cada e quatro mensagens no chat. Uma nova tentativa com o mesmo link e parâmetros diferentes não criou outra mensagem. O painel manteve o rascunho, o foco e a atualização após a reconexão. A largura de 320 pixels não causou rolagem horizontal no diálogo.

Cada sugestão é uma mensagem visível, sujeita às permissões e aos limites da sala. Cada cliente agrupa somente as mensagens carregadas e visíveis, que podem variar com o histórico e os bloqueios. O teste não abriu serviços de música, não baixou mídia nem mediu sincronização de reprodução. Não há voto global ou reversível.
