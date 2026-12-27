# Plano de trabalho

A [alpha.4](https://github.com/luckadev/blackwire/releases/tag/v0.1.0-alpha.4) é a avaliação publicada. Consulte o [aviso para lives](../SECURITY.md) antes de usar. O [estado por função](DEVELOPMENT_STATE.md) registra resultados e limites. A fase 02 segue aberta. O laboratório cobre voz em três navegadores, a reprodução no WebView2 e chamadas entre Chromium e emuladores Android 15 e 16. Os testes com instaladores públicos cobrem o perfil e a atualização no Windows, além de amizade, mensagens e reinício no Android. A escuta em aparelhos reais é prioridade. Verificar também mudança de rede, Bluetooth, bloqueio de tela e interrupção do compartilhamento no Windows antes de aumentar o número de pessoas ou ampliar o acesso público. A distribuição permanente da fase 08 depende de credenciais e hardware.

Na fase 02, comparar [duração recebida, relógio do áudio e travamentos de vídeo](../benchmarks/camera-timing.md) variando a ordem de envio das câmeras, a captura e a carga da máquina. Repetir com fone e alto-falante. Na fase 04, repetir a perda de cargo durante uma live com clientes nativos e perda de conexão do apresentador.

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
