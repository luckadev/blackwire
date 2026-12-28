# Histórico de engenharia

## [Avaliação alpha.9](../benchmarks/alpha-9.md)

O cliente ganhou [ícones, painéis ajustáveis, perfil e efeitos de interface](ROOMS.md). A lista distingue diretas, grupos, salas privadas, comunidades e música. O sino controla avisos de mensagens, convites, chamadas e lives. A conversa tem busca no histórico carregado e agrupamento por dia e autor. A revisão corrigiu uma troca de largura que podia esconder os controles depois de usar Ctrl+K.

### Vídeo e chamadas

O [novo controle no cartão da pessoa](../benchmarks/receive-rate.md) permite pedir vídeo a até 12 fps e retirar o limite sem reiniciar a chamada. A escolha também vale para quem assiste a uma live. A revisão separou a capacidade de pedir o ajuste da capacidade de aplicá-lo. Antes, o pedido podia ficar sem resposta quando só o remetente do vídeo tinha suporte ao ajuste. O teste cobre o retorno após perda de pacotes e a troca de câmera para tela. A [segunda sequência de perfis](../benchmarks/android-remote-profile.md) registrou também as dimensões da imagem durante cada janela.

O [ensaio de live no Android](../benchmarks/receive-rate.md#live-no-android-antes-de-autorizar-sensores) agora verifica a reprodução e o encerramento antes de conceder acesso à câmera ou ao microfone do espectador. Os testes de voz e vídeo continuam depois dessa etapa.

Agora é possível [pausar o vídeo de uma pessoa](../benchmarks/receiver-video.md) durante uma chamada ou live. O áudio continua. Quando o outro aplicativo é compatível, ele suspende a codificação para esse receptor. O aviso distingue a confirmação do remetente da simples ocultação da imagem. Uma confirmação perdida ao retomar já não impede uma nova pausa. Ao reconectar, o aplicativo já inclui a preferência na negociação inicial. Isso evitou o [envio breve de vídeo](../benchmarks/receiver-video.md#retorno-à-chamada) observado antes da confirmação. A mudança ainda não está nos instaladores públicos.

A [comparação de três perfis com vídeo ativo](../benchmarks/android-remote-profile.md) passou após corrigir a verificação de orientação no laboratório. O teste usa as escolhas existentes e não altera a configuração de quem instala o aplicativo.

## 0.1.0-alpha.8

O [fluxo de avaliação](https://github.com/luckadev/blackwire/actions/runs/52178500800) publicou o EXE e o APK. A verificação independente conferiu os sete arquivos e o JavaScript instalado. Os dois clientes abriram e permitiram cancelar a entrada de convidado em ambientes descartáveis. O [relatório](../benchmarks/alpha-8.md) separa as medições de voz e os testes dos instaladores. A prova em hardware físico segue pendente.

### Entrada e troca de microfone

A [primeira medição](../benchmarks/voice-entry.md) confirmou que repetir Enter ou Espaço podia abrir o microfone. O teste passou após identificar o controle que iniciou a fala, interromper o gesto quando perde o foco e pausar o envio durante a troca de entrada. O novo seletor vale entre salas na mesma sessão. Os atalhos F8 e F9 ficam desativados por padrão. A [inspeção do pacote](../research/reverse-engineering/002-bundle.md) registrou o hash para a conferência dos instaladores.

## Receptor Android na alpha.8

Na primeira execução, a imagem recebida pelo Android não estava pronta no fim da segunda medição. As [duas repetições](../benchmarks/android-receiver-a8.md) mantiveram a exigência de vídeo pronto e passaram. A diferença de fluidez entre as telas do emulador precisa de investigação em hardware físico. Não alteramos a resolução do laboratório de publicação.

## Diagnóstico depois de recusar a tela

O [teste do Android](../benchmarks/android-projection.md#contadores-após-a-recusa) agora verifica os bytes de conteúdo e os quadros separadamente dos cabeçalhos e do preenchimento RTP. A reprodução da falha encontrou um pacote sem dados de imagem. O ensaio também exige que o vídeo remoto esteja desligado, pausado e sem fonte. A mudança é exclusiva dos testes. As [duas recusas no emulador](https://github.com/luckadev/blackwire/actions/runs/52172914388/job/161332005760) e os [39 testes de código](https://github.com/luckadev/blackwire/actions/runs/52173169184/job/161332818265) passaram.

## Avaliação 0.1.0-alpha.7

A [alpha.7](../benchmarks/alpha-7.md) reúne a parada do vídeo recebido e a projeção experimental no Android. O sistema pode incluir notificações na tela inteira. A [parada pelo Android 16](https://github.com/luckadev/blackwire/actions/runs/52169420128/job/161320780819) encerrou o serviço e a tela cheia do outro cliente no laboratório. O [acionamento de teste foi retirado](https://github.com/luckadev/blackwire/commit/546f3a5eed2715a70bee6456d916ff2b2da43718). A instalação de teste usa o nome BLACKWIRE A7 e um perfil separado. O diretório no Windows permanece o mesmo.

## Parada de vídeo e APK de teste

O [receptor](../benchmarks/remote-video-stop.md) encerra a apresentação quando a outra pessoa desliga a imagem. Na ausência do aviso, verifica se ainda chegam quadros. O [APK A7](ANDROID-SCREEN.md) substitui a variante de desenvolvimento Tela 1. O pacote da A7 usa o serviço de projeção fora da configuração do laboratório, em perfil separado do APK da alpha.6. As duas compilações passaram pelo teste de instalação no mesmo emulador. O [WebView2 no Windows](WINDOWS-AUDIO.md) retomou o vídeo usando a mesma faixa do receptor. No [Android 15](ANDROID-CALL.md), o teste exige o encerramento das faixas anteriores antes da segunda chamada.

## Captura real em Android 15 emulado

O [ensaio autorizado](https://github.com/luckadev/blackwire/actions/runs/52164561582/job/161305078655) confirmou a tela inteira do emulador no seletor oficial. O Chromium recebeu a mudança de cor via WebRTC. A parada pelo controle nativo encerrou a projeção sem interromper a voz. Nenhum quadro foi gravado. O [acionamento automático foi retirado](https://github.com/luckadev/blackwire/commit/cb53a462914035bd3b13799d9c257bc38e013e43). O resultado é exclusivo do laboratório.

## Testes de tela no Android

A [integração de laboratório](../benchmarks/android-projection.md) acrescenta o seletor oficial, um serviço em primeiro plano e um controle nativo de parada. A revisão corrigiu o descarte da última imagem de uma tela estática e separou os prazos de comunicação da chegada de novos quadros. O Chromium decodificou as duas cores enviadas pelo Android. Em uma chamada separada, a recusa no aviso do aplicativo e no seletor do sistema preservou a voz e manteve o vídeo desligado. A distribuição comum permanece sem o recurso.

## Laboratório após a alpha.6

O [teste de troca de câmera no Android](https://github.com/luckadev/blackwire/actions/runs/52158871586/job/161286830438) agora exige observar o diálogo nativo antes de prosseguir. O primeiro pedido só ficou visível para o controlador na segunda consulta. As duas trocas passaram. A verificação de áudio e imagem foi mantida. O ajuste se limita ao teste e não altera os arquivos publicados.

## Avaliação 0.1.0-alpha.6

[Pacotes, integridade e resultados](../benchmarks/alpha-6.md) · [Execução de publicação](https://github.com/luckadev/blackwire/actions/runs/52157776940)

* [Interrupção de vídeo e autorizações que chegam após o cancelamento](../benchmarks/capture-stop.md). O cliente mantém a voz quando o envio de vídeo é interrompido durante a troca.
* [Falha e demora na leitura dos membros da live](../benchmarks/live-access.md). Os testes distinguem a indisponibilidade de presença de uma falha na atualização dos dados de acesso.
* [Entrada pendente e confirmação tardia](../benchmarks/live-access.md). O cliente encerra as faixas locais e tenta liberar o registro atrasado sem voltar à chamada.
* [Duas negativas de tela no WebView2](WINDOWS-AUDIO.md) e [saída durante a confirmação da câmera no Android](ANDROID-CALL.md). Os testes exercitam os componentes nativos nos runners.
* [Prévia em resolução fixa no Android](../benchmarks/camera-timing.md). Sem mudança automática do perfil de captura.

[Registro da versão](https://github.com/luckadev/blackwire/tree/440de43f050970e12e8f3bd1ddaa312f43e78e40) e [inspeção do arquivo empacotado](../research/reverse-engineering/002-bundle.md). Uma das [execuções anteriores à publicação](https://github.com/luckadev/blackwire/actions/runs/52156919310/job/161280632643) excedeu o prazo na troca de câmera. A [repetição](https://github.com/luckadev/blackwire/actions/runs/52156919310/job/161284044320) também excedeu o prazo. A execução usada para publicar passou nessa etapa. Os registros antigos não identificam a etapa exata da falha.

Após a publicação, o [EXE público](https://github.com/luckadev/blackwire/actions/runs/52158773439/job/161286531606) abriu o aviso de convidado sem concluir o cadastro. Uma [conta descartável em laboratório](https://github.com/luckadev/blackwire/actions/runs/52158300742/job/161285006490) manteve a identidade no primeiro aplicativo Android após instalar o segundo.

## Avaliação 0.1.0-alpha.5

* [Falha de presença](https://github.com/luckadev/blackwire/actions/runs/52152097551/job/161265168111) e [correção no espectador](https://github.com/luckadev/blackwire/actions/runs/52152381042/job/161266065386). O teste entrega os membros, recusa a consulta opcional e atrasa a atualização do apresentador.
* [Volume por ouvinte e substituição da conexão](../benchmarks/media-controls.md), diagnóstico de descartes de voz, cinco perfis de câmera e tela e opção para ocultar apenas a imagem local.
* [Ensaios com ordem inversa, descartes e prévia](../benchmarks/camera-timing.md). Emulador Android 15 com câmeras virtuais. A escuta e o comportamento em hardware permanecem pendentes.
* [Sugestões compartilhadas](https://github.com/luckadev/blackwire/actions/runs/52152611689/job/161266824830) ordenadas por número de autores distintos nas mensagens carregadas. Cada apoio publica uma referência no chat.
* [Pacotes de avaliação](../benchmarks/alpha-5.md), [inspeção do JavaScript](https://github.com/luckadev/blackwire/actions/runs/52153289938/job/161269088986) e [código](https://github.com/luckadev/blackwire/tree/d018804076d66c223086baf833d34c11ccf32c80). Veja as [mudanças para quem usa o aplicativo](../CHANGELOG.md).

O [primeiro ensaio de atualização do Windows](https://github.com/luckadev/blackwire/actions/runs/52154273520/job/161272192931) ainda esperava que a versão anterior não incluísse os indicadores de áudio. A alpha.4 já tinha esses recursos. A [repetição com verificações específicas da alpha.5](https://github.com/luckadev/blackwire/actions/runs/52154410083/job/161272631075) usou os mesmos EXEs e passou. O primeiro ensaio parou antes do cadastro.

## Avaliação 0.1.0-alpha.4

* [Execução de publicação](https://github.com/luckadev/blackwire/actions/runs/52148416721) e [registro de testes e hashes](../benchmarks/alpha-4.md). Os instaladores disponíveis em [Releases](https://github.com/luckadev/blackwire/releases/tag/v0.1.0-alpha.4) são para avaliação. O aplicativo Android aparece como **BLACKWIRE A4** e usa outro perfil. O EXE do Windows mantém o diretório anterior.

* [Falha na troca de cargo](https://github.com/luckadev/blackwire/actions/runs/52146019541/job/161245715719) e [correção testada](https://github.com/luckadev/blackwire/actions/runs/52147119459/job/161249265167). Quem assiste fecha a conexão ao receber a mudança de cargo, ignora a oferta revogada durante a entrada e pode assistir de novo após autorização. A chamada em grupo continuou com seis fluxos de áudio e a conversa direta permitiu a transmissão pelos contatos.
* [Pausa sem controle de retomada](https://github.com/luckadev/blackwire/actions/runs/52146207595/job/161246325521) e [recuperação com mudo](https://github.com/luckadev/blackwire/actions/runs/52146646179/job/161247733827). A regressão usa a pausa real do elemento em Chromium. O [controle por teclado](https://github.com/luckadev/blackwire/actions/runs/52147666859/job/161251014648) detectou ainda a ausência do nome acessível. A [suíte integrada](https://github.com/luckadev/blackwire/actions/runs/52147720178/job/161251190359) confirmou o nome do participante, o foco após a retomada pelo teclado e a recuperação independente do vídeo pausado. O teste de WebView2 [recusou o emissor sem permissão](https://github.com/luckadev/blackwire/actions/runs/52147095721/job/161249187873) e [passou com a autorização explícita](https://github.com/luckadev/blackwire/actions/runs/52147720178/job/161251190421).
* [Intervalo sem cancelamento de câmera](https://github.com/luckadev/blackwire/actions/runs/52145974607/job/161245576226) e [teste com a correção](https://github.com/luckadev/blackwire/actions/runs/52146646676/job/161247734769). Nenhum pedido de acesso à segunda câmera após cancelar enquanto o transmissor soltava a primeira. A voz seguiu ativa.
* [Diagnóstico de voz](AUDIO.md) em intervalos curtos. [Testes dos contadores](https://github.com/luckadev/blackwire/actions/runs/52147420259/job/161250216598) e [conferência nos dois navegadores](https://github.com/luckadev/blackwire/actions/runs/52147420259/job/161250216221). O laboratório agora mede [troca e continuidade](../benchmarks/camera-timing.md).

* [Controle só de voz e teste com uma câmera de cada vez](../benchmarks/camera-timing.md). No emulador o salto superior a três segundos reapareceu quando apenas a câmera do Android estava ativa. Não se repetiu nas duas janelas sem vídeo.

* [Pacotes públicos de Windows](https://github.com/luckadev/blackwire/actions/runs/52149642165/job/161257304130) e [Android](https://github.com/luckadev/blackwire/actions/runs/52149853055/job/161257989940) confirmaram atualização com perfil preservado no Windows e recuperação de duas mensagens no Android após reiniciar. O [relatório](../benchmarks/alpha-4.md) inclui as primeiras tentativas interrompidas e os ajustes dos testes.

## Avaliação 0.1.0-alpha.3

* O [teste de vídeo prolongado](https://github.com/luckadev/blackwire/actions/runs/52144932766/job/161242221854) contou callbacks de vídeo após a troca da câmera. A revisão distinguiu esses callbacks do total de quadros enviados ao compositor. O [relatório](../benchmarks/alpha-3.md) inclui o maior intervalo de observação, o salto do relógio de áudio no Android e os limites da medição. No [ensaio complementar Android 16](ANDROID-CALL.md), o sinal passou nos dois sentidos após a mudança de placa virtual.

* O [APK publicado](https://github.com/luckadev/blackwire/actions/runs/52144535296/job/161240937990) trocou mensagens com um segundo cliente no serviço hospedado e recuperou o histórico após o reinício. Os [dois EXEs](https://github.com/luckadev/blackwire/actions/runs/52144518934/job/161240885553) mantiveram o mesmo perfil durante a instalação da alpha.3 sobre a alpha.2.

* A [nova prévia](https://github.com/luckadev/blackwire/releases/tag/v0.1.0-alpha.3) corrige a reprodução de voz com a câmera desligada. Os [resultados](../benchmarks/alpha-3.md) incluem a conferência dos downloads e as limitações observadas. A avaliação manual e a assinatura Android permanente seguem pendentes.

* A [chamada entre Android 15 e Chromium](ANDROID-CALL.md) passou pelo teste de permissões, energia, mudo, reprodução, vídeo, troca de câmera e encerramento. O relay privado só existe durante o teste.

* O [teste de reprodução no Windows](WINDOWS-AUDIO.md) verifica a recepção independente da câmera, a chegada de vídeo, o mudo e a recuperação do áudio com o componente WebView2 em um ambiente temporário. O emissor é um processo Edge separado.

* A correção de [reprodução de voz](../research/reverse-engineering/003-voice-playback.md) passou pelo ensaio em navegadores. Há testes de [troca de câmera](CAMERA.md) e de chamada entre três participantes com saída de um deles. Os [testes dos pacotes e da mídia](https://github.com/luckadev/blackwire/actions/runs/52143237788) passaram na execução que publicou os instaladores.
* O APK de avaliação usa o identificador com final .alpha3.test e nome BLACKWIRE A3. O teste instala as duas prévias anteriores junto com ele para comprovar que o sistema preserva as três instalações.

## Depois da alpha.2

* No [ensaio privado entre Android e Chromium](https://github.com/luckadev/blackwire/actions/runs/52070503987/job/161004003794), os dois clientes receberam mais de 2.000 pacotes por receptor, mas o reprodutor não ficou pronto. No [teste em dois navegadores](https://github.com/luckadev/blackwire/actions/runs/52071824324/job/161008189442), a posição de reprodução ficou em zero mesmo com 599.040 e 600.960 amostras recebidas. A faixa de vídeo ainda não tinha imagem. Os registros anteriores de transporte são insuficientes para comprovar reprodução.

## Ciclo de avaliação 0.1.0-alpha.2

* Publicada a [pré-release de avaliação](https://github.com/luckadev/blackwire/releases/tag/v0.1.0-alpha.2) pelo [Actions](https://github.com/luckadev/blackwire/actions/runs/52065129340). Os sete jobs passaram no [código 050e6a4](https://github.com/luckadev/blackwire/tree/050e6a4d19933bcbe30f0c3f6fc1f2f30a70e449). Confira os [hashes e resultados](../benchmarks/alpha-2.md).
* Reproduzido o [convite que não estabelecia mídia](https://github.com/luckadev/blackwire/actions/runs/52064183549/job/160983883450). O cliente tratava uma atualização do convite ainda pendente como desconexão. A [correção](https://github.com/luckadev/blackwire/actions/runs/52064472912/job/160984809280) preservou o convite e revogou o acesso na expulsão. Para ver o comportamento corrigido, o anfitrião precisa usar o cliente novo.
* Implementado o [painel de áudio](AUDIO.md). A [primeira execução](https://github.com/luckadev/blackwire/actions/runs/52064247841) mostrou a necessidade de detectar a ausência de APIs no teste sem navegador. A revisão incluiu a troca de saída simultânea à reconexão e o risco de reativar mídia depois do cancelamento. Agora as operações de saída de cada participante são serializadas e a reprodução fica silenciada até confirmar a rota.
* No [ensaio prolongado](https://github.com/luckadev/blackwire/actions/runs/52064061899/job/160983505311), a negociação automática substituiu os dois pares de conexão interrompidos. O teste verificou áudio e vídeo nos dois sentidos depois da recuperação. Uma falha temporária de sinalização não marca mais o transporte conectado como inativo. A recusa de permissão interrompe a conexão afetada.
* A avaliação Android passou a usar um pacote e um nome próprios para a segunda instalação, sem substituir a primeira.

### Após a publicação da alpha.2

* [Verificados os sete downloads](https://github.com/luckadev/blackwire/actions/runs/52065899455/job/160989329064) sem autenticação. Os [APKs](https://github.com/luckadev/blackwire/actions/runs/52065981530/job/160989598823) mantiveram perfis diferentes e trocaram mensagens com entrega após reinício. A [atualização dos EXEs](https://github.com/luckadev/blackwire/actions/runs/52066286201/job/160990521993) preservou o mesmo perfil entre as versões.
* A [compilação da avaliação](https://github.com/luckadev/blackwire/actions/runs/52065129340/job/160986977042) mostrou o aviso MSB3277. O adaptador WPF do WebView2 trazia uma versão de WindowsBase diferente daquela referenciada pelo cliente WinForms. O [ajuste](https://github.com/luckadev/blackwire/commit/22a3a97521c927be8b11298e29785afc55c6908e) remove somente a referência WPF quando ela não é usada. A [verificação em Windows](https://github.com/luckadev/blackwire/actions/runs/52066004935/job/160989661510) confirmou Core e WinForms na saída, sem o adaptador WPF. Os [testes nativos](https://github.com/luckadev/blackwire/actions/runs/52066496414) e de [comunicação](https://github.com/luckadev/blackwire/actions/runs/52066496437) passaram na main. Os dois instaladores da tag continuam inalterados.
* Registrados [dois avisos do Supabase](ACCESS-REVIEW.md), as permissões efetivas por tabela e o [consumo observado do piloto](COSTS.md).

## Ciclo de avaliação 0.1.0-alpha.1

* Criados o repositório público MIT, identidade monocromática, skill de retomada, clientes Windows e Android e o projeto gratuito dedicado. Ver [histórico da versão](../CHANGELOG.md).
* Aplicadas as migrações de esquema e convidados. A presença passou para uma tabela protegida. A confirmação de email foi preservada. O [piloto](https://github.com/luckadev/blackwire/actions/runs/52060586902) demonstrou comunicação entre duas sessões no servidor ativo.
* Corrigidos os caminhos do emulador, a atualização do painel de membros, o retorno após falha de conexão, a revogação de cargos e o teste do rótulo de push-to-talk. Ver [comunicação](https://github.com/luckadev/blackwire/actions/runs/52061283067) e [clientes](https://github.com/luckadev/blackwire/actions/runs/52061282897).
* Separadas a avaliação manual e a distribuição de longo prazo. O ambiente de assinatura permanente exige revisão do proprietário em main. [Critérios](RELEASING.md).
* Inspecionado o JavaScript próprio com REA. [Evidências, resultados e limitações](DEVELOPMENT_STATE.md).
* Publicada a [pré-release de avaliação](https://github.com/luckadev/blackwire/releases/tag/v0.1.0-alpha.1) pelo [Actions](https://github.com/luckadev/blackwire/actions/runs/52061899815) com sete arquivos verificados. A [suíte paralela](https://github.com/luckadev/blackwire/actions/runs/52061808500) passou após nova tentativa por erro de infraestrutura durante a inicialização do banco descartável.

## Após a pré-release alpha.1

* Ampliado o teste de áudio para medir a energia das amostras recebidas, o silêncio durante o mute e a retomada. A [primeira medição](https://github.com/luckadev/blackwire/actions/runs/52062490342) falhou ao avaliar o resultado assíncrono. Após aguardar a conclusão de cada leitura de estatísticas, a [nova execução](https://github.com/luckadev/blackwire/actions/runs/52062727096) passou.
* Confirmados o [acesso público aos sete arquivos](https://github.com/luckadev/blackwire/actions/runs/52062660967) e a [conversa entre APK e Chromium](https://github.com/luckadev/blackwire/actions/runs/52062104149). Ambos usam identidades sintéticas no segundo ensaio. As rotinas de piloto consomem cota e não são executadas em pull requests.
* O [ensaio no Windows](https://github.com/luckadev/blackwire/actions/runs/52062691308) não conseguiu ler o identificador imediatamente após a indicação de rede. O teste agora espera o perfil e o estado de conexão separadamente. Na [segunda execução](https://github.com/luckadev/blackwire/actions/runs/52062950536), o EXE baixado da versão pública restaurou o perfil após a reinicialização e confirmou a saída e a desinstalação. Ver [relatório](DEVELOPMENT_STATE.md).
* A tag v0.1.0-alpha.1 permanece intacta. Os arquivos de teste e o registro de medições posteriores não alteraram os clientes publicados.
* Acrescentado à suíte o [ensaio de perda temporária de RTP](https://github.com/luckadev/blackwire/actions/runs/52063295673/job/160981063876). Os contadores de tráfego e a energia recebida voltaram a avançar nos dois sentidos. O código da aplicação permaneceu inalterado.
