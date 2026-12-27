# Avaliação manual

TAG v0.1.0-alpha.1

RESULT PENDING

O fluxo evaluation.yml requer testes automatizados verdes e destina-se à avaliação. A publicação com identidade Android permanente continua separada. Não há evidência de escuta humana ou de teste nos aparelhos de referência. Ao validar outra versão, atualize a tag e registre TESTED_SHA conforme [RELEASING.md](RELEASING.md).

Use duas contas de teste e autorização explícita dos participantes. Não grave áudio, vídeo ou tela para produzir evidência. Registre versão e modelo, rede e resultado com contadores agregados. Não anexe conversas, contas, IPs ou chaves.

- [ ] WINDOWS Instalar no Windows 11, iniciar, conferir escala e teclado, negar permissões e remover.
- [ ] ANDROID Instalar em ARM64, testar câmera e microfone sob aceite e recusa. Conferir interrupção em segundo plano. Não houve validação no Galaxy S24 FE.
- [ ] MESSAGES Fazer amizade, criar sala privada, aceitar convite e verificar entrega, ordem e ausência de duplicatas em dois dispositivos.
- [ ] VOICE Ouvir cada pessoa separadamente. Testar mudo, push-to-talk, som desligado, encerramento e indicação do sistema.
- [ ] VIDEO Ver imagem de cada participante e confirmar o fim da captura. Verificar reação à desconexão de câmera.
- [ ] SCREEN Selecionar uma janela no Windows, cancelar primeiro, depois transmitir e parar. Respeitar áreas protegidas. Nenhum áudio de sistema é enviado.
- [ ] RECONNECT Alternar Wi-Fi e rede móvel, conferir retorno das mensagens, mídia e indicação de falha quando a rede exigir relay.
- [ ] ACCESS Tentar abrir conversa antes do aceite e após o bloqueio. Retirar permissão de live durante transmissão e verificar que a captura cessa.
- [ ] LIVE Com conta apta a apresentar e um espectador, confirmar que assistir não exige microfone ou câmera. Registrar limite efetivamente testado.
- [ ] SESSIONS Enviar referências autorizadas, abrir o provedor separadamente e confirmar que o aplicativo não toca nenhuma faixa sozinho.
