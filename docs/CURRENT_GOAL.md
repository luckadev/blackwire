# Próximo ciclo

Use a [avaliação alpha.3](https://github.com/luckadev/blackwire/releases/tag/v0.1.0-alpha.3) nos dois dispositivos. Os testes com [APK e Chromium](https://github.com/luckadev/blackwire/actions/runs/52144535296/job/161240937990) e [atualização dos EXEs](https://github.com/luckadev/blackwire/actions/runs/52144518934/job/161240885553) passaram. Os [resultados](../benchmarks/alpha-3.md) distinguem transporte, reprodução no software e validação com aparelhos. O desenvolvimento posterior em main não modifica os instaladores publicados.

## Prioridade da fase 02

Validar o [percurso entre duas pessoas](QA.md) no Windows 11 e em Android ARM64. Confirmar amizade, troca de mensagens e convite para sala privada. Entrar por voz antes de convidar, ouvir nos dois sentidos, usar mudo, alternar entrada e saída quando disponíveis e testar o retorno ao sistema. Conferir o fim da captura quando o microfone é desconectado ou quando o usuário sai.

Em laboratório, investigar o [salto do relógio de áudio no Android e as pausas entre quadros](../benchmarks/alpha-3.md). Medir o intervalo desde o pedido de troca até o primeiro quadro da nova câmera. Separar atraso de captura, envio, decodificação e composição. Comparar os dois sentidos em execuções repetidas antes de ajustar a qualidade.

Na fase 03, testar câmera e compartilhamento de uma janela no Windows, inclusive cancelamento e interrupção pelo sistema. Verificar o que o usuário vê quando a captura ou a conexão falha. Alternar Wi-Fi e rede móvel e medir o retorno de texto e mídia. A interrupção prolongada de pacotes e a substituição automática dos pares WebRTC já foram exercitadas em laboratório. Mudança física de rota, Bluetooth e NAT restritivo continuam pendentes.

Manter o [ensaio isolado Android e Chromium](ANDROID-CALL.md) na avaliação. Repetir o [ensaio WebView2](WINDOWS-AUDIO.md) e verificar a saída com encerramento inesperado da janela. Priorizar recuperação de conta, exclusão consentida e proteção das cotas antes de ampliar o piloto. Seguir os limites de [custo](COSTS.md) e [acesso](BLOCKERS.md). Manter a distribuição permanente separada até concluir os testes, o provisionamento seguro da chave e a revisão das licenças.
