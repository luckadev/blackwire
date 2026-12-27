# Plano de trabalho

A prioridade imediata é a [verificação de voz](CURRENT_GOAL.md) da alpha.3. A [avaliação alpha.2](https://github.com/luckadev/blackwire/releases/tag/v0.1.0-alpha.2) está pública. O [estado por função](DEVELOPMENT_STATE.md) tem precedência sobre o planejamento abaixo. A fase 01 tem evidência de troca de mensagens com o aplicativo Android e um segundo cliente. Na fase 02, o medidor local, a troca de dispositivos compatíveis e o convite durante a chamada passaram por testes com sinal sintético. Na fase 03, os dois receptores voltaram a decodificar vídeo após nova negociação ICE. As duas fases seguem abertas até a [verificação em aparelhos reais](QA.md). A distribuição permanente da fase 08 depende de credenciais e hardware.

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
