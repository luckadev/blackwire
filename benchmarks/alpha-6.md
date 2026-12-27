# BLACKWIRE Rooms v0.1.0-alpha.6

[Avaliação pública](https://github.com/luckadev/blackwire/releases/tag/v0.1.0-alpha.6) · [Código](https://github.com/luckadev/blackwire/tree/440de43f050970e12e8f3bd1ddaa312f43e78e40) · [Publicação](https://github.com/luckadev/blackwire/actions/runs/52157776940) · [Teste com duas pessoas](../docs/QA.md)

Use a alpha.6 nos dois aparelhos. Feche o cliente antes de atualizar o Windows. O instalador usa a mesma pasta e não tem assinatura Authenticode reconhecida. No Android, procure **BLACKWIRE A6**. O APK usa uma chave de teste descartável e tem instalação própria. Mantenha as instalações anteriores se depender de uma conta de convidado nelas. Sair ou apagar os dados da instalação perde o acesso de convidado.

## Mudanças

* [Interrupção de vídeo](capture-stop.md). Ao pedir uma tela, desligar a câmera também cancela o pedido. Cancelar apenas o pedido de tela mantém a câmera como estava. Se o seletor impedir o acesso ao aplicativo, feche-o pelo sistema.
* [Acesso à live](live-access.md). Uma falha na consulta do diretório ou uma espera de 10 segundos pelo lote interrompe a participação local na transmissão. O aplicativo ainda depende da entrega do evento e do processamento da consulta. **Encerre a live antes de mudar cargos**.
* Quando o usuário já respondeu à permissão e o servidor não confirma a entrada na chamada em 15 segundos, o cliente encerra a tentativa e interrompe a mídia local. A resposta tardia não deve religar os sensores. O relógio depende da execução do aplicativo. Não use a avaliação para conversas confidenciais.

## Integridade dos downloads

| Arquivo | Bytes | SHA-256 |
|---|---:|---|
| [Blackwire-Windows-x64.exe](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.6/Blackwire-Windows-x64.exe) | 37.605.350 | `f741b834336f0c6ba3bd72af14575548168e53b598d7013db2a3d99134595fd4` |
| [Blackwire-Android-universal-test.apk](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.6/Blackwire-Android-universal-test.apk) | 107.346 | `26b49775c5b18c578a0c408868fbaaddd848372fb4686794078df23d96ac904f` |
| [SHA256SUMS](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.6/SHA256SUMS) | 510 | `a81aaeb643f31057a44702860ca5466461f72de5b0db30419828cc56b38dbcf1` |
| [CHANGELOG.md](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.6/CHANGELOG.md) | 6.268 | `463d0cebdb0faeb911b6f5c5b0b6f862316f84c0e06275f98046cfffd1b56d67` |
| [LICENSE.txt](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.6/LICENSE.txt) | 1.079 | `9aac4d9e9fcb862e31d22ae65259b267200efceae51c1845ac3e517800eeb81e` |
| [NOTICES.txt](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.6/NOTICES.txt) | 10.572 | `eea2be6e4bb0216af262bcebba7ba5d6f22de57ba705d9b3162036548bbe83a1` |
| [SBOM.cdx.json](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.6/SBOM.cdx.json) | 15.358 | `35c8f6b45c9b2c2fc9b9cdba25d301273179536d4bf1f31a43ca7ef832e5daf1` |

O [verificador de downloads](https://github.com/luckadev/blackwire/actions/runs/52158735602/job/161286412029) recebeu os sete arquivos públicos sem credenciais. Conferiu o manifesto, os hashes, o certificado temporário, o código web do APK, os avisos e as entradas dos dois pacotes no inventário de componentes. Os hashes permitem verificar se os arquivos correspondem a esta publicação. Não substituem uma identidade de assinatura permanente.

* Aplicativo Android `io.github.luckadev.blackwire.alpha6.test`, versionCode 6.
* Certificado de avaliação SHA-256 `d9950efad4c20877c1e5a789a69c099ff572a7c85748a179feabdb04033e2309`.
* JavaScript distribuído SHA-256 `9d6c65ae2287fce77ccc11167f6fa42203ac3bc7997c898034c26ca8ae8b533a`.

## Resultados por ambiente

| Estado | Ensaio | Alcance |
|---|---|---|
| TESTED | [Comunicação e limites de acesso](https://github.com/luckadev/blackwire/actions/runs/52157776940/job/161283406789) | Auth, banco descartável e Realtime. Amizade, sala, mensagens, fila de links e reconexão. Áudio, vídeo, tela virtual e encerramento de pares. Três clientes de voz e seis direções de recepção. Live com um apresentador e um espectador. |
| TESTED | [WebView2](https://github.com/luckadev/blackwire/actions/runs/52157776940/job/161283406642) | Voz sintética em uma cópia de teste do host e duas negativas nativas de tela. Não houve seleção positiva de janela no Windows. |
| TESTED | [Android 15 e Chromium](https://github.com/luckadev/blackwire/actions/runs/52157776940/job/161283406774) | Aplicativo de laboratório com relay privado, câmera virtual e áudio sintético. Verificação de troca de câmera e retorno à tela inicial durante a confirmação de outra troca. |
| TESTED | [Windows x64](https://github.com/luckadev/blackwire/actions/runs/52157776940/job/161283406773) | Instalação no Windows Server 2025, comparação do HTML, JavaScript e avisos, abertura da tela inicial em contexto seguro e remoção. |
| TESTED | [Android](https://github.com/luckadev/blackwire/actions/runs/52157776940/job/161283406693) | Instalação lado a lado de seis avaliações no emulador. A alpha.5 abriu antes e depois da instalação da alpha.6 e manteve o espaço de dados separado. Não houve concessão de câmera ou microfone na abertura. |
| VALIDATED | [Inspeção REA](https://github.com/luckadev/blackwire/actions/runs/52157776940/job/161283406338) | Leitura do JavaScript empacotado e comparação de integridade. Não substitui revisão de segurança externa. |

Na branch de testes, a troca de câmera no Android excedeu o prazo na [primeira execução](https://github.com/luckadev/blackwire/actions/runs/52156919310/job/161280632643) e na [repetição](https://github.com/luckadev/blackwire/actions/runs/52156919310/job/161284044320) com o mesmo código. A execução que gerou os arquivos desta página passou pelas trocas. Os dois clientes permaneceram conectados nas duas falhas. O [diagnóstico posterior](https://github.com/luckadev/blackwire/actions/runs/52158871586/job/161286830438) mostrou que o teste podia parar de procurar a confirmação antes de ela aparecer. Com a confirmação exigida, as duas trocas passaram. Os registros anteriores não identificam a causa de cada espera. Veja a [medição](../docs/ANDROID-CALL.md).

## Ensaios complementares

* O [EXE público](https://github.com/luckadev/blackwire/actions/runs/52158773439/job/161286531606) foi baixado no Windows Server 2025. O teste verificou o hash do instalador antes de executá-lo e o de `web/app.js` antes de abrir o aplicativo. Com o serviço do piloto bloqueado, o cliente exibiu o formulário de login e o aviso sobre a perda de acesso do convidado. O teste acionou **Fechar**, confirmou o retorno ao login e desinstalou o aplicativo. Nenhuma conta foi criada.
* O [ensaio de continuidade no Android](https://github.com/luckadev/blackwire/actions/runs/52158300742/job/161285006490) usou duas cópias com pacotes de laboratório, uma baseada na alpha.5 e outra no [código da candidata](https://github.com/luckadev/blackwire/tree/23d86ba002615826ad69d7cadee8ccf288f4e5ae). A primeira manteve o mesmo convidado após duas reinicializações do aplicativo, inclusive com a segunda instalada. A segunda abriu sem sessão. O banco descartável confirmou uma única conta. Não houve migração de identidade entre aplicativos. As cópias de teste usaram certificados e endereços distintos dos arquivos publicados. Nenhum convidado do piloto foi usado.
* A primeira preparação do ensaio Android parou no [formato de configuração do CLI](https://github.com/luckadev/blackwire/actions/runs/52157709001/job/161283115219). A segunda parou por [falta de uma biblioteca do emulador](https://github.com/luckadev/blackwire/actions/runs/52157861606/job/161283602299). O ajuste do ambiente ocorreu somente no runner do [laboratório](https://github.com/luckadev/blackwire/commit/63c9c858159a37a137cdc33208a483b3826fb340).

## Limites

Os ensaios medem sinal e estatísticas dos reprodutores. Faltam escuta humana, Android ARM64 e Windows 11 em hardware real, Bluetooth, alternância de rede e seleção autorizada de uma janela no Windows. O serviço público usa WebRTC direto sem TURN ou SFU. O Android não transmite a tela. Não há captura de áudio do sistema. Sessions compartilha links oficiais e não toca conteúdo protegido dentro da sala. O envio de email é restrito. O piloto permite 24 novos convidados por dia UTC no total.

O desenvolvimento, a compilação e os testes usaram apenas serviços em nuvem e runners padrão do repositório público, com custo adicional obrigatório de R$ 0. Consulte [custos](../docs/COSTS.md), [segurança](../SECURITY.md) e [estado do projeto](../docs/DEVELOPMENT_STATE.md).
