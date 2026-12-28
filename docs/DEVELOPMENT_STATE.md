# Estado de BLACKWIRE Rooms

A [alpha.9](https://github.com/luckadev/blackwire/releases/tag/v0.1.0-alpha.9) é a avaliação atual. Veja o [código da versão](https://github.com/luckadev/blackwire/tree/94464b1b198936dfcac648708443f6912efe477e), [relatório e hashes](../benchmarks/alpha-9.md), [próximos ensaios](CURRENT_GOAL.md), [limitações](BLOCKERS.md) e [plano](ROADMAP.md). O desenvolvimento continua na fase 02. A cobertura dos clientes nativos, integrações e distribuição ainda é parcial.

## Avaliação 0.1.0-alpha.9

* **TESTED** · [Interface da série 02](../benchmarks/rooms-02.md) com organização de conversas, perfil, ajustes de largura e oito avisos. Os [controles de vídeo](../benchmarks/receive-rate.md) incluem pausa e limite solicitado de 12 fps por receptor.
* **EXPERIMENTAL** · WebRTC em grupos pequenos e transmissão da tela no Android. A conexão direta depende das redes envolvidas e o vídeo ainda pode congelar. Não houve teste de percepção em aparelhos físicos.
* **BLOCKED** · Assinatura Android de longo prazo e distribuição definitiva. [Sessões de música](ROOMS.md) compartilham links. Não há player sincronizado.

Agentes em paralelo prepararam os ícones originais, os sinais locais e os pacotes. A revisão integrou as skills de interfaces, acessibilidade, testes de navegador, CI/CD, humanizer e REA sobre o próprio pacote. A compilação e os testes de mídia rodaram na nuvem. As prévias do navegador usam exclusivamente identidades sintéticas.

## Histórico de desenvolvimento entre a alpha.8 e a alpha.9

Na revisão [ae91127](https://github.com/luckadev/blackwire/commit/ae911273ed2839979c2859c8618edc3d08506a96), a pessoa que recebe vídeo pode pedir o limite de 12 fps. A escolha é opcional e só vale naquela chamada. O ajuste não foi publicado na alpha.8.

* **TESTED** · [Comunicação](https://github.com/luckadev/blackwire/actions/runs/52188255289) com 44 testes unitários aprovados, auditoria do npm, chamada entre duas contas, live, reconexão, áudio em grupo, perda de acesso e interação entre pausa e limite. Os [testes de instalação e abertura](https://github.com/luckadev/blackwire/actions/runs/52188255321) passaram em Windows x64 e Android 15. O pacote corresponde à [análise REA](../research/reverse-engineering/002-bundle.md#limite-de-quadros-por-destinatário).
* **EXPERIMENTAL** · O [controle de cadência](../benchmarks/receive-rate.md) foi medido em Chromium, WebView2 e Android WebView. No emulador Android, os congelamentos diminuíram nas janelas limitadas e ainda ocorreram. A resolução recebida variou. A [comparação dos perfis na ordem inversa](../benchmarks/android-remote-profile.md#repetição-em-outra-ordem) também não identificou um perfil que evitasse as travadas em todas as janelas.
* **TESTED** · No [ensaio de live em Android 15](../benchmarks/receive-rate.md#live-no-android-antes-de-autorizar-sensores), um espectador recebeu o vídeo e o áudio do Chromium antes de autorizar câmera ou microfone. Não houve pedidos de captura nem mídia RTP publicada pelo espectador. O teste entrou na rotina Android e preservou os cenários de chamada bidirecional.
* **IN DEVELOPMENT** · Repetir com aparelhos físicos e redes independentes. [Roteiro e prioridades](CURRENT_GOAL.md). Não há evidência de que esse ajuste economize bateria. O [custo adicional obrigatório](COSTS.md) continua em R$ 0.

Agentes de software revisaram os parâmetros WebRTC, as medições por destinatário e a negociação entre clientes com capacidades diferentes. O trabalho usou a skill do projeto, testes antes da implementação, CI/CD, REA sobre o pacote próprio e humanizer na revisão dos textos.

### Pausa de vídeo por pessoa

O [controle de vídeo recebido](../benchmarks/receiver-video.md) existe somente na linha de desenvolvimento. A avaliação pública continua com os mesmos arquivos e identificadores.

* **TESTED** · A [revisão 976ea65](https://github.com/luckadev/blackwire/commit/976ea6581b87fd929bd9abafb68888394f15724e) passou na [comunicação](https://github.com/luckadev/blackwire/actions/runs/52182619422), na [instalação dos dois clientes](https://github.com/luckadev/blackwire/actions/runs/52182619537) e na [inspeção do pacote](../research/reverse-engineering/002-bundle.md). A verificação cobre a pausa e a retomada em uma chamada e em uma live com autenticação temporária. O laboratório de três participantes cobre o isolamento entre receptores.
* **EXPERIMENTAL** · O [WebView2](WINDOWS-AUDIO.md) e o [emulador Android 15](ANDROID-CALL.md) mantiveram a voz sintética e recuperaram o vídeo. Os congelamentos após troca de câmera persistem. A medição de CPU corresponde ao emulador.
* **TESTED** · Na [revisão e667668](https://github.com/luckadev/blackwire/commit/e667668acbffa817dc96eba40c07800a2e06f7b1), a pausa acompanha a negociação. O [retorno à chamada](../benchmarks/receiver-video.md#retorno-à-chamada) passou tanto ao sair e voltar como ao substituir a conexão por perda de pacotes. As [provas nativas](https://github.com/luckadev/blackwire/actions/runs/52183028719) repetiram a pausa em uma chamada ativa. A perda total de pacotes foi induzida somente nos navegadores. A [repetição na branch principal](https://github.com/luckadev/blackwire/actions/runs/52184069593) passou nos 42 testes unitários, na auditoria do npm e nos ensaios entre contas e em grupo. Os dois clientes [compilaram e abriram](https://github.com/luckadev/blackwire/actions/runs/52184069560) e os hashes do aplicativo coincidiram com a [inspeção REA](../research/reverse-engineering/002-bundle.md#preferência-de-vídeo-na-reconexão).
* **EXPERIMENTAL** · A [comparação de perfis](../benchmarks/android-remote-profile.md) com vídeo ativo encontrou 5 e 4 congelamentos com Equilibrado, 3 e 0 com Economia e 1 com Poucos dados. A primeira tentativa parou por causa da orientação da câmera. A repetição passou nas cinco janelas sem mudar o padrão do aplicativo.
* **BLOCKED** · A escuta entre duas pessoas, o teste com Android ARM64 e Windows 11 e a chave permanente do Android continuam pendentes. O [orçamento adicional obrigatório](COSTS.md) permanece em R$ 0.

Agentes de software revisaram em paralelo o estado da chamada, os parâmetros de envio, a medição no Android e o laboratório do Windows. A coordenação aplicou a skill do projeto, REA autorizado no pacote próprio, TDD, CI/CD e humanizer. Os testes de mídia não publicam imagens, áudio nem endereços de rede dos pares.

## Avaliação 0.1.0-alpha.8

* **TESTED** · [Microfone ao entrar e repetição de teclas](../benchmarks/voice-entry.md). Os testes direcionados passaram com duas conexões WebRTC no mesmo Chromium. A revisão incluiu controles acessíveis, eventos de teclado e ponteiro e o estado da faixa. O teste preservou somente medidas agregadas.
* **TESTED** · A [comunicação entre contas e em grupo](https://github.com/luckadev/blackwire/actions/runs/52175146783) e as [instalações nativas](https://github.com/luckadev/blackwire/actions/runs/52175355539) passaram. A [reprodução Windows](https://github.com/luckadev/blackwire/actions/runs/52175754596/job/161341252644) continuou após duas recusas de tela.
* **EXPERIMENTAL** · Na [comparação dos receptores Android](../benchmarks/android-receiver-a8.md), a primeira tentativa falhou na volta da câmera. Os dois ensaios com diagnóstico passaram com o mesmo cliente e os mesmos critérios. O painel original ainda teve congelamentos. Na execução de publicação, o vídeo terminou pronto nas duas medições. A fluidez continua em avaliação.
* **TESTED** · [Publicação](https://github.com/luckadev/blackwire/actions/runs/52178500800), verificação dos sete downloads, inicialização e cancelamento do cadastro nos dois clientes. Consulte o [relatório](../benchmarks/alpha-8.md) e o [aviso sobre o microfone](../SECURITY.md). A compilação de avaliação usa o pacote Android `.alpha8.test` e não oferece atualização no lugar da A7.
* **IN DEVELOPMENT** · Ensaiar a entrada silenciosa e a liberação da voz ao pressionar o botão em uma conversa consentida, nas duas direções, em Windows 11 e no Galaxy S24 FE. Manter a assinatura permanente separada.

## Avaliação 0.1.0-alpha.7

* **TESTED** · [Resultados, hashes e limites da publicação](../benchmarks/alpha-7.md). O EXE usa o diretório anterior e o APK tem uma chave de teste própria. O código de distribuição permanente continua separado.
* **TESTED** · Após a publicação, passaram os [39 testes de código](https://github.com/luckadev/blackwire/actions/runs/52173169184/job/161332818265), o [ensaio Android e Chromium](https://github.com/luckadev/blackwire/actions/runs/52172914388/job/161332005760) e a [bateria de comunicação](https://github.com/luckadev/blackwire/actions/runs/52173169184/job/161332817828). A identidade de produção e a validação física continuam pendentes.
* **TESTED** · A [análise da recusa](../benchmarks/android-projection.md#contadores-após-a-recusa) isolou um pacote de 279 bytes sem conteúdo de vídeo. O teste de regressão verifica quadros, bytes de conteúdo, faixas e serviço de projeção. A mudança afeta o laboratório e não altera os binários.
* **EXPERIMENTAL** · Envio de tela em primeiro plano no Android. A área projetada pode incluir notificações. Cada nova transmissão requer consentimento no aplicativo e no Android.
* **IN DEVELOPMENT** · Escuta humana, reconexão por troca de rede, interrupção pelo sistema em aparelhos reais e escolha de janela no Windows 11. O [roteiro manual](QA.md) continua pendente.
* **BLOCKED** · Provisionamento da identidade de assinatura Android permanente e assinatura reconhecida do EXE. A cota gratuita de email limita o acesso por cadastro. Não há relay de produção para redes restritivas.

## Encerramento do vídeo no receptor

**TESTED** · O [reprodutor remoto](../benchmarks/remote-video-stop.md) agora sai da tela cheia e desconecta o vídeo ao receber a parada. O teste reproduziu também a perda do aviso. O [WebView2](WINDOWS-AUDIO.md) passou na parada com aviso. No cenário de aviso perdido, o Chromium verificou a falta de quadros, fechou a janela flutuante e conseguiu exibir a câmera de novo na mesma chamada.

**EXPERIMENTAL** · A [avaliação BLACKWIRE A7](ANDROID-SCREEN.md) inclui o serviço de projeção sem os endereços, os certificados e os controles do laboratório. A chave de teste é descartável. A identidade de desenvolvimento Tela 1 não é necessária para instalar a A7.

## Tela no Android após a alpha.6

**EXPERIMENTAL** · O [relatório do laboratório](../benchmarks/android-projection.md) separa a entrega de vídeo, a recusa da permissão e a captura de uma superfície autorizada. A implementação usa uma porta restrita à página interna e um serviço nativo com ação de parada. O manifesto da alpha.6 não habilita o serviço. A [interrupção pelo Android 16](https://github.com/luckadev/blackwire/actions/runs/52169420128/job/161320780819) passou no emulador. A [confirmação automática foi retirada](https://github.com/luckadev/blackwire/commit/546f3a5eed2715a70bee6456d916ff2b2da43718). Falta medir o desempenho no aparelho. A alpha.7 permite experimentar o envio de tela.

**TESTED** · No [ensaio com o seletor oficial](https://github.com/luckadev/blackwire/actions/runs/52164561582/job/161305078655), o Chromium recebeu a mudança de cor projetada pela tela inteira do Android 15 emulado. O botão nativo encerrou a projeção. A mesma chamada continuou com voz nos dois sentidos. O [acionamento do teste foi retirado](https://github.com/luckadev/blackwire/commit/cb53a462914035bd3b13799d9c257bc38e013e43). O serviço público e os instaladores da alpha.6 não foram alterados.

**TESTED** · O Android 15 emulado e o Chromium [mantiveram a voz após as duas recusas](https://github.com/luckadev/blackwire/actions/runs/52162666001/job/161298999430). Em [ensaio separado](https://github.com/luckadev/blackwire/actions/runs/52162744295/job/161299253141), o Chromium decodificou vermelho e azul enviados pela superfície de teste Android. A imagem permaneceu ativa por 11 segundos sem novo desenho e a voz continuou após a parada do vídeo. As fontes e o receptor estavam no mesmo runner. O teste não autorizou nem capturou a tela do sistema.

## Avaliação 0.1.0-alpha.6

O [relatório de avaliação](../benchmarks/alpha-6.md) reúne a publicação, a verificação dos arquivos públicos e os limites. **Encerre a live antes de mudar cargos.** Durante a escolha de uma tela, a câmera pode continuar transmitindo. Se precisar parar a imagem antes de abrir o seletor, use **Desligar câmera**.

| Estado | Resultado |
|---|---|
| VALIDATED | [Nove etapas da publicação](https://github.com/luckadev/blackwire/actions/runs/52157776940), troca de mensagens entre contas, seis fluxos de voz, inspeção do pacote próprio, EXE e APK. Validação restrita às condições automatizadas do [relatório](../benchmarks/alpha-6.md). |
| VALIDATED | [Sete downloads conferidos](https://github.com/luckadev/blackwire/actions/runs/52158735602/job/161286412029), assinatura v3 de teste do APK, versão, manifesto e inventário de componentes. |
| TESTED | [EXE público sem acesso ao piloto](https://github.com/luckadev/blackwire/actions/runs/52158773439/job/161286531606) e [identidade de convidado em duas cópias de laboratório](https://github.com/luckadev/blackwire/actions/runs/52158300742/job/161285006490). Sem migração de conta e sem garantia para aparelhos físicos. |
| TESTED | [Interrupção de vídeo](../benchmarks/capture-stop.md) durante a autorização e durante a troca da fonte. A voz continuou e a autorização tardia foi descartada em Chromium. |
| TESTED | [Atualização de acesso à live](../benchmarks/live-access.md) com leitura de membros indisponível e resposta pendente. Falhas em consultas agrupadas podem interromper uma transmissão legítima. |
| TESTED | [Entrada sem confirmação](https://github.com/luckadev/blackwire/actions/runs/52156919310/job/161280632751). O cliente encerrou as duas faixas locais em cerca de 15 segundos e outro apresentador conseguiu entrar após a limpeza do registro tardio. |
| TESTED | [Windows Server 2025](WINDOWS-AUDIO.md) com duas recusas nativas de tela e voz sintética. [Android 15 emulado](ANDROID-CALL.md) com saída pelo botão Home durante um pedido de câmera. |
| EXPERIMENTAL | [Prévia em resolução fixa](../benchmarks/camera-timing.md). Sem inferência de bateria, qualidade de escuta ou comportamento do Galaxy S24 FE. |
| IN DEVELOPMENT | [Tempo de troca da câmera](ANDROID-CALL.md). A primeira troca excedeu o prazo em duas execuções separadas de laboratório. A execução da publicação passou. O [ensaio por etapas](https://github.com/luckadev/blackwire/actions/runs/52158871586/job/161286830438) detectou um diálogo ausente na primeira consulta e completou as duas trocas. O teste agora exige a confirmação nativa. |
| IN DEVELOPMENT | Escuta e dispositivos físicos, retorno após troca de rede e escolha de uma janela no Windows 11. |

Na [execução da alpha.6](https://github.com/luckadev/blackwire/actions/runs/52157776940/job/161283406789), as duas faixas locais pararam em cerca de 15 segundos quando o servidor demorou a confirmar a entrada. A remoção de um membro fechou as duas conexões com ele em 928 ms observados pelo teste. O tempo é de uma execução em laboratório. Não é garantia para redes externas.

A coordenação tratou a interrupção de captura e a confirmação de acesso. Três agentes trabalharam em paralelo na medição de áudio, no consentimento no Android e na negativa no Windows. A revisão independente também examinou a entrada na chamada. Foram usadas as orientações de retomada do projeto, TDD, CI/CD, REA e humanizer. Os ensaios ocorreram em runners públicos padrão com serviços descartáveis e sem criar convidados no piloto. Custo adicional obrigatório de R$ 0.

## Avaliação 0.1.0-alpha.5

| Estado | Evidência e alcance |
|---|---|
| VALIDATED | [Nove etapas de publicação](https://github.com/luckadev/blackwire/actions/runs/52153289938) e [verificação dos sete downloads](https://github.com/luckadev/blackwire/actions/runs/52154172897). O [verificador com hashes fixos](https://github.com/luckadev/blackwire/actions/runs/52154355789/job/161272457853) confere também o certificado de teste. Distribuição para avaliação. |
| TESTED | [Comunicação e permissões](https://github.com/luckadev/blackwire/actions/runs/52153289938/job/161269089500) com Auth, banco e Realtime no runner. Três navegadores, seis direções de voz, restauração de volume e remoção de participante. Na live, o espectador aplicou a nova lista de membros mesmo com falha de presença. A entrega da lista ainda é necessária. |
| TESTED | [Qualidade e prévia](../benchmarks/media-controls.md) em Chromium e emulador Android 15. [Reprodução de voz no Windows](WINDOWS-AUDIO.md). Tela virtual no Chromium. Os ensaios não comprovam escuta em dispositivos físicos nem a seleção de uma janela no Windows 11. |
| TESTED | [Sessions](../benchmarks/media-controls.md) com duas contas, apoio explícito em mensagens, remoção de duplicatas na fila, foco, recuperação do histórico e reconexão. Não houve reprodução musical. |
| EXPERIMENTAL | [Temporização no Android](../benchmarks/camera-timing.md). A prévia visível coincidiu com um pico de carga e um salto no relógio. A resolução também mudou. A opção de ocultar a prévia não interrompe o envio e não garante a qualidade da chamada. |
| IN DEVELOPMENT | Ensaios físicos, confiabilidade de mídia e recuperação de rede, revisão do acesso e da retenção. O [roteiro manual](QA.md) segue pendente. |
| BLOCKED | Identidade Android permanente, assinatura reconhecida do Windows, recuperação pública por email, relay de produção e reprodução integrada sem permissões e ambiente compatíveis. |

O [teste dos EXEs publicados](https://github.com/luckadev/blackwire/actions/runs/52154410083/job/161272631075) confirmou a atualização da alpha.4 com a mesma sessão. O [teste do APK publicado](https://github.com/luckadev/blackwire/actions/runs/52154271309/job/161272185281) confirmou amizade, mensagens com Chromium e restauração de histórico no Android emulado. Nenhum desses dois testes abriu os sensores.

No ciclo da alpha.5, agentes de software investigaram a continuidade e o custo da prévia, a diferença entre perda e descarte, a reentrada com volume individual, a atualização das permissões, a ordenação das sugestões e a identidade dos pacotes. A coordenação integrou as mudanças, repetiu os ensaios e verificou os arquivos públicos. A [inspeção com REA](https://github.com/luckadev/blackwire/actions/runs/52153289938/job/161269088986) ficou restrita ao JavaScript empacotado do próprio projeto. A equipe usou os procedimentos de retomada, TDD, CI/CD e humanizer. O piloto continua no plano gratuito. Nenhum serviço adicional foi contratado.

## Avaliação 0.1.0-alpha.4

| Estado | Evidência e alcance |
|---|---|
| VALIDATED | [Pacotes de avaliação](https://github.com/luckadev/blackwire/actions/runs/52148416721) e [validação dos downloads](../benchmarks/alpha-4.md). Instalação Windows sem assinatura Authenticode e APK de teste com chave descartável. A distribuição permanente continua bloqueada. |
| TESTED | [Permissões de live](https://github.com/luckadev/blackwire/actions/runs/52147119459/job/161249265167) durante a entrada, reprodução e nova promoção. O encerramento depende da atualização de membros. Ao usar versões até a alpha.3, encerre a transmissão antes de alterar o cargo. |
| TESTED | [Métricas de voz, retomada e cancelamento de câmera](https://github.com/luckadev/blackwire/actions/runs/52147420259) em clientes separados, dispositivos virtuais e transporte real. [WebView2](https://github.com/luckadev/blackwire/actions/runs/52147720178/job/161251190421) sinalizou reprodução sem pedir acesso aos sensores. |
| EXPERIMENTAL | [Medições Android 15](../benchmarks/camera-timing.md). A imagem da nova fonte apareceu no Chromium 3.302 e 2.956 ms depois do comando de confirmação. A variante com menos pixels e 12 fps não resolveu a divergência nos relógios. |
| TESTED | [Instalação no Windows](https://github.com/luckadev/blackwire/actions/runs/52147765054/job/161251334089) e [coexistência de quatro APKs](https://github.com/luckadev/blackwire/actions/runs/52147765054/job/161251333850) na branch de avaliação. A quarta avaliação usa identidade Android separada. O ensaio não publica. |

[APK e Chromium](https://github.com/luckadev/blackwire/actions/runs/52149853055/job/161257989940) fizeram amizade e trocaram mensagens nos dois sentidos no serviço hospedado. O teste reiniciou o APK e confirmou a sessão e o histórico, sem acesso a sensores. O [teste dos EXEs publicados](https://github.com/luckadev/blackwire/actions/runs/52149642165/job/161257304130) confirmou a atualização da alpha.3 para a alpha.4 com o mesmo acesso temporário e a saída persistente. A [comparação de vídeo em uma direção por vez](../benchmarks/camera-timing.md) reproduziu o salto de áudio no emulador quando apenas ele enviava vídeo. A investigação continua.

## Avaliação 0.1.0-alpha.3

| Estado | Evidência e alcance |
|---|---|
| VALIDATED | [Testes, builds e publicação](https://github.com/luckadev/blackwire/actions/runs/52143237788). A [conferência independente](https://github.com/luckadev/blackwire/actions/runs/52144353281/job/161240360770) baixa os sete arquivos públicos sem credenciais. EXE sem Authenticode e APK de teste com certificado descartável. |
| TESTED | [Correção da reprodução antes da câmera](../research/reverse-engineering/003-voice-playback.md). As avaliações anteriores podiam permanecer sem áudio apesar da chegada de pacotes. O teste foi feito com a alpha.3 nas duas pontas. |
| VALIDATED | [APK da alpha.3 e Chromium](https://github.com/luckadev/blackwire/actions/runs/52144535296/job/161240937990) no serviço hospedado. Duas contas de teste, amizade, mensagens nos dois sentidos, reinício do Android e restauração do histórico. Sem acesso a microfone ou câmera. |
| VALIDATED | [Atualização com os EXEs públicos](https://github.com/luckadev/blackwire/actions/runs/52144518934/job/161240885553) no Windows Server 2025. O perfil permaneceu conectado. Depois da saída explícita, a sessão não foi restaurada. |
| TESTED | [Cliente Android e Chromium](ANDROID-CALL.md) com consentimento, amizade, mensagens, sala privada, áudio nos dois sentidos, mudo, vídeo, troca de câmera e encerramento. Sinais sintéticos e relay de teste. |
| TESTED | [WebView2 no Windows](WINDOWS-AUDIO.md) reproduziu áudio antes do vídeo em uma cópia temporária do host. O teste do instalador usa o pacote de avaliação. São ensaios separados. |
| TESTED | [Três navegadores](https://github.com/luckadev/blackwire/actions/runs/52143237788/job/161236945127) com seis fluxos de recepção. Remover um participante encerrou suas conexões e preservou o par restante. |
| TESTED | [Vídeo após troca de câmera](https://github.com/luckadev/blackwire/actions/runs/52144932766/job/161242221854). Em cerca de 13 segundos, o teste observou 85 callbacks de vídeo no Chromium e 99 no Android. O maior intervalo de observação foi de 717 ms. Os callbacks podem agrupar vários quadros. Verificar fluidez e sincronização. |
| EXPERIMENTAL | Uma live para um espectador e uma fila compartilhada de referências em Sessions. Cada pessoa escolhe abrir o conteúdo no provedor. |
| IN DEVELOPMENT | Teste cruzado em aparelhos físicos, recuperação de conta, controles de retenção e revisão de privacidade. |
| BLOCKED | Chave Android de distribuição, redes que precisam de TURN e acesso amplo por email. |

As medições de transporte das duas primeiras avaliações permanecem como histórico. Só a partir da alpha.3 os testes exigem também reprodução no software antes da câmera.

## Histórico da alpha.2

| Estado | Evidência e limites |
|---|---|
| VALIDATED | [Sete jobs de publicação](https://github.com/luckadev/blackwire/actions/runs/52065129340) e [verificação independente dos sete downloads](https://github.com/luckadev/blackwire/actions/runs/52065899455/job/160989329064). Consulte [tamanhos, hashes e medições](../benchmarks/alpha-2.md). |
| TESTED | [Convite durante uma chamada](https://github.com/luckadev/blackwire/actions/runs/52065129340/job/160986977044). Com o anfitrião na alpha.2, o aceite conectou os dois navegadores. A expulsão encerrou o acesso. |
| TESTED | [Painel de áudio](AUDIO.md) com medição local, cancelamento e troca de dispositivos virtuais. Houve energia de áudio nos dois sentidos, silêncio no mudo e retomada. As saídas disponíveis variam conforme o cliente e a permissão. |
| TESTED | [Interrupção prolongada](https://github.com/luckadev/blackwire/actions/runs/52065129340/job/160986977044) com renegociação automática e recuperação de áudio e vídeo nos dois receptores. Perda de pacotes emulada. A captura de tela usou uma fonte sintética. |
| VALIDATED | [Instalação paralela dos APKs](https://github.com/luckadev/blackwire/actions/runs/52065981530/job/160989598823) no mesmo emulador Android 15. Convidados distintos, mensagens entregues após reinício, sem permissões de mídia. |
| VALIDATED | [Atualização manual no Windows Server 2025](https://github.com/luckadev/blackwire/actions/runs/52066286201/job/160990521993) com os EXEs públicos, continuidade do perfil, encerramento da sessão e remoção. |
| EXPERIMENTAL | Live de um apresentador para um espectador com mídia sintética e fila de links de Sessions. Cada usuário abre o conteúdo no provedor. Reprodução sincronizada pendente. |
| BLOCKED | Assinatura Android permanente, acesso amplo por email e chamadas em redes que exigem TURN. Ver [limites](BLOCKERS.md). |
| IN DEVELOPMENT | Validação cruzada entre aparelhos, privacidade e continuidade da chamada em redes diferentes. O [roteiro manual](QA.md) permanece pendente. |

O [ajuste de compilação posterior à publicação](https://github.com/luckadev/blackwire/commit/22a3a97521c927be8b11298e29785afc55c6908e) removeu um conflito de referências do cliente Windows. [Native clients](https://github.com/luckadev/blackwire/actions/runs/52066496414) e [Communication](https://github.com/luckadev/blackwire/actions/runs/52066496437) passaram. Esse ajuste está em main e não altera a tag. A [revisão de acesso](ACCESS-REVIEW.md) registra dois avisos de segurança do provedor.

## Histórico da alpha.1

[Prévia original](https://github.com/luckadev/blackwire/releases/tag/v0.1.0-alpha.1) · [Relatório anterior](../benchmarks/alpha-1.md)

| Estado | Parte | Alcance verificado |
|---|---|---|
| VALIDATED | Dois convidados no servidor hospedado | [Piloto](https://github.com/luckadev/blackwire/actions/runs/52060586902/job/160972444314) em dois processos Chromium. Amizade, mensagens nos dois sentidos, áudio e vídeo com entradas sintéticas, remoção da amizade, revogação e saída. |
| TESTED | Contas, conversa e salas | [Servidor descartável e dois navegadores](https://github.com/luckadev/blackwire/actions/runs/52061283067/job/160974649929). Cadastro e login com senha, amizade, mensagens, histórico após interrupção, salas, grupo, comunidade, convites, cargos e bloqueio. |
| TESTED | Mídia entre navegadores | Transporte WebRTC real. Áudio recebido nos dois lados, transição de voz para câmera, vídeo decodificado nos dois lados, troca para tela sintética. A origem da mídia é virtual. Escuta humana pendente. |
| EXPERIMENTAL | Live e Sessions | Um apresentador e um espectador em CI com envio de mídia em uma direção. Fila compartilhada de links YouTube e Spotify. Não há reprodução sincronizada. |
| TESTED | Windows | [Instalar, abrir e remover](https://github.com/luckadev/blackwire/actions/runs/52061282897/job/160974648462) em windows-2025 x64, WebView2. Sem Authenticode. |
| TESTED | Android | [Verificação de assinatura de teste e abertura](https://github.com/luckadev/blackwire/actions/runs/52061282897/job/160974648728) em emulador Android 15 x86_64. APK DEX universal. ARM64 físico pendente. |
| IMPLEMENTED | Identidade e interface | [Marca](../branding/GUIDE.md), navegação responsiva, estados de captura e falha. Nome provisório, sem liberação comercial de marca. |
| VALIDATED | [Avaliação v0.1.0-alpha.1](https://github.com/luckadev/blackwire/releases/tag/v0.1.0-alpha.1) | Os sete jobs da [execução de publicação](https://github.com/luckadev/blackwire/actions/runs/52061899815) passaram no [commit 1d247e0](https://github.com/luckadev/blackwire/tree/1d247e090bef7096b9d13b78590879e0d1621c8d). Sete arquivos publicados, incluindo o EXE sem assinatura, o APK de teste, hashes, SBOM e avisos. Tag, tamanhos e hashes confirmados pela API do GitHub. |
| BLOCKED | Distribuição Android atualizável | Sem chave permanente. O ambiente android-release aguarda provisionamento pelo proprietário. |
| PLANNED | Evolução | Tela no Android, rotas físicas de áudio, relay, gestão de contas, expansão da moderação e integrações autorizadas. |

A inspeção REA da [versão publicada](https://github.com/luckadev/blackwire/actions/runs/52061899815/job/160976708252) analisou o arquivo JavaScript de 262.286 bytes e 70.221 nós de sintaxe sem erro de análise. Isso não certifica a ausência de falhas de segurança. O [teste adicional de Windows](https://github.com/luckadev/blackwire/actions/runs/52062110504/job/160977300028) abriu o consentimento de convidado no cliente instalado, fechou sem criar conta e confirmou a desinstalação.

### Verificações posteriores à publicação

* **TESTED** · [Android e Chromium independentes](https://github.com/luckadev/blackwire/actions/runs/52062104149/job/160977280307) no servidor hospedado. A automação Android abriu e cancelou o aviso inicial, criou um convidado de teste, confirmou a amizade e trocou mensagens com o outro processo. O aplicativo recuperou a sessão e as duas mensagens após reiniciar. Ambos saíram. APK recompilado com o mesmo código do produto, emulador API 35, sem câmera nem microfone.
* **TESTED** · [Áudio e retorno da rede](https://github.com/luckadev/blackwire/actions/runs/52062727096/job/160979271315). Em dois navegadores, a energia recebida caiu a zero quando o emissor silenciou o microfone e voltou após a reativação. A conexão da aplicação voltou ao estado online e o áudio estava ativo. Não houve mudança física de rede.
* **VALIDATED** · [Integridade pública](https://github.com/luckadev/blackwire/actions/runs/52062660967/job/160979052559). O runner sem credenciais baixou os sete arquivos e verificou hashes, SBOM, assinatura APK v3, versão, avisos e correspondência com o JavaScript analisado.
* **TESTED** · [EXE baixado de Releases](https://github.com/luckadev/blackwire/actions/runs/52062950536/job/160980007868). Testado no runner Windows Server 2025. Hash confirmado antes da instalação, consentimento cancelado e aceito, conta de teste criada, indicador Online, mesmo identificador após fechar e reabrir, saída e desinstalação. Não houve chamada com o Android neste teste.
* **TESTED** · [Perda temporária do transporte de voz](https://github.com/luckadev/blackwire/actions/runs/52063295673/job/160981063876). Sem avanço de pacotes e bytes por 2,5 segundos com perda emulada de 100%. Após a restauração do tráfego, os dois lados voltaram a receber pacotes e sinal de áudio. Consulte as [medições](../benchmarks/alpha-1.md) para os limites do ensaio.

### Medições da alpha.1 e validade

Na [execução de publicação](https://github.com/luckadev/blackwire/actions/runs/52061899815/job/160976708666), a entrega de oito mensagens variou de 72 a 849 ms. Os receptores registraram 25.440 e 29.760 amostras em 2.143 ms incluindo inicialização e coleta. O servidor recusou sinalização após revogação de permissão.

Na execução 52061283067, oito envios pela interface levaram de 142 a 852 ms até aparecerem na outra ponta, no mesmo runner. O teste de voz registrou 25.440 e 28.800 amostras recebidas, em 2.185 ms incluindo inicialização e coleta. Na troca para tela, o teste observou 30 quadros decodificados após a mudança de fonte. No piloto hospedado anterior, dois envios levaram 1.545 e 817 ms. São amostras pequenas em ambientes diferentes. Não estimam de forma confiável a latência de chamadas na internet, qualidade percebida, capacidade, consumo de bateria ou disponibilidade.

## Operação

GitHub público, runners padrão e Supabase Free dedicado em São Paulo. Custo adicional obrigatório de R$ 0 dentro das franquias. Em 27/12/2026 às 18h47 UTC, o piloto registrava 18 convidados novos no dia, de um limite interno de 24. Foram usados 75% do limite diário. Havia 15 antes dos testes dos pacotes públicos da alpha.5. A atualização do Windows usou uma conta de teste, e o ensaio do APK com Chromium usou duas. Os três acessos de teste foram encerrados. A saída não exclui os dados nem libera uma vaga na cota diária. O banco ocupava 13.235.891 bytes segundo pg_database_size. As dez tabelas do esquema público estavam com RLS habilitado. Esta consulta agregada não mede o consumo mensal de tráfego, armazenamento, Realtime ou minutos do Actions. As verificações de 19h05 e 19h19 UTC trouxeram as mesmas contagens. Ver [custos](COSTS.md). Nenhuma contratação automática.

Após a alpha.3, três agentes trabalharam em paralelo na perda de cargo, no cancelamento da câmera e nos ensaios de continuidade. A revisão cruzada apontou a falta de identificação no botão de retomada e o caso de pausa simultânea. A coordenação implementou os diagnósticos e a retomada, integrou as correções e verificou os testes de regressão.

A coordenação integrou frentes paralelas de testes nativos, pesquisa de mídia, revisão de privacidade e inspeção REA. No ciclo da alpha.3, agentes de revisão e engenharia de mídia reproduziram o travamento, testaram o WebView2 e compararam as configurações do microfone virtual. A coordenação integrou a correção, o laboratório Android e os testes de publicação. As revisões foram feitas por agentes de software. Recursos usados incluem REA, Supabase, TDD, CI/CD, diagnóstico, revisão de código, design de interfaces, humanizer e a [skill de retomada](../.agents/skills/blackwire/SKILL.md). Consulte a [comparação técnica](../research/alternatives.md), [análise inicial](../research/reverse-engineering/001-rea.md) e [inspeção estática do pacote próprio](../research/reverse-engineering/002-bundle.md). Nenhuma inspeção de serviço privado de terceiros.

O [roteiro manual](QA.md) continua pendente. Atualize este relatório com evidências agregadas. Não registre credenciais, conteúdo de conversas, dados de cadastro nem gravações.
