# Histórico de versões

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
