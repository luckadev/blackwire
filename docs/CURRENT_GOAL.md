# Próximo ciclo

Use a [avaliação alpha.3](https://github.com/luckadev/blackwire/releases/tag/v0.1.0-alpha.3) nos dois dispositivos. Os testes com [APK e Chromium](https://github.com/luckadev/blackwire/actions/runs/52144535296/job/161240937990) e [atualização dos EXEs](https://github.com/luckadev/blackwire/actions/runs/52144518934/job/161240885553) passaram. Os [resultados](../benchmarks/alpha-3.md) distinguem transporte, reprodução no software e validação com aparelhos. O desenvolvimento posterior em main não modifica os instaladores publicados.

Antes de qualquer mudança de cargo, encerre a live e confirme a saída dos espectadores. A [correção de permissões](../SECURITY.md) em main ainda não está na alpha.3. A [prévia compilada no laboratório](https://github.com/luckadev/blackwire/actions/runs/52147765054) demonstrou instalação em paralelo no Android. A avaliação alpha.4 exige uma nova compilação em evaluation.yml. Verificar a tag, o manifesto e os binários disponíveis em Releases antes de orientar a instalação.

## Prioridade da fase 02

Validar o [percurso entre duas pessoas](QA.md) no Windows 11 e em Android ARM64. Confirmar amizade, troca de mensagens e convite para sala privada. Entrar por voz antes de convidar, ouvir nos dois sentidos, usar mudo, alternar entrada e saída quando disponíveis e testar o retorno ao sistema. Conferir o fim da captura quando o microfone é desconectado ou quando o usuário sai.

Em laboratório, isolar o [desvio do relógio no Android](../benchmarks/camera-timing.md). As duas trocas com cores conhecidas foram medidas e a comparação com limite de 12 fps não eliminou o salto. Confirmar se ocorre com as câmeras desligadas. Comparar as rotas de áudio no emulador e em hardware. Não reduzir o padrão com base apenas na contagem de quadros descartados.

Na fase 03, testar câmera e compartilhamento de uma janela no Windows, inclusive cancelamento e interrupção pelo sistema. Verificar o que o usuário vê quando a captura ou a conexão falha. Alternar Wi-Fi e rede móvel e medir o retorno de texto e mídia. A interrupção prolongada de pacotes e a substituição automática dos pares WebRTC já foram exercitadas em laboratório. Mudança física de rota, Bluetooth e NAT restritivo continuam pendentes.

Manter o [ensaio isolado Android e Chromium](ANDROID-CALL.md) na avaliação. Repetir o [ensaio WebView2](WINDOWS-AUDIO.md) e verificar a saída com encerramento inesperado da janela. Priorizar recuperação de conta, exclusão consentida e proteção das cotas antes de ampliar o piloto. Seguir os limites de [custo](COSTS.md) e [acesso](BLOCKERS.md). Manter a distribuição permanente separada até concluir os testes, o provisionamento seguro da chave e a revisão das licenças.
