# Plano de trabalho

A [alpha.8](https://github.com/luckadev/blackwire/releases/tag/v0.1.0-alpha.8) é a avaliação publicada. Consulte o [aviso para lives](../SECURITY.md) antes de usar. O [estado por função](DEVELOPMENT_STATE.md) registra resultados e limites. A fase 02 segue aberta. O laboratório cobre voz em três navegadores, a reprodução no WebView2 e chamadas entre Chromium e emuladores Android 15 e 16. Na alpha.5, os testes com instaladores públicos cobriram o perfil e a atualização no Windows, além de amizade, mensagens e reinício no Android. Na [alpha.7](../benchmarks/alpha-7.md), conferir o alcance dos testes antes de comparar aparelhos. A escuta em aparelhos reais é prioridade. Verificar também mudança de rede, Bluetooth, bloqueio de tela e interrupção do compartilhamento no Windows antes de aumentar o número de pessoas ou ampliar o acesso público. A distribuição permanente da fase 08 depende de credenciais e hardware.

A [repetição em outra ordem](../benchmarks/android-remote-profile.md) confirmou que a contagem de congelamentos varia. O [limite de quadros por destinatário](../benchmarks/receive-rate.md) é opcional. Antes de propor adaptação automática, comparar o efeito de mudar só a taxa de quadros com o de mudar também a resolução. Repetir em redes e aparelhos físicos, com foco na continuidade da conversa e na leitura de texto compartilhado.

Na linha de desenvolvimento, [pausar um vídeo recebido](../benchmarks/receiver-video.md) preserva a voz e as outras direções de vídeo nos ensaios automatizados. Medir em ARM64 se a pausa reduz consumo e mantém a qualidade percebida quando a rede está ocupada. O [teste de perda total de pacotes](../benchmarks/receiver-video.md#retorno-à-chamada) preservou a escolha em duas contas. Testar também a troca física de rede e o uso com a alpha.8.

A [entrada em silêncio](../benchmarks/voice-entry.md) passou no ensaio de dois pontos WebRTC com entrada sintética. Falta testar os comandos de voz em teclado físico e tela de toque, inclusive quando a janela perde foco e durante a troca de dispositivo.

O [envio de tela no Android](../benchmarks/android-projection.md) está no laboratório e na [avaliação A8](ANDROID-SCREEN.md). No emulador, passaram o seletor, a mudança de cor no receptor e a parada pelo aplicativo. O [teste de perda do aviso de parada](../benchmarks/remote-video-stop.md) verificou a limpeza da imagem e o retorno da câmera no Chromium. O [WebView2](WINDOWS-AUDIO.md) recebeu uma segunda transmissão na mesma faixa, após encerrar a primeira em tela cheia. A [interrupção pelo Android 16](https://github.com/luckadev/blackwire/actions/runs/52169420128/job/161320780819) também passou no emulador. Validar o mesmo comportamento nos aparelhos. O [ensaio de recusa após a publicação](https://github.com/luckadev/blackwire/actions/runs/52172914388/job/161332005760) passou com áudio nos dois sentidos. Medir consumo e legibilidade em Android ARM64 antes de oferecer outros perfis.

Na fase 02, comparar [a saída de áudio e a prévia local](../benchmarks/camera-timing.md) no aparelho físico, com fone e alto-falante. A resolução fixa já foi exercitada em laboratório. Confirmar os indicadores de captura após sair pelo botão Home. Na fase 03, conferir a [troca de qualidade](CAMERA.md) nos aparelhos. Depois do ensaio de negativa do WebView2, testar a seleção de uma janela consentida e a interrupção pelo sistema. Na fase 04, repetir a perda de cargo com clientes nativos quando a presença ou uma leitura essencial da sala estiver indisponível. Na fase 05, o apoio às sugestões usa o histórico carregado. Avaliar contagem global e voto reversível sem autorizar reprodução automática.

| Fase | Entrega e critério |
|---|---|
| 00 | Fundação, pesquisa, limites gratuitos, nome provisório e builds reproduzíveis em nuvem |
| 01 | Duas sessões independentes, contatos, histórico, papéis revogáveis e mensagens após reconexão |
| 02 | Voz bidirecional, diagnóstico, teste de escuta, seleção de dispositivos e controle por participante |
| 03 | Câmera, tela, seleção de fonte, captura consentida no Android e encerramento imediato |
| 04 | Live com um apresentador, autorização e medição de espectadores sob redes diferentes |
| 05 | Sessions com links oficiais, fila, votação, incorporação autorizada e áudio próprio com permissão comprovada |
| 06 | APK com chave persistente, retomada de rede, notificações, Bluetooth e testes Android e Windows cruzados |
| 07 | Perfis, recuperação de conta, retenção e exclusão, moderação, acessibilidade e testes de carga |
| 08 | Pacotes de distribuição verificados, hashes, SBOM, instalação, atualização e rollback documentados |
| 09 | Canais por comunidade, atividades e workspaces. Avaliar bots com permissões próprias e SDK apenas depois de estabilizar o núcleo |

Não ampliar o número de participantes até medir upload, latência, quadros, perda e consumo dos dois clientes. Separar chamadas entre processos de testes em redes e dispositivos independentes.
