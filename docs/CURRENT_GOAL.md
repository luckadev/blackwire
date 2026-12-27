# Próximo ciclo

Use a [avaliação alpha.7](https://github.com/luckadev/blackwire/releases/tag/v0.1.0-alpha.7) nas duas pontas. No Android, abra **BLACKWIRE A7**. Preserve a instalação antiga se depender de uma conta de convidado dessa instalação. Registre a versão e o SHA conforme o [relatório](../benchmarks/alpha-7.md).

A alpha.7 permite interromper vídeo durante a escolha de uma tela. Se o seletor for modal, cancele pelo sistema. Antes de mudar o cargo do apresentador, encerre a live. O prazo para interromper uma live depende de o aplicativo receber o evento e iniciar uma consulta. Confira os [limites](../SECURITY.md).

Em avaliações anteriores, os [EXEs públicos](https://github.com/luckadev/blackwire/actions/runs/52154410083/job/161272631075) preservaram a conta de convidado ao atualizar o Windows da alpha.4 para a alpha.5. O [APK público e um cliente Chromium](https://github.com/luckadev/blackwire/actions/runs/52154271309/job/161272185281) trocaram mensagens pelo serviço hospedado. As chamadas e a escuta entre os instaladores em aparelhos físicos continuam pendentes.

Os [dois instaladores públicos da alpha.7](https://github.com/luckadev/blackwire/actions/runs/52172138169) passaram na recusa de cadastro sem criar conta. No próximo ensaio em aparelho físico, conferir se a recusa deixa a voz ativa e a projeção encerrada. Um [pacote sem conteúdo de imagem](../benchmarks/android-projection.md#contadores-após-a-recusa) pode aparecer mesmo numa chamada de voz.

## Laboratório de tela no Android

A [avaliação A7](ANDROID-SCREEN.md) inclui o envio de tela. A alpha.6 continua sem esse recurso. Preservar os perfis anteriores. Repetir em dispositivos físicos a saída da tela cheia, o encerramento da janela flutuante e a volta da câmera no mesmo par. O [WebView2](WINDOWS-AUDIO.md) já passou na parada em tela cheia com áudio sintético. A [verificação automatizada](../benchmarks/remote-video-stop.md) não substitui o ensaio com as duas instalações. O [teste autorizado](https://github.com/luckadev/blackwire/actions/runs/52164561582/job/161305078655) confirmou o recebimento da tela no Chromium e a parada pelo botão nativo. A automação de confirmação foi desativada depois da execução. O [controle de parada do Android 16](https://github.com/luckadev/blackwire/actions/runs/52169420128/job/161320780819) encerrou a apresentação no emulador. Repetir em aparelho real com consentimento, verificar a interrupção durante o bloqueio e a visibilidade em tela dividida. Medir o impacto em ARM64. Preservar o isolamento do APK de laboratório e o teste de voz nos dois sentidos.

## Prioridade da fase 02

Validar o [percurso entre duas pessoas](QA.md) no Windows 11 e em Android ARM64. Confirmar amizade, troca de mensagens e convite para sala privada. Entrar por voz antes de convidar, ouvir nos dois sentidos, usar mudo, alternar entrada e saída quando disponíveis e testar o retorno ao sistema. Conferir o fim da captura quando o microfone é desconectado ou quando o usuário sai.

Os testes automatizados agora cobrem a [recusa de tela no Windows](WINDOWS-AUDIO.md), o [retorno à tela inicial do Android](ANDROID-CALL.md), a [interrupção de vídeo](../benchmarks/capture-stop.md) e a [perda de acesso](../benchmarks/live-access.md). Confira o alcance de cada relatório antes de repetir os testes. Os testes de versões anteriores identificam históricos de regressão. Confira quais ensaios foram repetidos na alpha.7.

No Android ARM64, repetir a [comparação da prévia](../benchmarks/camera-timing.md) com a mesma resolução de envio e sem vídeo remoto. Alternar a ordem entre as chamadas. Registrar rota de áudio, duração da saída, descartes, quadros e travamentos. Conferir a percepção dos dois participantes sem gravar conteúdo. Avaliar se vale oferecer a opção de abrir a chamada já com a prévia oculta. Preservar o aviso de câmera ligada.

Um [teste da candidata](https://github.com/luckadev/blackwire/actions/runs/52156919310/job/161280632643) excedeu o prazo na troca de câmera do emulador. A [segunda tentativa](https://github.com/luckadev/blackwire/actions/runs/52156919310/job/161284044320) teve o mesmo resultado. No [diagnóstico por etapas](https://github.com/luckadev/blackwire/actions/runs/52158871586/job/161286830438), o diálogo só foi detectado na segunda consulta. O teste passou depois de aguardar a confirmação. Repetir em Android ARM64 e medir a chegada do primeiro quadro da outra lente no cliente remoto sem registrar identificadores ou imagens.

Na fase 03, testar câmera e compartilhamento de uma janela no Windows, inclusive cancelamento e interrupção pelo sistema. Verificar o que o usuário vê quando a captura ou a conexão falha. Alternar Wi-Fi e rede móvel e medir o retorno de texto e mídia. A interrupção prolongada de pacotes e a substituição automática dos pares WebRTC já foram exercitadas em laboratório. Mudança física de rota, Bluetooth e NAT restritivo continuam pendentes.

Manter o [ensaio isolado Android e Chromium](ANDROID-CALL.md) na avaliação. Repetir o [ensaio WebView2](WINDOWS-AUDIO.md) e verificar a saída com encerramento inesperado da janela. Priorizar recuperação de conta, exclusão consentida e proteção das cotas antes de ampliar o piloto. Seguir os limites de [custo](COSTS.md) e [acesso](BLOCKERS.md). Manter a distribuição permanente separada até concluir os testes, o provisionamento seguro da chave e a revisão das licenças.
