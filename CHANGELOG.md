# Histórico de versões

## 0.1.0-alpha.9

* Os ícones próprios do BLACKWIRE ajudam a identificar as conversas e os controles de mídia. No computador, ajuste a largura dos painéis para dar mais espaço à conversa.
* Com o aplicativo aberto, você pode configurar os sons de novas mensagens, chamadas, vídeo e lives. O navegador pode exigir uma interação antes de tocar o primeiro aviso.
* Em chamadas e lives, você pode pausar o vídeo de uma pessoa sem interromper o áudio ou pedir até 12 quadros por segundo. O outro cliente precisa aceitar o pedido. A imagem ainda pode travar, como aconteceu em testes no emulador Android.
* Use a alpha.9 nas duas pontas. O APK de teste aparece como **BLACKWIRE A9** e tem chave descartável. Mantenha as instalações anteriores para preservar o acesso às contas de convidado. No Windows, feche o aplicativo antes de instalar. O EXE usa a mesma pasta e não tem assinatura Authenticode.

## 0.1.0-alpha.8

* Corrigimos uma falha que podia reabrir o microfone ao manter Enter pressionado nos controles de voz ou ao voltar ao botão de fala com Espaço ainda pressionado.
* Escolha **Microfone ao entrar** antes da chamada. **Aberto** continua sendo o padrão. **Silenciado** envia silêncio até você ativar o microfone. **Apertar para falar** envia voz só enquanto você segura o botão ou a tecla escolhida. O sistema pode indicar que o microfone está em uso nos três modos.
* F8 e F9 são atalhos opcionais dentro do BLACKWIRE. Escolha **Só o botão** para desativá-los. A preferência vale entre salas até recarregar o aplicativo ou sair da conta.
* O APK aparece como BLACKWIRE A8. As contas de convidado permanecem nas instalações anteriores. O EXE usa a mesma pasta no Windows. Esta avaliação ainda depende de testes com pessoas em aparelhos físicos.

## 0.1.0-alpha.7

* Você pode compartilhar a tela no Android em caráter experimental. Confirme o pedido no BLACKWIRE e escolha a área no Android. A tela inteira pode incluir notificações. Mantenha o aplicativo visível e use a barra de parada quando terminar. O microfone mantém o estado da chamada. Não há transmissão do áudio do sistema.
* Se já estiver com a câmera ligada, ela pode continuar transmitindo durante a escolha. Desligue a câmera antes de começar se não quiser enviar sua imagem.
* O receptor sai da tela cheia e desconecta o vídeo ao receber o aviso de parada. Se o aviso se perder, o cliente pode identificar a falta de quadros e fechar a janela flutuante. A imagem volta quando novos quadros chegam. Esse controle depende das estatísticas do navegador.
* O novo APK aparece como BLACKWIRE A7. Mantenha as versões anteriores instaladas se precisar dos acessos de convidado. A instalação do Windows continua usando a mesma pasta.

## 0.1.0-alpha.6

* Quando pedir para compartilhar a tela, você pode cancelar só o pedido ou desligar também a câmera. O seletor do sistema pode impedir o acesso aos botões do aplicativo. Feche o seletor nesse caso.
* Também é possível desistir de ligar a câmera durante uma chamada de voz. Uma permissão que chegue depois do cancelamento não inicia a transmissão.
* A live é interrompida se o aplicativo não conseguir atualizar a lista de acesso. Tente entrar novamente quando a conexão voltar. Por segurança, continue encerrando a transmissão antes de alterar cargos.
* Se o servidor não confirmar a entrada em até 15 segundos depois que o aplicativo pede acesso à sala, a tentativa é encerrada e o cliente desliga os sensores. O tempo que você leva para responder à permissão não conta.

## 0.1.0-alpha.5

* Ao assistir a uma live, o aplicativo aplica a perda de permissão do apresentador mesmo se não conseguir consultar quem está online. A lista de membros ainda precisa chegar. Encerre a transmissão antes de mudar cargos.
* O volume de cada pessoa permanece como você escolheu se ela sair e voltar ou a conexão for refeita. A escolha dura até você sair da chamada. Em aparelhos compatíveis, o diagnóstico mostra os pacotes de voz descartados pelo receptor.
* Escolha a qualidade da câmera e da tela antes ou durante uma chamada. **Ocultar prévia** mantém a câmera ligada e a outra pessoa continua vendo você. Use **Desligar câmera** para parar o envio. A captura de tela está disponível apenas nas plataformas compatíveis.
* Sessions agrupa links de YouTube e Spotify por número de pessoas que os sugeriram nas mensagens carregadas. **Também sugerir no chat** envia uma referência visível na conversa. A reprodução continua no serviço original. Abrir outro aplicativo no Android pode encerrar a chamada.
* Para avaliar no Android, procure **BLACKWIRE A5**. A chave de teste é descartável. Esta instalação não migra contas das anteriores. No Windows, feche o aplicativo antes de instalar na mesma pasta. O EXE não tem assinatura Authenticode reconhecida e o sistema pode mostrar um alerta.

## 0.1.0-alpha.4

* Quem assiste a uma live encerra a conexão com o apresentador quando o aplicativo recebe a perda de permissão. Encerre a transmissão antes de mudar cargos. A entrega da atualização depende da rede.
* Retome o áudio ou o vídeo pausado junto ao nome da pessoa. O botão também funciona com o teclado. A escuta desativada continua em silêncio. Nas plataformas compatíveis, o participante vê quanto áudio precisou ser substituído e o tempo médio no buffer de voz.
* Agora é possível cancelar a troca de câmera assim que a lente anterior desliga. A voz continua ativa e o aplicativo não abre a próxima câmera depois do cancelamento.
* **BLACKWIRE A4** tem instalação e sessão próprias no Android. A chave de teste é descartável. Preserve as instalações anteriores para manter os convidados. No Windows, feche o cliente antes de instalar. A pasta é a mesma e o EXE não tem assinatura Authenticode.

## 0.1.0-alpha.3

* O áudio remoto agora tem reprodutor próprio. Nas duas avaliações anteriores, a imagem ainda ausente podia impedir o início da reprodução em chamadas de voz. Recomendamos que os dois participantes usem esta versão para os testes.
* Durante uma chamada de vídeo, escolha outra câmera quando o sistema oferecer mais de uma. O cliente desliga a anterior antes de solicitar a próxima. Ao cancelar ou recusar, a câmera permanece desligada.
* O APK **BLACKWIRE A3** tem chave de teste descartável e sessão separada. Preserve as instalações antigas se quiser conservar os convidados que criou nelas. No Windows, feche o cliente antes de instalar. O EXE usa a mesma pasta e não tem assinatura Authenticode.
* O serviço público continua sem TURN. Algumas redes podem impedir a chamada. Ainda falta a verificação com escuta humana e aparelhos físicos.

## 0.1.0-alpha.2

Segunda avaliação com teste local de microfone, seleção de dispositivos compatíveis e correção de convites em chamadas ativas.

* Se uma pessoa já estava em voz, atualizar o painel durante o convite podia impedir a entrada de áudio do convidado após o aceite. A correção mantém a revogação de acesso quando uma pessoa é removida.
* Abra **Configurar áudio** antes da chamada e selecione **Testar microfone** para ver o nível por até 15 segundos. A verificação é local. Fechar o painel interrompe o teste.
* Em chamada, as opções de microfone e saída dependem das permissões e do sistema. Trocar o microfone mantém a configuração de mudo e de apertar para falar. Em caso de falha da saída, escolha outro dispositivo ou volte ao padrão.
* No Android, **BLACKWIRE A2** é uma instalação independente. A sessão da alpha.1 fica no aplicativo anterior. Cada APK de teste tem chave descartável. Desinstalar apaga os dados de convidado daquela instalação.
* No Windows, o EXE sem Authenticode usa o mesmo diretório de instalação. Feche a versão anterior antes de instalar.
* A validação com aparelhos físicos e a assinatura de distribuição continuam pendentes. Consulte [Releases](https://github.com/luckadev/blackwire/releases) para verificar a disponibilidade.

## 0.1.0-alpha.1

Candidata de avaliação para Windows x64 e Android 11 ou superior. A distribuição definitiva não está disponível. Consulte [Releases](https://github.com/luckadev/blackwire/releases) para conferir a publicação dos pacotes de teste.

* Sessões Auth, limite diário de convidados, perfis, presença restrita, amizade, bloqueio e mensagens privadas.
* Salas por convite, cargos, histórico, sinalização temporária e canais em tempo real.
* WebRTC direto, câmera, microfone, transmissão de tela em navegadores compatíveis, live experimental e estatísticas.
* Fila de links externos em Sessions e abertura individual no provedor.
* Aplicativo Windows sem assinatura reconhecida e APK de teste com identidade separada. Excluir o aplicativo pode causar perda do acesso de convidado.

Veja os [limites conhecidos](docs/BLOCKERS.md), a [matriz de testes](docs/QA.md) e o [histórico de engenharia](docs/CHANGELOG.md).
