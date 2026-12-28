# Próximo ciclo

Candidata à alpha.9 em verificação. Confirmar notificações locais, painel de perfil, redimensionamento e builds nas duas plataformas. Manter a distribuição de avaliação separada da assinatura permanente. [Guia da interface](ROOMS.md).

Use a [alpha.8](https://github.com/luckadev/blackwire/releases/tag/v0.1.0-alpha.8) nas duas pontas. No Android, abra **BLACKWIRE A8**. Não desinstale versões anteriores se depender de uma conta de convidado. Os testes com entradas sintéticas passaram. Veja as medidas e os hashes no [relatório](../benchmarks/alpha-8.md).

O próximo ensaio é a [escuta em aparelhos físicos](QA.md). Confira o [estado do microfone](AUDIO.md) com consentimento de ambas as pessoas. Teste o começo e o fim da voz, segurar a tecla enquanto muda o foco, a troca de entrada, a recusa de permissão e a saída. Repita nos dois sentidos. Não grave a conversa.

A alpha.8 permite interromper vídeo durante a escolha de uma tela. Se o seletor for modal, cancele pelo sistema. Antes de mudar o cargo do apresentador, encerre a live. O prazo para interromper uma live depende de o aplicativo receber o evento e iniciar uma consulta. Confira os [limites](../SECURITY.md).

Em avaliações anteriores, os [EXEs públicos](https://github.com/luckadev/blackwire/actions/runs/52154410083/job/161272631075) preservaram a conta de convidado ao atualizar o Windows da alpha.4 para a alpha.5. O [APK público e um cliente Chromium](https://github.com/luckadev/blackwire/actions/runs/52154271309/job/161272185281) trocaram mensagens pelo serviço hospedado. As chamadas e a escuta entre os instaladores em aparelhos físicos continuam pendentes.

Os [dois instaladores públicos da alpha.7](https://github.com/luckadev/blackwire/actions/runs/52172138169) passaram na recusa de cadastro sem criar conta. A [repetição em Android 15](https://github.com/luckadev/blackwire/actions/runs/52172914388/job/161332005760) passou nas duas recusas de tela. No próximo ensaio em aparelho físico, conferir se a recusa deixa a voz ativa e a projeção encerrada. Um [pacote sem conteúdo de imagem](../benchmarks/android-projection.md#contadores-após-a-recusa) pode aparecer mesmo numa chamada de voz.

## Fluidez com os dois vídeos ativos

As [duas sequências de perfis](../benchmarks/android-remote-profile.md) mostraram variação até entre janelas com a mesma configuração. No código posterior à alpha.8, [Limitar a 12 fps](../benchmarks/receive-rate.md) permite reduzir a cadência por destinatário. Em Android ARM64 e Windows 11, comparar a mesma cena com e sem limite. Manter o mesmo perfil de captura e registrar taxa real, continuidade da voz, legibilidade e consumo de dados nos dois sentidos. Em grupo, verificar também a imagem que chega à terceira pessoa. Não gravar a conversa. A alpha.8 permanece disponível para o percurso de voz sem o novo botão.

Em uma live com uma pessoa assistindo, comparar o [resultado do emulador](../benchmarks/receive-rate.md#live-no-android-antes-de-autorizar-sensores) com o aplicativo em Android ARM64. Usar um perfil de teste sem permissões de captura. Conferir o áudio, a imagem, a ausência de pedidos de permissão e o fechamento da conexão quando o apresentador sai. Para a alpha.8, desconsiderar o controle de 12 fps.

## Pausa de vídeo em desenvolvimento

A [pausa por participante](../benchmarks/receiver-video.md) existe no código após a alpha.8. Com dois clientes atualizados, o [ensaio em Chromium](../benchmarks/receiver-video.md#retorno-à-chamada) preservou a pausa após perda temporária do transporte. No aparelho, pause uma imagem, troque de rede e confira se ela só volta após o comando de retomada. Meça a duração e o tráfego transitório da nova negociação. Com uma ponta na alpha.8, confira o aviso de imagem oculta e a continuidade da voz. Mantenha a avaliação pública separada do laboratório.

## Laboratório de tela no Android

A [avaliação A8](ANDROID-SCREEN.md) inclui o envio de tela. A alpha.6 continua sem esse recurso. Preservar os perfis anteriores. Repetir em dispositivos físicos a saída da tela cheia, o encerramento da janela flutuante e a volta da câmera no mesmo par. O [WebView2](WINDOWS-AUDIO.md) já passou na parada em tela cheia com áudio sintético. A [verificação automatizada](../benchmarks/remote-video-stop.md) não substitui o ensaio com as duas instalações. O [teste autorizado](https://github.com/luckadev/blackwire/actions/runs/52164561582/job/161305078655) confirmou o recebimento da tela no Chromium e a parada pelo botão nativo. A automação de confirmação foi desativada depois da execução. O [controle de parada do Android 16](https://github.com/luckadev/blackwire/actions/runs/52169420128/job/161320780819) encerrou a apresentação no emulador. Repetir em aparelho real com consentimento, verificar a interrupção durante o bloqueio e a visibilidade em tela dividida. Medir o impacto em ARM64. Preservar o isolamento do APK de laboratório e o teste de voz nos dois sentidos.

## Prioridade da fase 02

Validar o [percurso entre duas pessoas](QA.md) no Windows 11 e em Android ARM64. Confirmar amizade, troca de mensagens e convite para sala privada. Entrar por voz antes de convidar, ouvir nos dois sentidos, usar mudo, alternar entrada e saída quando disponíveis e testar o retorno ao sistema. Conferir o fim da captura quando o microfone é desconectado ou quando o usuário sai.

Os testes automatizados agora cobrem a [recusa de tela no Windows](WINDOWS-AUDIO.md), o [retorno à tela inicial do Android](ANDROID-CALL.md), a [interrupção de vídeo](../benchmarks/capture-stop.md) e a [perda de acesso](../benchmarks/live-access.md). Confira o alcance de cada relatório antes de repetir os testes. Os testes de versões anteriores identificam históricos de regressão. Confira quais ensaios foram repetidos na alpha.7.

No Android ARM64, repetir a [comparação da prévia](../benchmarks/camera-timing.md) com a mesma resolução de envio e sem vídeo remoto. Alternar a ordem entre as chamadas. Registrar rota de áudio, duração da saída, descartes, quadros e travamentos. Conferir a percepção dos dois participantes sem gravar conteúdo. Avaliar se vale oferecer a opção de abrir a chamada já com a prévia oculta. Preservar o aviso de câmera ligada.

Um [teste da candidata](https://github.com/luckadev/blackwire/actions/runs/52156919310/job/161280632643) excedeu o prazo na troca de câmera do emulador. A [segunda tentativa](https://github.com/luckadev/blackwire/actions/runs/52156919310/job/161284044320) teve o mesmo resultado. No [diagnóstico por etapas](https://github.com/luckadev/blackwire/actions/runs/52158871586/job/161286830438), o diálogo só foi detectado na segunda consulta. O teste passou depois de aguardar a confirmação. Repetir em Android ARM64 e medir a chegada do primeiro quadro da outra lente no cliente remoto sem registrar identificadores ou imagens.

Na fase 03, testar câmera e compartilhamento de uma janela no Windows, inclusive cancelamento e interrupção pelo sistema. Verificar o que o usuário vê quando a captura ou a conexão falha. Alternar Wi-Fi e rede móvel e medir o retorno de texto e mídia. A interrupção prolongada de pacotes e a substituição automática dos pares WebRTC já foram exercitadas em laboratório. Mudança física de rota, Bluetooth e NAT restritivo continuam pendentes.

Manter o [ensaio isolado Android e Chromium](ANDROID-CALL.md) na avaliação. Repetir o [ensaio WebView2](WINDOWS-AUDIO.md) e verificar a saída com encerramento inesperado da janela. Priorizar recuperação de conta, exclusão consentida e proteção das cotas antes de ampliar o piloto. Seguir os limites de [custo](COSTS.md) e [acesso](BLOCKERS.md). Manter a distribuição permanente separada até concluir os testes, o provisionamento seguro da chave e a revisão das licenças.
