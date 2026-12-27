# Próximo ciclo

Use a [avaliação alpha.4](https://github.com/luckadev/blackwire/releases/tag/v0.1.0-alpha.4) nas duas pontas. Confira o [relatório](../benchmarks/alpha-4.md), inclua o SHA da versão testada e preserve o perfil se depender de uma conta de convidado. No Android, abra **BLACKWIRE A4**. A sessão dos aplicativos antigos continua separada.

Antes de mudar o cargo de moderação, encerre a live. A alpha.4 desconecta o espectador quando recebe a mudança de cargo. A rede pode atrasar esse aviso. Consulte os [limites](../SECURITY.md).

Os [EXEs públicos](https://github.com/luckadev/blackwire/actions/runs/52149642165/job/161257304130) preservaram o acesso de convidado na atualização. [APK e Chromium](https://github.com/luckadev/blackwire/actions/runs/52149853055/job/161257989940) trocaram mensagens pelo serviço hospedado. As chamadas em [Android](ANDROID-CALL.md) e a reprodução no [Windows](WINDOWS-AUDIO.md) usaram ambientes de laboratório. Ainda falta confirmar a chamada entre os dois clientes instalados em aparelhos reais.

## Prioridade da fase 02

Validar o [percurso entre duas pessoas](QA.md) no Windows 11 e em Android ARM64. Confirmar amizade, troca de mensagens e convite para sala privada. Entrar por voz antes de convidar, ouvir nos dois sentidos, usar mudo, alternar entrada e saída quando disponíveis e testar o retorno ao sistema. Conferir o fim da captura quando o microfone é desconectado ou quando o usuário sai.

Em laboratório, isolar o [desvio do relógio no Android](../benchmarks/camera-timing.md). As duas trocas com cores conhecidas foram medidas e a comparação com limite de 12 fps não eliminou o salto. Sem vídeo não houve saltos de um segundo. O salto reapareceu quando só o Android enviou vídeo. Inverter a ordem das duas câmeras no próximo controle, medir a carga e distinguir captura, prévia local e codificação. Comparar as rotas de áudio no emulador e em hardware. Não reduzir o padrão com base apenas na contagem de quadros descartados.

Na fase 03, testar câmera e compartilhamento de uma janela no Windows, inclusive cancelamento e interrupção pelo sistema. Verificar o que o usuário vê quando a captura ou a conexão falha. Alternar Wi-Fi e rede móvel e medir o retorno de texto e mídia. A interrupção prolongada de pacotes e a substituição automática dos pares WebRTC já foram exercitadas em laboratório. Mudança física de rota, Bluetooth e NAT restritivo continuam pendentes.

Manter o [ensaio isolado Android e Chromium](ANDROID-CALL.md) na avaliação. Repetir o [ensaio WebView2](WINDOWS-AUDIO.md) e verificar a saída com encerramento inesperado da janela. Priorizar recuperação de conta, exclusão consentida e proteção das cotas antes de ampliar o piloto. Seguir os limites de [custo](COSTS.md) e [acesso](BLOCKERS.md). Manter a distribuição permanente separada até concluir os testes, o provisionamento seguro da chave e a revisão das licenças.
