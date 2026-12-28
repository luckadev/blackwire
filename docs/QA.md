# Avaliação manual

TAG v0.1.0-alpha.9

RESULT PENDING

O fluxo evaluation.yml requer testes automatizados verdes e destina-se à avaliação. A publicação com identidade Android permanente continua separada. Não há evidência de escuta humana ou de teste nos aparelhos de referência. Ao validar outra versão, atualize a tag e registre TESTED_SHA conforme [RELEASING.md](RELEASING.md).

No Android, **BLACKWIRE A9** usa o pacote com final .alpha9.test e tem sessão própria. As oito instalações anteriores mantêm seus perfis. No Windows, feche o cliente antes de instalar na mesma pasta.

Use duas contas de teste e autorização explícita dos participantes. Não grave áudio, vídeo ou tela para produzir evidência. Registre versão e modelo, rede e resultado com contadores agregados. Não anexe conversas, contas, IPs ou chaves.

### Primeiro teste com duas pessoas

1. Cada pessoa usa um aparelho e escolhe **Entrar como convidado**, **Criar acesso temporário** e **Salvar perfil**. Teste primeiro em uma rede de confiança sem isolamento de clientes. Não use conversas confidenciais.
2. Toque na seta **Salas** no celular para ver o identificador no rodapé. Uma pessoa envia o pedido em **Pessoas**. A outra toca em **Aceitar**. Cada uma abre **Conversar** e envia uma mensagem diferente.
3. Uma pessoa cria uma **Sala privada** e envia o convite no ícone **Pessoas da sala**. A outra abre **Pessoas** e toca em **Entrar na sala**. Confirme o indicador **Online** em ambos.
4. Ambas escolhem **Voz** e autorizam o microfone. Falem alternadamente com as duas câmeras desligadas. Confirmem que a voz já está audível antes de ativar o vídeo. Confiram o silêncio quando o outro silencia o microfone, depois ativem as câmeras. No Windows, compartilhe somente uma janela sem dados privados. Encerre e verifique os indicadores do sistema.
5. Se só o texto funcionar, registre a mensagem de erro, o tipo de rede e se a mídia conectou. No Android, mantenha a chamada em primeiro plano. Sair da conta ou apagar dados perde o acesso de convidado.

Para testar o EXE de avaliação, lembre que a desinstalação pode preservar o perfil WebView2. O APK de teste não pode receber uma atualização com outra chave. Em dispositivo compartilhado, saia da conta antes de remover o cliente. Testes de live, moderação e criação de comunidade exigem conta permanente apta.

### Controles de voz, vídeo e Sessions

1. Ajuste o volume da outra pessoa para zero. Peça que ela saia e volte. O volume deve continuar em zero. Aumente o volume gradualmente e confirme que ouve a voz. Registre os descartes de voz se o aparelho informar a medida.
2. Com o vídeo ligado, escolha **Economia** e depois **Ocultar prévia**. Você deve continuar vendo o aviso de câmera ligada. A outra pessoa deve ver sua imagem. Teste separadamente **Desligar câmera** e confirme que o indicador do sistema desapareceu. No Windows, pare também o compartilhamento durante um ajuste.
3. Cada pessoa adiciona um link autorizado diferente em **Sessions**. Use **Também sugerir no chat** no link da outra pessoa. Confirme a referência publicada e o novo total nas duas contas. Não abra serviços externos durante a chamada no Android.
4. Em uma sala de teste sem conteúdo privado, use duas contas com permissão para organizar a live e uma para assistir. Confirme que o rebaixamento do apresentador encerra a conexão quando a nova lista de membros chega. Fora do teste, sempre encerre antes de mudar o cargo.

### Microfone da alpha.9

1. Confira a opção de entrada nos dois aparelhos. Com consentimento dos participantes, entre silenciado e confirme com a outra pessoa que a voz só chega depois de ativar o microfone. Faça o teste nos dois sentidos.
2. Em **Apertar para falar**, solte o botão dentro e fora da área de toque. Com o teclado, mantenha Enter no botão de silenciar e mude o foco segurando Espaço. O som não deve reabrir. Pressione F8 e F9 com cada configuração, inclusive **Só o botão**. Teste no campo de texto e em outra janela.
3. Troque o microfone durante a fala. Recuse a troca e confira o estado de silêncio. Registre apenas o resultado e os ambientes. Não grave participantes nem nomes de dispositivos.

### Interrupção de captura na alpha.9

No Windows, faça o teste com uma janela de exemplo. No Android, siga também as [instruções de compartilhamento](ANDROID-SCREEN.md). A escolha da tela inteira pode incluir notificações.

1. Prepare uma janela de teste com uma forma geométrica em movimento e sem dados pessoais. Use apenas dispositivos e conteúdo autorizados. No Windows, entre numa sala privada com outra conta. Ligue a câmera. Abra o seletor de tela e cancele pelo sistema. Registre se o seletor bloqueia o acesso aos controles do aplicativo.
2. Se os controles estiverem acessíveis, use **Cancelar pedido de tela** e confira que a câmera permaneceu ligada. Faça outro pedido e use **Desligar câmera**. Confirme que a outra pessoa perdeu a imagem e continua ouvindo sua voz. Feche o seletor se necessário. Nenhuma autorização atrasada deve compartilhar a tela.
3. Com a câmera desligada, escolha apenas a janela preparada. Confirme no outro aparelho que a forma se move. Interrompa pelo aplicativo. Repita e interrompa pelo sistema. O indicador de transmissão e a imagem no outro aparelho devem desaparecer. Não grave nem fotografe a tela.
4. No Android, com permissão já concedida ao aplicativo, abra outra chamada por vídeo. Ao pedir uma troca de câmera, volte à tela inicial do sistema durante a confirmação. Volte ao aplicativo. Confira no outro cliente que a conexão terminou. Confirme que o aplicativo não reabriu os sensores e anote o estado dos indicadores do sistema.

### Tela no Android e interrupção do vídeo recebido

1. Na [alpha.9](ANDROID-SCREEN.md), mantenha o Android visível e use uma tela de teste sem dados pessoais. Aceite somente a área preparada. Verifique se o controle de parada do sistema está disponível. Teste uma interrupção por vez. Confirme que a próxima solicitação volta ao seletor.
2. No cliente receptor atualizado, abra o vídeo em tela cheia. Quando a outra pessoa parar o envio, confira se a sessão de tela cheia termina. Repita com a janela flutuante quando estiver disponível. Ligue a câmera após o encerramento da tela e confirme que o áudio continuou no mesmo volume.
3. Em chamada separada, deixe uma imagem estática por 30 segundos. Compare com uma mudança de área da imagem. Registre pausas ou ocultações indevidas. Não inclua capturas da tela nem conteúdo pessoal no relatório.

### Matriz para distribuição

- [ ] WINDOWS Instalar no Windows 11, iniciar, conferir escala e teclado, negar permissões e remover.
- [ ] ANDROID Instalar em ARM64, testar câmera e microfone sob aceite e recusa. Conferir interrupção em segundo plano. Não houve validação no Galaxy S24 FE.
- [ ] MESSAGES Fazer amizade, criar sala privada, aceitar convite e verificar entrega, ordem e ausência de duplicatas em dois dispositivos.
- [ ] VOICE Testar o microfone antes de entrar e conferir que fechar o painel interrompe a medição. Ouvir cada pessoa separadamente. Trocar o microfone no mudo e desconectar a saída selecionada. Interromper e retomar a reprodução mantendo a escuta desativada, conferir o buffer e as amostras substituídas quando disponíveis. Testar mudo, push-to-talk, som desligado, encerramento e indicação do sistema.
- [ ] VIDEO Ver a imagem de cada participante. Trocar de câmera e verificar se a voz continua. Cancelar uma troca assim que o vídeo desligar e conferir se outra câmera permanece fechada. Recusar uma troca, verificar o fim da captura e conferir que o microfone preservou o estado anterior. Verificar reação à desconexão de câmera.
- [ ] SCREEN Selecionar uma janela no Windows, cancelar primeiro, depois transmitir e parar. Respeitar áreas protegidas. Nenhum áudio de sistema é enviado.
- [ ] RECONNECT Alternar Wi-Fi e rede móvel, conferir retorno das mensagens, mídia e indicação de falha quando a rede exigir relay.
- [ ] ACCESS Tentar abrir conversa antes do aceite e após o bloqueio. Em ambiente de teste sem conteúdo privado, retirar a permissão do apresentador e confirmar o encerramento da recepção e da captura após a atualização em cada ponta.
- [ ] LIVE Com conta apta a apresentar e um espectador, confirmar que assistir não exige microfone ou câmera. Registrar limite efetivamente testado.
- [ ] SESSIONS Enviar referências autorizadas, abrir o provedor separadamente e confirmar que o aplicativo não toca nenhuma faixa sozinho.

### Interface e sons da alpha.9

1. Confira os [atalhos e limites dos painéis](ROOMS.md) com teclado, mouse e toque. Diminua e aumente a janela. Com a chamada ativa, confira se o botão para sair permanece acessível. Teste também teclado virtual, rotação e zoom.
2. Com fones, teste o sino e a prévia dos oito avisos. Com outra pessoa, confira convites e mensagens novas. Verifique se a reconstrução do histórico e as suas próprias mensagens ficam em silêncio.
3. Marque **Não perturbe**. Confira se a conversa continua audível e se o indicador de mensagens novas permanece. Reabra o app e confira volume, capa, densidade e largura. Teste com outra conta independente sem apagar dados de convidados.
4. Leia os controles com Narrador e TalkBack. Confirme que o leitor distingue silenciar de reativar o microfone e que a seleção de um ícone não aciona outro comando.
