# BLACKWIRE Rooms 0.1.0-alpha.9

**TESTED** · [Pré-release no GitHub](https://github.com/luckadev/blackwire/releases/tag/v0.1.0-alpha.9). Use a mesma versão nas duas pontas. O ensaio automatizado não substitui a [avaliação em aparelhos físicos](../docs/QA.md).

A [execução de avaliação](https://github.com/luckadev/blackwire/actions/runs/52193391036) compilou os dois clientes no commit [94464b1](https://github.com/luckadev/blackwire/commit/94464b1b198936dfcac648708443f6912efe477e). As nove etapas terminaram com sucesso. O GitHub criou a pré-release depois dos testes e conferiu o destino da tag e os sete anexos. O [teste de acesso público](https://github.com/luckadev/blackwire/actions/runs/52195015308) baixou os arquivos sem credenciais e conferiu SHA-256, tamanho dos instaladores, assinatura de teste do APK, permissões e inventário de componentes.

## Downloads e integridade

| Arquivo | Bytes | SHA-256 |
| --- | ---: | --- |
| [Blackwire-Android-universal-test.apk](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.9/Blackwire-Android-universal-test.apk) | 140114 | `e4e346dda26016e8f94de333c3bee0210eb93e1f4c4501abd3b1cd398722697c` |
| [Blackwire-Windows-x64.exe](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.9/Blackwire-Windows-x64.exe) | 37618621 | `d3426638cc609ca47cb61be2331715d39a5e4162204147579651bb78e47b3467` |
| [CHANGELOG.md](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.9/CHANGELOG.md) | 9032 | `8c2ec4b71671542e4d3c05e143f16aed7e47db0b624591f58b372572ac5eb1c1` |
| [LICENSE.txt](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.9/LICENSE.txt) | 1079 | `9aac4d9e9fcb862e31d22ae65259b267200efceae51c1845ac3e517800eeb81e` |
| [NOTICES.txt](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.9/NOTICES.txt) | 10572 | `eea2be6e4bb0216af262bcebba7ba5d6f22de57ba705d9b3162036548bbe83a1` |
| [SBOM.cdx.json](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.9/SBOM.cdx.json) | 15358 | `d9387e2b794432debcfe0ee6b7f6a71dd70a7a94eb8c96bf7b132b39bc9d78ed` |
| [SHA256SUMS](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.9/SHA256SUMS) | 510 | `eac51b46055a75174ce7cc0de609446ec68c94f8e4bd7ac69b40c1321ad48ea6` |

O EXE x64 não tem assinatura Authenticode reconhecida e usa a mesma pasta das avaliações anteriores. O **BLACKWIRE A9** usa o pacote `io.github.luckadev.blackwire.alpha9.test`, versionCode 10 e chave descartável. A instalação não migra o acesso de convidado. As nove versões puderam coexistir no emulador. Preserve as instalações de que ainda precisar.

Certificado Android de teste, SHA-256 · `8f100db94c16650bb1f727453ddf0d6029ebb25e4cc5fec4f28ae2fd0cb07212`.

JavaScript incluído nos dois pacotes e analisado pelo REA, SHA-256 · `4a7118a8f6f92d4fcd630504e91e55ffd78a80bb481334827727c2852c5e3d77`.

## Resultados

* [49 testes de unidade](https://github.com/luckadev/blackwire/actions/runs/52193391036/job/161398263267) passaram. Nenhum teste foi ignorado. A auditoria do npm não apontou vulnerabilidades conhecidas nas dependências verificadas.
* [Testes entre clientes](https://github.com/luckadev/blackwire/actions/runs/52193391036/job/161398263380) cobriram reconexão, permissões por cargo, comunicação em grupo, áudio, vídeo, tela e lives. O [relatório de interface](rooms-02.md) detalha os oito sons e as dimensões de cada janela.
* No [Windows](https://github.com/luckadev/blackwire/actions/runs/52193391036/job/161398263328), o WebView2 indicou reprodução. A voz continuou após duas recusas de compartilhamento.
* No [Android](https://github.com/luckadev/blackwire/actions/runs/52193391036/job/161398263247), o espectador recebeu a live sem enviar mídia ou conceder acesso a câmera e microfone. A pausa seletiva preservou o áudio. No emulador, três janelas de cerca de 12 segundos registraram 10 congelamentos antes do limite solicitado, 6 com o limite de 12 fps e 13 após a restauração. O tempo acumulado de imagem congelada foi de 4.365 ms, 1.914 ms e 4.534 ms, respectivamente. O ensaio não mede o desempenho em um telefone físico.

Os sensores eram virtuais. Faltam a escuta entre duas pessoas, a avaliação em hardware físico e a assinatura de distribuição permanente. Conexões diretas podem falhar em redes restritivas. O controle para solicitar até 12 fps não garante fluidez. Consulte as [limitações](../docs/BLOCKERS.md).
