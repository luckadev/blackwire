# Avaliação manual

TAG v0.1.0-alpha.2

RESULT PENDING

O fluxo evaluation.yml requer testes automatizados verdes e destina-se à avaliação. A publicação com identidade Android permanente continua separada. Não há evidência de escuta humana ou de teste nos aparelhos de referência. Ao validar outra versão, atualize a tag e registre TESTED_SHA conforme [RELEASING.md](RELEASING.md).

O ícone do Android de avaliação é **BLACKWIRE A2**. O pacote termina em .alpha2.test e pode ser instalado ao lado da alpha.1. Seu convidado anterior continua na primeira instalação. O EXE para Windows usa o mesmo diretório da versão anterior.

Use duas contas de teste e autorização explícita dos participantes. Não grave áudio, vídeo ou tela para produzir evidência. Registre versão e modelo, rede e resultado com contadores agregados. Não anexe conversas, contas, IPs ou chaves.

### Primeiro teste com duas pessoas

1. Cada pessoa usa um aparelho e escolhe **Entrar como convidado**, **Criar acesso temporário** e **Salvar perfil**. Teste primeiro em uma rede de confiança sem isolamento de clientes. Não use conversas confidenciais.
2. Toque em **Salas** no celular para ver o identificador no rodapé. Uma pessoa envia o pedido em **Pessoas**. A outra toca em **Aceitar**. Cada uma abre **Conversar** e envia uma mensagem diferente.
3. Uma pessoa cria uma **Sala privada** e envia o convite em **Pessoas da sala**. A outra abre **Pessoas** e toca em **Entrar na sala**. Confirme o indicador **Online** em ambos.
4. Ambas escolhem **Entrar por voz** e autorizam o microfone. Falem alternadamente. Confiram o silêncio quando o outro silencia o microfone, depois ativem as câmeras. No Windows, compartilhe somente uma janela sem dados privados. Encerre e verifique os indicadores do sistema.
5. Se só o texto funcionar, registre a mensagem de erro, o tipo de rede e se a mídia conectou. No Android, mantenha a chamada em primeiro plano. Sair da conta ou apagar dados perde o acesso de convidado.

Para testar o EXE de avaliação, lembre que a desinstalação pode preservar o perfil WebView2. O APK de teste não pode receber uma atualização com outra chave. Em dispositivo compartilhado, saia da conta antes de remover o cliente. Testes de live, moderação e criação de comunidade exigem conta permanente apta.

### Matriz para distribuição

- [ ] WINDOWS Instalar no Windows 11, iniciar, conferir escala e teclado, negar permissões e remover.
- [ ] ANDROID Instalar em ARM64, testar câmera e microfone sob aceite e recusa. Conferir interrupção em segundo plano. Não houve validação no Galaxy S24 FE.
- [ ] MESSAGES Fazer amizade, criar sala privada, aceitar convite e verificar entrega, ordem e ausência de duplicatas em dois dispositivos.
- [ ] VOICE Testar o microfone antes de entrar e conferir que fechar o painel interrompe a medição. Ouvir cada pessoa separadamente. Trocar o microfone no mudo e desconectar a saída selecionada. Testar mudo, push-to-talk, som desligado, encerramento e indicação do sistema.
- [ ] VIDEO Ver imagem de cada participante e confirmar o fim da captura. Verificar reação à desconexão de câmera.
- [ ] SCREEN Selecionar uma janela no Windows, cancelar primeiro, depois transmitir e parar. Respeitar áreas protegidas. Nenhum áudio de sistema é enviado.
- [ ] RECONNECT Alternar Wi-Fi e rede móvel, conferir retorno das mensagens, mídia e indicação de falha quando a rede exigir relay.
- [ ] ACCESS Tentar abrir conversa antes do aceite e após o bloqueio. Retirar permissão de live durante transmissão e verificar que a captura cessa.
- [ ] LIVE Com conta apta a apresentar e um espectador, confirmar que assistir não exige microfone ou câmera. Registrar limite efetivamente testado.
- [ ] SESSIONS Enviar referências autorizadas, abrir o provedor separadamente e confirmar que o aplicativo não toca nenhuma faixa sozinho.
