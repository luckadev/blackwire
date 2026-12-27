# BLACKWIRE Rooms v0.1.0-alpha.5

[Pré-release de avaliação](https://github.com/luckadev/blackwire/releases/tag/v0.1.0-alpha.5) · [Código dos pacotes](https://github.com/luckadev/blackwire/tree/d018804076d66c223086baf833d34c11ccf32c80) · [Publicação](https://github.com/luckadev/blackwire/actions/runs/52153289938) · [Roteiro para duas pessoas](../docs/QA.md)

Use a alpha.5 nos dois aparelhos. Ela corrige uma falha que podia manter o espectador conectado depois da retirada do cargo do apresentador quando a consulta de presença falhava. A nova lista de membros ainda precisa chegar. **Encerre a live antes de mudar cargos.** Não use a avaliação para conversas confidenciais.

Feche o programa antes de atualizar o Windows. O instalador usa a mesma pasta e não tem assinatura Authenticode reconhecida. No Android, procure **BLACKWIRE A5**. A instalação é separada. Se você depende de uma conta de convidado antiga, mantenha o aplicativo e os dados dela. Sair da conta de convidado perde o acesso.

## Arquivos publicados

| Arquivo | Bytes | SHA-256 |
|---|---:|---|
| [Blackwire-Android-universal-test.apk](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.5/Blackwire-Android-universal-test.apk) | 107.346 | `67eea81d7d94d251875c960199bd03ad936e0abba3806c22420ca98da9f58759` |
| [Blackwire-Windows-x64.exe](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.5/Blackwire-Windows-x64.exe) | 37.591.999 | `1c5bb1b36d23bd881a74c2f5fc2b0eed15ef06c7c854b41b64f90f05c9d8ca5f` |
| [CHANGELOG.md](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.5/CHANGELOG.md) | 5.452 | `03c1478afc5cceb99622b0031d940b6650e4011cf738b206b656b8b78d40d69a` |
| [LICENSE.txt](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.5/LICENSE.txt) | 1.079 | `9aac4d9e9fcb862e31d22ae65259b267200efceae51c1845ac3e517800eeb81e` |
| [NOTICES.txt](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.5/NOTICES.txt) | 10.572 | `eea2be6e4bb0216af262bcebba7ba5d6f22de57ba705d9b3162036548bbe83a1` |
| [SBOM.cdx.json](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.5/SBOM.cdx.json) | 15.358 | `98f74944ec627f98a954709145149de45f0ed6120e36f1c7783f761f7a37f249` |
| [SHA256SUMS](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.5/SHA256SUMS) | 510 | `3fc8652ac09ad445dc47827606ebc4a27897166cca7f5d52def48670f3074f90` |

A [verificação independente](https://github.com/luckadev/blackwire/actions/runs/52154172897/job/161271865294) baixou os sete arquivos sem credenciais e comparou seus tamanhos e hashes com os metadados do GitHub. A tag e a pré-release apontam para `d018804076d66c223086baf833d34c11ccf32c80`. O manifesto cobre seis arquivos. A última linha mostra o hash do próprio manifesto. O inventário CycloneDX inclui os dois pacotes e a dependência do WebView2.

O APK usa `io.github.luckadev.blackwire.alpha5.test`, versão 0.1.0-alpha.5 e versionCode 5. A assinatura de teste v3 e o alinhamento foram conferidos. O SHA-256 do certificado descartável é `4d780c22282e5b05c374f5e318d96c5476fe1cf45a9331d7a0b942db47fbfb02`. O JavaScript e os avisos de licença do APK coincidem com os arquivos conferidos no Actions.

## Verificações antes da publicação

* [Dependências e 36 testes unitários](https://github.com/luckadev/blackwire/actions/runs/52153289938/job/161269089553). O npm não apontou vulnerabilidades conhecidas no conjunto examinado. O resultado não substitui uma auditoria externa.
* [Comunicação e acesso](https://github.com/luckadev/blackwire/actions/runs/52153289938/job/161269089500). Duas contas autenticadas trocaram mensagens e recuperaram histórico. Sessions contou duas pessoas por link após reconexão, sem publicar uma duplicata. Três navegadores trocaram voz em seis direções. A remoção de um participante deixou os dois restantes conectados. O teste de live exercitou um espectador e um apresentador. O espectador encerrou a conexão revogada mesmo com falha HTTP 503 na presença.
* [Perfis e reprodução](media-controls.md). A câmera virtual passou de 480 × 270 a 12 fps para 320 × 180 a 10 fps. O cliente parou a tela durante um ajuste pendente. Com 18.773 ms de perda emulada, a nova negociação começou antes de a rede voltar. Os dois clientes voltaram a receber em 1.253 ms após a liberação do tráfego. Cada um registrou mais 40 quadros e 96.000 amostras.
* [WebView2 no Windows Server](https://github.com/luckadev/blackwire/actions/runs/52153289938/job/161269089479). O receptor processou 112.800 amostras antes do primeiro quadro, respeitou o mudo e retomou a reprodução. O [instalador](https://github.com/luckadev/blackwire/actions/runs/52153289938/job/161269089492) foi instalado, iniciado e removido em um segundo ambiente.
* [Pacote Android](https://github.com/luckadev/blackwire/actions/runs/52153289938/job/161269089405). O emulador Android 15 manteve os cinco APKs de teste instalados ao mesmo tempo e abriu o novo cliente.
* [Inspeção REA](https://github.com/luckadev/blackwire/actions/runs/52153289938/job/161269088986). O processo sem rede analisou o JavaScript próprio empacotado, com 283.756 bytes e 76.674 nós de sintaxe. O SHA-256 de `dist/app.js` foi `7becccc4382e140a5a32353414a131c99c6fd797007705af671c5261d553217a`. Nenhum arquivo omitido ou erro de análise. A inspeção estática não abrange todo o código nativo.
* [Chamada Android e Chromium](https://github.com/luckadev/blackwire/actions/runs/52153289938/job/161269089432). O emulador aceitou o perfil Economia com a câmera ativa. Com a prévia oculta, o Chromium decodificou mais 34 quadros e o Android mais 69. Os dois receberam sinal de áudio. Antes do ajuste, as janelas de comparação registraram 3 e 17 congelamentos de vídeo no Android. Na segunda, a saída de voz não pôde ser confirmada pela posição do reprodutor. O maior desvio do relógio em um intervalo foi de 3.757,3 ms. Leia os [controles de tempo e de carga](camera-timing.md).

## Instalação dos arquivos públicos

O [primeiro teste de atualização](https://github.com/luckadev/blackwire/actions/runs/52154273520/job/161272192931) errou ao considerar exclusivos da nova versão os dois indicadores de voz já presentes na alpha.4. O teste parou antes de solicitar o cadastro. O [segundo ensaio](https://github.com/luckadev/blackwire/actions/runs/52154410083/job/161272631075) comparou os mesmos EXEs com os respectivos hashes, verificou os indicadores de voz em ambos e identificou os controles novos somente na alpha.5. O Windows Server instalou a alpha.4 e criou uma conta sintética. A atualização na mesma pasta preservou a sessão e o identificador. O cliente permaneceu desconectado após sair e abrir de novo. A desinstalação removeu o aplicativo e o registro do instalador.

O [verificador reutilizável](https://github.com/luckadev/blackwire/actions/runs/52154355789/job/161272457853) conferiu novamente os downloads públicos, o hash fixado do manifesto, o JavaScript e o certificado do APK sem credenciais do GitHub.

O [APK público e o Chromium](https://github.com/luckadev/blackwire/actions/runs/52154271309/job/161272185281) usaram duas contas de teste no serviço hospedado. O verificador comparou o APK com o SHA-256 publicado, conferiu a assinatura e comparou o JavaScript e o HTML com o código compilado na nuvem. O aplicativo em Android 15 emulado aceitou o pedido de amizade. Os clientes trocaram mensagens nos dois sentidos. Após reiniciar o aplicativo, o Android recuperou o acesso de convidado e as duas mensagens. O teste encerrou os acessos sem solicitar microfone ou câmera.

## Limites

A chamada Android usou um aplicativo de laboratório, microfones e câmeras virtuais e um relay temporário. O teste de áudio do Windows usou o módulo de mídia no host WebView2 de laboratório. A troca de mensagens com o APK público e a atualização dos EXEs públicos usaram o serviço hospedado. Ainda falta testar uma ligação entre o EXE e o APK em aparelhos físicos e confirmar a escuta nos dois sentidos. Também faltam testar o seletor real de janela, a troca de rede e as rotas de áudio. O Android não compartilha a tela. O projeto não oferece áudio do sistema, TURN público, SFU ou reprodução musical integrada. Veja o [estado do projeto](../docs/DEVELOPMENT_STATE.md).

O custo adicional obrigatório permanece em R$ 0 nas condições do piloto. Confira a [medição de consumo](../docs/COSTS.md) antes de ampliar o uso.
