![BLACKWIRE Rooms](branding/banner.svg)

# BLACKWIRE Rooms

Conversas privadas, salas por convite e chamadas WebRTC para grupos pequenos. O projeto é independente, está em avaliação e usa licença MIT para o código próprio. O nome é provisório.

[Versões e downloads](https://github.com/luckadev/blackwire/releases) · [Testes](https://github.com/luckadev/blackwire/actions) · [Medições e hashes](benchmarks/alpha-5.md) · [Estado atual](docs/DEVELOPMENT_STATE.md) · [Limitações](docs/BLOCKERS.md)

> [!IMPORTANT]
> Use a [alpha.5](https://github.com/luckadev/blackwire/releases/tag/v0.1.0-alpha.5) nos dois aparelhos. Se o áudio ou o vídeo pausar, retome a reprodução junto ao nome da pessoa. Veja o [diagnóstico de voz](docs/AUDIO.md).

> [!WARNING]
> **Encerre a live antes de mudar o cargo do apresentador.** Em todas as versões até a alpha.4, a conexão pode continuar ativa se a presença estiver indisponível. Na alpha.5, [uma falha ao consultar os membros](benchmarks/live-access.md) ainda pode deixar o espectador conectado. Evite transmitir conteúdo sensível. Nas avaliações alpha.1 e alpha.2, a chamada de voz também podia [conectar sem reproduzir som](research/reverse-engineering/003-voice-playback.md). [Segurança e privacidade](SECURITY.md).

> [!CAUTION]
> Na alpha.5, a câmera pode continuar transmitindo durante o pedido de tela. Para interromper a imagem, desligue a câmera antes de abrir o seletor. Se o seletor já estiver aberto, cancele pelo sistema e volte ao aplicativo. Consulte os [controles da alpha.6](docs/CAMERA.md).

O código da alpha.6 permite cancelar o pedido de tela ou interromper a imagem durante a espera. A live para quando a consulta de acesso falha. Se a confirmação de entrada ficar pendente, o cliente desliga câmera e microfone após 15 segundos de espera pelo servidor. Consulte [o histórico](CHANGELOG.md). A versão publicada aparece na [página de downloads](https://github.com/luckadev/blackwire/releases).

## Conversar com alguém

1. Em cada dispositivo, abra o cliente e escolha **Entrar como convidado** e **Criar acesso temporário**. Salve um nome. Seu identificador @guest_… aparece no rodapé da barra lateral. No celular, toque em **Salas** para vê-lo. O cadastro de convidados tem limite de 24 por dia UTC para todo o projeto. A conta se perde ao sair ou apagar os dados. O cadastro por email está restrito.
2. Compartilhe seu identificador por um canal de confiança. Em **Pessoas**, digite o identificador do amigo e toque em **Adicionar**. A outra pessoa toca em **Aceitar**. Ambos abrem **Conversar**.
3. Para conversar em grupo, escolha **Nova sala**. Em **Pessoas da sala**, convide um amigo. A outra pessoa abre **Pessoas** e seleciona **Entrar na sala**. Na conversa, abra **Configurar áudio** para [testar o microfone](docs/AUDIO.md) por até 15 segundos. Entre por voz em cada cliente. Confirme se os dois se ouvem antes de ligar o vídeo. Se o aparelho tiver mais de uma lente, você pode [trocar de câmera](docs/CAMERA.md) durante a chamada. Na alpha.5, você pode escolher a qualidade ou ocultar a prévia. A câmera continua ligada com a prévia oculta. Uma conexão direta pode expor o endereço IP da rede ao outro participante.
4. Abra **Sessions** para sugerir um link do YouTube ou Spotify. Na alpha.5, a fila agrupa as sugestões das mensagens carregadas e conta cada pessoa uma vez por link. **Também sugerir no chat** publica o link na conversa. Cada pessoa abre o conteúdo no serviço de origem. Não há download, retransmissão nem sincronização do player. No Android, abrir outro aplicativo pode encerrar sua chamada.

O convidado pode criar uma sala privada e um grupo, entrar em salas por convite e assistir a lives. Há limitações para criar comunidades, salas de música, iniciar live e moderar. Veja [regras dos convidados](server/GUESTS.md). Algumas redes exigem TURN, indisponível neste piloto.

## Instalação e integridade

Baixe o [instalador Windows x64](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.5/Blackwire-Windows-x64.exe) ou o [APK de teste](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.5/Blackwire-Android-universal-test.apk). Confira o [SHA256SUMS da alpha.5](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.5/SHA256SUMS). Os hashes ajudam a detectar arquivos alterados. Não substituem uma assinatura reconhecida.

* **Windows x64** usa instalador por usuário e requer WebView2. Feche o aplicativo antes de instalar. O instalador usa a mesma pasta das avaliações anteriores. O EXE não tem assinatura Authenticode. O sistema pode exibir avisos. [Detalhes do cliente](apps/desktop/README.md).
* **Android 11 ou superior** usa APK universal com código DEX, compatível com ARM64. O ícone **BLACKWIRE A5** identifica a nova instalação. Ela usa uma chave de teste descartável e um pacote separado das quatro avaliações anteriores. As sessões antigas continuam nos aplicativos anteriores. Se precisar dessas contas de convidado, preserve as instalações, os dados e as sessões. [Detalhes do APK](apps/android/README.md).

Antes de testar a chamada, consulte o [roteiro para duas pessoas](docs/QA.md).

Não use o piloto para dados confidenciais. O servidor consegue acessar o histórico. A tela no Android, o envio de áudio do sistema, o serviço TURN e as notificações de fundo seguem pendentes. Não há atualização silenciosa.

## Engenharia

* [Arquitetura](docs/ARCHITECTURE.md), [ameaças e privacidade](SECURITY.md), [revisão de acesso](docs/ACCESS-REVIEW.md), [franquias](docs/COSTS.md) e [matriz comparativa](research/alternatives.md).
* [Inspeção com REA](research/reverse-engineering/002-bundle.md), [teste de chamada no Android](docs/ANDROID-CALL.md), [roteiro manual](docs/QA.md), [compilação e distribuição](docs/RELEASING.md).
* [Contribuir](CONTRIBUTING.md), [licença](LICENSE), [marca](branding/GUIDE.md) e [skill de retomada](.agents/skills/blackwire/SKILL.md).
