![BLACKWIRE Rooms](branding/banner.svg)

# BLACKWIRE Rooms

Conversas privadas, salas por convite e chamadas WebRTC para grupos pequenos. O projeto é independente, está em avaliação e usa licença MIT para o código próprio. O nome é provisório.

[Versões e downloads](https://github.com/luckadev/blackwire/releases) · [Testes](https://github.com/luckadev/blackwire/actions) · [Medições e hashes](benchmarks/alpha-9.md) · [Estado atual](docs/DEVELOPMENT_STATE.md) · [Limitações](docs/BLOCKERS.md)

> [!IMPORTANT]
> **Microfone ao entrar** · Desde a alpha.8, o cliente evita a reabertura do microfone por repetição de teclas. O padrão é **Aberto**. Escolha **Silenciado** ou **Apertar para falar** antes de conectar se não quiser enviar voz ao entrar. [Medições](benchmarks/voice-entry.md).
>
> Use a [alpha.9](https://github.com/luckadev/blackwire/releases/tag/v0.1.0-alpha.9) nos dois aparelhos. Se a reprodução parar, retome o som ou a imagem junto ao nome da pessoa. Veja o [diagnóstico de voz](docs/AUDIO.md).

> [!WARNING]
> O vídeo recebido pelo Android ainda pode congelar. Confira os [testes após a troca de câmera](benchmarks/android-receiver-a8.md).
>
> **Encerre a live antes de mudar o cargo do apresentador.** Na alpha.9, o cliente interrompe a live quando a leitura de acesso falha ou fica pendente por dez segundos. O aviso de mudança ainda pode atrasar. Leia sobre [acesso à live](benchmarks/live-access.md) e [privacidade](SECURITY.md).

A alpha.9 encerra a tela cheia ao receber o aviso de parada. Na alpha.6, feche a tela cheia e a janela flutuante manualmente. Consulte o [teste de interrupção do vídeo](benchmarks/remote-video-stop.md).

Se abrir o seletor de tela com a câmera ligada, a outra pessoa ainda poderá ver sua imagem. **Desligar câmera** interrompe o vídeo e cancela o pedido. **Cancelar pedido de tela** mantém a câmera ligada. Se o seletor bloquear o aplicativo, feche-o pelo sistema. [Entenda os controles](docs/CAMERA.md). Na alpha.5, desligue a câmera antes de pedir a tela se precisar interromper a imagem.

## Interface da alpha.9

O [guia do Rooms](docs/ROOMS.md) explica os filtros, as capas de perfil, a busca e os avisos. No computador, arraste as divisórias para ampliar a conversa. No celular, recolha os controles antes de iniciar a chamada. Acesse o sino para regular o volume ou ativar **Não perturbe**. A prévia abaixo usa duas contas de teste em um servidor descartável.

[![Conversa no desktop com o painel de perfil aberto](branding/rooms-desktop.jpg)](branding/rooms-desktop.jpg)

[Conversa no celular](branding/rooms-mobile.jpg) · [Preferências](branding/rooms-preferences.jpg)

## Conversar com alguém

1. Em cada dispositivo, abra o cliente e escolha **Entrar como convidado** e **Criar acesso temporário**. Salve um nome. Seu identificador @guest_… aparece no rodapé da barra lateral. No celular, toque na seta **Salas** para vê-lo. O cadastro de convidados tem limite de 24 por dia UTC para todo o projeto. A conta se perde ao sair ou apagar os dados. O cadastro por email está restrito.
2. Compartilhe seu identificador por um canal de confiança. Em **Pessoas**, digite o identificador do amigo e toque em **Adicionar**. A outra pessoa toca em **Aceitar**. Ambos abrem **Conversar**.
3. Para conversar em grupo, escolha **Nova sala**. Em **Pessoas da sala**, convide um amigo. A outra pessoa abre **Pessoas** e seleciona **Entrar na sala**. Na conversa, abra **Configurar áudio** para [testar o microfone](docs/AUDIO.md) por até 15 segundos. Entre por voz em cada cliente. Confirme se os dois se ouvem antes de ligar o vídeo. Se o aparelho tiver mais de uma lente, você pode [trocar de câmera](docs/CAMERA.md) durante a chamada. Você pode escolher a qualidade ou ocultar a prévia. A câmera continua ligada com a prévia oculta. Uma conexão direta pode expor o endereço IP da rede ao outro participante.
4. Abra **Sessions** para sugerir um link do YouTube ou Spotify. A fila agrupa as sugestões das mensagens carregadas e conta cada pessoa uma vez por link. **Também sugerir no chat** publica o link na conversa. Cada pessoa abre o conteúdo no serviço de origem. Não há download, retransmissão nem sincronização do player. No Android, abrir outro aplicativo pode encerrar sua chamada.

O convidado pode criar uma sala privada e um grupo, entrar em salas por convite e assistir a lives. Há limitações para criar comunidades, salas de música, iniciar live e moderar. Veja [regras dos convidados](server/GUESTS.md). Algumas redes exigem TURN, indisponível neste piloto.

## Instalação e integridade

Baixe o [instalador Windows x64](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.9/Blackwire-Windows-x64.exe) ou o [APK de teste](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.9/Blackwire-Android-universal-test.apk). Os dois arquivos passaram na [verificação pública](https://github.com/luckadev/blackwire/actions/runs/52195015308). Confira o [SHA256SUMS da alpha.9](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.9/SHA256SUMS). Os hashes ajudam a detectar arquivos alterados. Não substituem uma assinatura reconhecida.

* **Windows x64** usa instalador por usuário e requer WebView2. Feche o aplicativo antes de instalar. O instalador usa a mesma pasta das avaliações anteriores. O EXE não tem assinatura Authenticode. O sistema pode exibir avisos. [Detalhes do cliente](apps/desktop/README.md).
* **Android 11 ou superior** usa APK universal com código DEX, compatível com ARM64. O ícone **BLACKWIRE A9** identifica a nova instalação. Ela usa uma chave de teste descartável e um pacote separado das oito avaliações anteriores. As sessões antigas continuam nos aplicativos anteriores. Se precisar dessas contas de convidado, preserve as instalações, os dados e as sessões. [Detalhes do APK](apps/android/README.md).

Antes de testar a chamada, consulte o [roteiro para duas pessoas](docs/QA.md).

Não use o piloto para dados confidenciais. O servidor consegue acessar o histórico. Na [projeção experimental do Android](docs/ANDROID-SCREEN.md), cada transmissão exige confirmação no aplicativo e no seletor do sistema. A tela inteira pode mostrar notificações. Mantenha o BLACKWIRE visível e use a barra de parada quando terminar. Não há envio de áudio do sistema, relay TURN de produção, notificações em segundo plano ou atualização silenciosa.

## Controles de vídeo

Na alpha.9, quem recebe pode [pausar o vídeo de uma pessoa](benchmarks/receiver-video.md) e continuar ouvindo a conversa. O controle também funciona para quem assiste a uma live. Com um cliente antigo, a imagem fica oculta aqui e o envio pode continuar. Com dois clientes atualizados, também é possível [limitar a 12 fps o vídeo de uma pessoa](benchmarks/receive-rate.md). A escolha vale para a câmera e o compartilhamento de tela que você recebe.

## Engenharia

* [Arquitetura](docs/ARCHITECTURE.md), [ameaças e privacidade](SECURITY.md), [revisão de acesso](docs/ACCESS-REVIEW.md), [franquias](docs/COSTS.md) e [matriz comparativa](research/alternatives.md).
* [Inspeção com REA](research/reverse-engineering/002-bundle.md), [teste de chamada no Android](docs/ANDROID-CALL.md), [roteiro manual](docs/QA.md), [compilação e distribuição](docs/RELEASING.md).
* [Contribuir](CONTRIBUTING.md), [licença](LICENSE), [marca](branding/GUIDE.md) e [skill de retomada](.agents/skills/blackwire/SKILL.md).
