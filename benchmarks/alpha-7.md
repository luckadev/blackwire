# BLACKWIRE Rooms 0.1.0-alpha.7

[Pré-release](https://github.com/luckadev/blackwire/releases/tag/v0.1.0-alpha.7) · [Código da versão](https://github.com/luckadev/blackwire/tree/17c50e060f1064e12613a8ffcd84a0e8922ebc5f) · [Publicação](https://github.com/luckadev/blackwire/actions/runs/52170688006) · [Roteiro manual](../docs/QA.md)

**TESTED** · Avaliação em GitHub Actions. Para testar o envio de tela no Android, use **BLACKWIRE A7** com outro cliente da mesma versão. [Leia os cuidados antes de transmitir](../docs/ANDROID-SCREEN.md). A tela inteira pode exibir notificações. A câmera ligada pode continuar enviando imagem enquanto a pessoa escolhe o que mostrar. Não use o piloto para conversas confidenciais.

## Instalação

O EXE x64 exige WebView2. Não tem assinatura Authenticode reconhecida. O Windows pode exibir um aviso. Feche o cliente antes de instalar. O instalador usa a mesma pasta das avaliações anteriores.

O APK requer Android 11 ou posterior. O código DEX universal funciona sem bibliotecas nativas por arquitetura. O identificador `io.github.luckadev.blackwire.alpha7.test` mantém uma instalação separada e tem versionCode 8. A assinatura usa chave descartável. O acesso de convidado permanece na instalação que o criou. Se precisar desse acesso, preserve o aplicativo e seus dados. Não há migração automática.

## Integridade

O [fluxo de publicação](https://github.com/luckadev/blackwire/actions/runs/52170688006/job/161328878690) conferiu a tag, a revisão de origem e os sete arquivos. O [verificador independente](https://github.com/luckadev/blackwire/actions/runs/52172100459/job/161329356486) baixou os arquivos públicos sem credenciais e comparou o manifesto com o valor fixado, incluindo os hashes do inventário e o certificado do APK.

| Arquivo | Bytes | SHA-256 |
|---|---:|---|
| [Blackwire-Windows-x64.exe](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.7/Blackwire-Windows-x64.exe) | 37.610.078 | `9d3aaec8689a52dfbd9a02b5c7c975a8a519a0689d29023bcf11375266687230` |
| [Blackwire-Android-universal-test.apk](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.7/Blackwire-Android-universal-test.apk) | 123.730 | `7456dcce5d7f1bdbf5a174592fdc036d18fffd9a5596cba33929b187bd3eb50b` |
| [SHA256SUMS](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.7/SHA256SUMS) | 510 | `f9116968c865a13ffe562162079d5395d837605d0d755b40e5aeea2e6d0a4086` |
| [SBOM.cdx.json](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.7/SBOM.cdx.json) | 15.358 | `c87d94606dca6de2204f2aeb3c2421186be32a3848fcd1ac28ccea330852b10f` |
| [CHANGELOG.md](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.7/CHANGELOG.md) | 7.236 | `33e8c4f7454aec8694f99ee3ead5fef7242356faf1ff8e058ec4d5bd0f16a5b0` |
| [LICENSE.txt](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.7/LICENSE.txt) | 1.079 | `9aac4d9e9fcb862e31d22ae65259b267200efceae51c1845ac3e517800eeb81e` |
| [NOTICES.txt](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.7/NOTICES.txt) | 10.572 | `eea2be6e4bb0216af262bcebba7ba5d6f22de57ba705d9b3162036548bbe83a1` |

Certificado de avaliação do APK, SHA-256 `d6c62cae3fea046c4f3e0d1a814bc2fe8a6aba13afbe196f2eb3e729f699d2b7`. O hash do JavaScript em ambos os clientes é `11a7ba4b658ba9b28f525a2cad125f3c21325674afc135d66b691912ccdbe300`. O certificado muda entre compilações de avaliação. Os hashes identificam estes arquivos e não comprovam a identidade do editor.

## Provas e limites

* [Servidor e comunicação](https://github.com/luckadev/blackwire/actions/runs/52170688006/job/161326312712) e [testes de código](https://github.com/luckadev/blackwire/actions/runs/52170688006/job/161326312681). Banco, autenticação e Realtime descartáveis. Passaram 36 testes de código. Duas contas autenticadas trocaram mensagens e recuperaram o histórico ao reconectar. O convite durante uma chamada, as permissões da live e a fila colaborativa de links foram exercitados. Após a retirada da perda artificial, os dois clientes observaram novos pacotes de voz em 83 ms. Isso não mede uma mudança de rede real. A live com um apresentador e um espectador entregou oito quadros e 26.880 amostras de áudio ao espectador no intervalo observado. Três navegadores receberam seis fluxos de voz. A remoção de uma pessoa preservou a chamada entre as outras duas.
* [WebView2 no Windows](https://github.com/luckadev/blackwire/actions/runs/52170688006/job/161326312687). O host de teste recebeu áudio e vídeo de outro processo Edge. O desenho enviado era sintético. As duas recusas da captura nativa foram obrigatórias. Consulte os [resultados da parada em tela cheia](remote-video-stop.md).
* [Emulador Android 15 e Chromium](https://github.com/luckadev/blackwire/actions/runs/52170688006/job/161326312616). A recusa no aplicativo e a saída do seletor pelo comando Voltar conservaram o áudio nas conexões originais. As faixas terminaram antes de iniciar a segunda chamada. O botão Início durante uma troca de câmera pendente resultou em desconexão remota observada em 6.116 ms. Nenhuma captura recomeçou ao voltar. O relay privado existiu apenas no laboratório.
* [Projeção real em Android 16 emulado](https://github.com/luckadev/blackwire/actions/runs/52169420128/job/161320780819). O ensaio de tela inteira autorizado foi separado do fluxo de publicação. Um receptor no mesmo servidor recebeu a mudança de cor. A interrupção no sistema encerrou a tela cheia e o serviço, preservando a voz nos dois sentidos. A [confirmação foi desativada](https://github.com/luckadev/blackwire/commit/546f3a5eed2715a70bee6456d916ff2b2da43718). Veja o [escopo da cópia de laboratório](android-projection.md).
* [EXE](https://github.com/luckadev/blackwire/actions/runs/52170688006/job/161326312740) e [APK](https://github.com/luckadev/blackwire/actions/runs/52170688006/job/161326312732). O Android manteve os sete perfis de instalação e reabriu a A6 no mesmo espaço. A A7 começou sem serviço de projeção e sem permissão de câmera ou microfone.
* [Inspeção REA](https://github.com/luckadev/blackwire/actions/runs/52170688006/job/161326312420). O JavaScript próprio empacotado foi analisado sem acesso à rede. Os componentes nativos ficam fora do escopo dessa análise.
* [Instalador público no Windows](https://github.com/luckadev/blackwire/actions/runs/52172138169/job/161329480100) e [APK público no Android](https://github.com/luckadev/blackwire/actions/runs/52172138169/job/161329480369). O EXE foi instalado em um runner Windows limpo. O teste conferiu o hash do JavaScript instalado, abriu e fechou o aviso de perda de acesso de convidado e removeu o cliente. No emulador Android, o APK baixado mostrou o aviso e voltou ao login após o toque em Fechar. Câmera, microfone e projeção continuaram desligados. Nenhum dos dois testes confirmou o cadastro.

## Falhas acompanhadas

Na [primeira execução](https://github.com/luckadev/blackwire/actions/runs/52170424520), o Docker não configurou a rede do banco descartável. Também falhou a verificação conjunta após recusar a captura no aplicativo Android. Nos dois clientes havia áudio e nenhum quadro ou byte de vídeo recebido nos contadores observados. A primeira execução não publicou arquivos. A nova execução usou o mesmo commit e repetiu todas as verificações.

Um [ensaio independente](https://github.com/luckadev/blackwire/actions/runs/52171244894/job/161326619733) encontrou atividade nos contadores de transporte do Android para o Chromium. O emissor não tinha faixa de vídeo. O receptor registrou zero bytes de vídeo e nenhum quadro. A [medição dos dois clientes](https://github.com/luckadev/blackwire/actions/runs/52172126455/job/161329441277) reproduziu a falha e isolou um pacote com 279 bytes de cabeçalho e preenchimento, zero bytes de conteúdo e nenhum quadro codificado ou decodificado. O gerenciador de projeção estava ocioso. O critério anterior considerava a mera presença de um pacote como vídeo. Os registros da primeira falha não detalham esse contador. Veja o [diagnóstico após a recusa](android-projection.md#contadores-após-a-recusa). Os instaladores da alpha.7 não foram substituídos.

A [repetição com os contadores separados](https://github.com/luckadev/blackwire/actions/runs/52172914388/job/161332005760) passou na recusa no aplicativo e no Android. As duas leituras dessa execução mostraram zero pacotes de vídeo. O [teste com os valores observados de 279 bytes](https://github.com/luckadev/blackwire/actions/runs/52173169184/job/161332818265) cobre o caso em que há um pacote sem conteúdo. A [bateria de comunicação](https://github.com/luckadev/blackwire/actions/runs/52173169184/job/161332817828) também passou. Os testes adicionais foram integrados após a publicação.

## Condições do piloto

**EXPERIMENTAL** · Não há medição de voz entre duas pessoas em aparelhos reais. Ainda faltam Windows 11 e Android ARM64, Bluetooth, tela dividida, rotação, uso de bateria, bloqueio de tela e mudança de rede. Uma chamada direta pode falhar sem TURN. Lives foram exercitadas com um apresentador e um espectador. Encerre a transmissão antes de mudar o cargo do apresentador. Sessions compartilha links oficiais e votos. A reprodução fica no provedor de cada pessoa.

Em 2026-12-27 21:13 UTC, a leitura agregada indicou 18 de 24 convidados no dia, 13.252.275 bytes no banco e controle de acesso por linha em 10 de 10 tabelas públicas. Os números não medem consumo mensal da organização. [Custo adicional obrigatório de R$ 0](../docs/COSTS.md). Consulte o [estado atual](../docs/DEVELOPMENT_STATE.md) e os [bloqueios](../docs/BLOCKERS.md).
