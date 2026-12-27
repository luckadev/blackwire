# Próximo ciclo

Use a [avaliação alpha.5](https://github.com/luckadev/blackwire/releases/tag/v0.1.0-alpha.5) nas duas pontas. No Android, abra **BLACKWIRE A5**. Preserve a instalação antiga se depender de uma conta de convidado dessa instalação. Registre a versão e o SHA conforme o [relatório](../benchmarks/alpha-5.md).

A versão pública ainda tem duas limitações de privacidade conhecidas. Se quiser interromper a câmera, desligue-a antes de abrir o seletor de tela. Antes de mudar o cargo de moderação, encerre a live. A atualização de presença tornou-se independente. Leituras essenciais, eventos de acesso atrasados e clientes antigos ainda limitam a proteção. Confira os [limites](../SECURITY.md).

Os [EXEs públicos](https://github.com/luckadev/blackwire/actions/runs/52154410083/job/161272631075) preservaram a conta de convidado ao atualizar o Windows da alpha.4 para a alpha.5. O [APK público e um cliente Chromium](https://github.com/luckadev/blackwire/actions/runs/52154271309/job/161272185281) trocaram mensagens pelo serviço hospedado. As chamadas e a escuta entre os instaladores em aparelhos físicos continuam pendentes.

## Prioridade da fase 02

Validar o [percurso entre duas pessoas](QA.md) no Windows 11 e em Android ARM64. Confirmar amizade, troca de mensagens e convite para sala privada. Entrar por voz antes de convidar, ouvir nos dois sentidos, usar mudo, alternar entrada e saída quando disponíveis e testar o retorno ao sistema. Conferir o fim da captura quando o microfone é desconectado ou quando o usuário sai.

Os testes automatizados agora cobrem a [recusa de tela no Windows](WINDOWS-AUDIO.md), o [retorno à tela inicial do Android](ANDROID-CALL.md), a [interrupção de vídeo](../benchmarks/capture-stop.md) e a [perda de acesso](../benchmarks/live-access.md). Confira o alcance de cada relatório antes de repetir os testes. Os pacotes da alpha.5 permanecem os mesmos.

No Android ARM64, repetir a [comparação da prévia](../benchmarks/camera-timing.md) com a mesma resolução de envio e sem vídeo remoto. Alternar a ordem entre as chamadas. Registrar rota de áudio, duração da saída, descartes, quadros e travamentos. Conferir a percepção dos dois participantes sem gravar conteúdo. Avaliar se vale oferecer a opção de abrir a chamada já com a prévia oculta. Preservar o aviso de câmera ligada.

Na fase 03, testar câmera e compartilhamento de uma janela no Windows, inclusive cancelamento e interrupção pelo sistema. Verificar o que o usuário vê quando a captura ou a conexão falha. Alternar Wi-Fi e rede móvel e medir o retorno de texto e mídia. A interrupção prolongada de pacotes e a substituição automática dos pares WebRTC já foram exercitadas em laboratório. Mudança física de rota, Bluetooth e NAT restritivo continuam pendentes.

Manter o [ensaio isolado Android e Chromium](ANDROID-CALL.md) na avaliação. Repetir o [ensaio WebView2](WINDOWS-AUDIO.md) e verificar a saída com encerramento inesperado da janela. Priorizar recuperação de conta, exclusão consentida e proteção das cotas antes de ampliar o piloto. Seguir os limites de [custo](COSTS.md) e [acesso](BLOCKERS.md). Manter a distribuição permanente separada até concluir os testes, o provisionamento seguro da chave e a revisão das licenças.
