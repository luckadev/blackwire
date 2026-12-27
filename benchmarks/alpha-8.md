# BLACKWIRE Rooms 0.1.0-alpha.8

[Repositório](https://github.com/luckadev/blackwire) · [Pré-release](https://github.com/luckadev/blackwire/releases/tag/v0.1.0-alpha.8) · [Código da versão](https://github.com/luckadev/blackwire/tree/18197fbe0d2363d5c2356f60cbf0c326f675f037) · [Execução de publicação](https://github.com/luckadev/blackwire/actions/runs/52178500800) · [Roteiro de avaliação](../docs/QA.md)

**Fase 02, IN DEVELOPMENT** · A prioridade é validar a conversa entre duas pessoas em Windows 11 e Android ARM64. Antes de entrar, confira **Microfone ao entrar**. O padrão é **Aberto**. Para preservar o silêncio, escolha **Silenciado** ou **Apertar para falar**. Confira o [guia de áudio](../docs/AUDIO.md). Na alpha.7, manter teclas pressionadas pode voltar a transmitir voz. A correção foi testada na alpha.8.

## Instalação

* **Windows x64** usa WebView2 e o diretório anterior. Feche a janela antes de instalar. O EXE não tem assinatura Authenticode reconhecida.
* **Android 11 ou posterior** usa o ícone **BLACKWIRE A8** e o identificador `io.github.luckadev.blackwire.alpha8.test`, versionCode 9. A chave é descartável. A instalação é separada. Não apague as instalações anteriores se precisar de contas de convidado. O emulador usado nos testes foi x86_64.
* **Tela no Android, EXPERIMENTAL** · Mantenha o aplicativo visível. A tela inteira pode incluir notificações. Desligue a câmera se não quiser transmitir a imagem durante a escolha. O [laboratório de captura autorizada](android-projection.md) usou outra compilação. O teste automático da alpha.8 verifica a recusa da solicitação. Não atribua a este APK uma captura positiva feita em outra versão.
* **Live, EXPERIMENTAL** · Encerre a apresentação antes de mudar o cargo de quem transmite. Leia os [limites de privacidade](../SECURITY.md).

## Arquivos públicos

[Publicação e hashes](https://github.com/luckadev/blackwire/actions/runs/52178500800/job/161353048894) · [Verificação sem credenciais](https://github.com/luckadev/blackwire/actions/runs/52179559937) · [Instalação dos downloads em ambientes descartáveis](https://github.com/luckadev/blackwire/actions/runs/52179635446)

| Arquivo | Bytes | SHA-256 |
| --- | ---: | --- |
| [Blackwire-Android-universal-test.apk](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.8/Blackwire-Android-universal-test.apk) | 123730 | `70fd88f5a30b577121974ac7436ac5b54d8b84caa9014fc41842da9f33ce13ad` |
| [Blackwire-Windows-x64.exe](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.8/Blackwire-Windows-x64.exe) | 37595982 | `3fb1a5670390ebc2479ee26bc51e8d4b52e3217afe261ff14c2a87874ae8bbdc` |
| [CHANGELOG.md](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.8/CHANGELOG.md) | 8118 | `131b4ea018529dc8c1bfc6b164eb9993214301395666904d464d936215320049` |
| [LICENSE.txt](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.8/LICENSE.txt) | 1079 | `9aac4d9e9fcb862e31d22ae65259b267200efceae51c1845ac3e517800eeb81e` |
| [NOTICES.txt](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.8/NOTICES.txt) | 10572 | `eea2be6e4bb0216af262bcebba7ba5d6f22de57ba705d9b3162036548bbe83a1` |
| [SBOM.cdx.json](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.8/SBOM.cdx.json) | 15358 | `acd975ca58ff62f53bf839c8c59a5ecc5265241de6d639ba572fbfa5c45e4267` |
| [SHA256SUMS](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.8/SHA256SUMS) | 510 | `fac3ad9fd0e703f6c867c64527dcee8a8b213280dd21d84f4707d7ff9721303f` |

Certificado de avaliação Android, SHA-256 `d8f25845a155a4e3b99982836d1dcc05ff60026ecd823948d0ccdab52838ae5e`. Identificador do JavaScript no EXE e no APK, SHA-256 `86f3e70327c88983305da02ad495a077576b56f451358df1dec1abbdbc63e754`. Confira o arquivo SHA256SUMS da mesma publicação. O hash registra os bytes desta versão. A assinatura permanente continua pendente.

## Testes e limites

* **TESTED** · [Entrada de voz](voice-entry.md) com registro da falha, correção e nova medição em dois pontos WebRTC na mesma página. O [ensaio com contas separadas](https://github.com/luckadev/blackwire/actions/runs/52175146783/job/161339249332) registrou 42 pacotes, 1,35 segundo de áudio recebido e energia acumulada de aproximadamente 1,06 × 10⁻⁹ na entrada silenciada. Na chamada de vídeo, a energia subiu ao segurar F9 e voltou a cair ao soltar. No grupo, três navegadores receberam seis fluxos de áudio. A remoção de um membro preservou a ligação entre os outros dois.
* **TESTED** · O [ensaio de mídia](https://github.com/luckadev/blackwire/actions/runs/52175754596) passou no WebView2. No Android, a primeira tentativa terminou sem vídeo pronto após a segunda troca de lente. As repetições com a tela original e com a tela reduzida passaram sem mudanças no cliente. A tela original ainda registrou congelamentos. Veja as [medições e a reprovação inicial](android-receiver-a8.md). A [compilação nativa](https://github.com/luckadev/blackwire/actions/runs/52175355539) verificou a instalação simultânea de oito avaliações Android e a reabertura da A7 com a mesma identidade do sistema. O GitHub cancelou o primeiro teste Android quando uma alteração no guia do aplicativo acionou essa nova compilação.
* **TESTED** · O fluxo final repetiu [contratos e dependências](https://github.com/luckadev/blackwire/actions/runs/52178500800/job/161350262539), [mensagens, áudio, vídeo e controle de acesso](https://github.com/luckadev/blackwire/actions/runs/52178500800/job/161350262593), [Android e Chromium](https://github.com/luckadev/blackwire/actions/runs/52178500800/job/161350262519), [reprodução no Windows](https://github.com/luckadev/blackwire/actions/runs/52178500800/job/161350262465), [instalação do EXE](https://github.com/luckadev/blackwire/actions/runs/52178500800/job/161350262488), [assinatura e inicialização do APK](https://github.com/luckadev/blackwire/actions/runs/52178500800/job/161350262447) e [inspeção REA](https://github.com/luckadev/blackwire/actions/runs/52178500800/job/161350262107). O material de entrada foi sintético. As conexões WebRTC transportaram mídia real. O teste de abrir os instaladores públicos e cancelar o cadastro não demonstra comunicação entre esses dois pacotes.
* **BLOCKED** · Ainda faltam escuta humana, teclado e toque em aparelhos de referência, Bluetooth, teste entre redes externas e seleção de janela no Windows. A infraestrutura pública não fornece TURN nem SFU. O relay de laboratório termina com o teste. A assinatura definitiva depende de uma identidade protegida e recuperável.
* **IMPLEMENTED** · Sessions organiza referências e votos. Cada participante abre o conteúdo no provedor. Reprodução sincronizada integrada depende de acesso autorizado.

## Verificação dos instaladores

A [primeira tentativa](https://github.com/luckadev/blackwire/actions/runs/52179565900) foi pulada porque o roteiro ainda exigia o commit da alpha.7. O [roteiro corrigido](https://github.com/luckadev/blackwire/blob/a91b78ccc38acd3517e2b583bfda0fbd9c1d344e/.github/workflows/public-install-a8.yml) manteve a condição de partir do commit publicado, agora da alpha.8. O [Windows](https://github.com/luckadev/blackwire/actions/runs/52179635446/job/161353747042) instalou o arquivo público, conferiu o JavaScript, fechou o aviso de convidado, voltou ao login e removeu o aplicativo. O [Android](https://github.com/luckadev/blackwire/actions/runs/52179635446/job/161353746531) voltou ao login sem criar uma conta, sem permissões dos sensores e sem iniciar projeção.

## Método e orçamento

Três frentes independentes revisaram a interação e a acessibilidade, as regras de captura e a ativação pelo teclado. A revisão adicional identificou a mudança de foco com Espaço e a troca de entrada pendente. A integração seguiu as skills BLACKWIRE, testes, CI/CD, humanizer e REA sobre o código próprio. As referências técnicas e os critérios estão no [ensaio de voz](voice-entry.md).

Os instaladores somam 37719712 bytes. A leitura agregada em 2026-12-27 22:17 UTC registrou 18 de 24 novos convidados no dia, 13260467 bytes no banco e RLS habilitado nas 10 tabelas públicas. Esses números não medem tráfego mensal nem as cotas compartilhadas da organização. Usamos [runners padrão públicos](https://docs.github.com/en/billing/concepts/product-billing/github-actions) e o projeto Supabase Free. Custo adicional obrigatório de R$ 0. Consulte o [orçamento](../docs/COSTS.md).

O próximo teste é uma conversa consentida nos dois sentidos. Confira se o interlocutor ouve a voz somente durante a ação combinada, inclusive ao trocar de microfone. Registre o resultado sem gravar a conversa. Mantenha o [checkpoint](../docs/DEVELOPMENT_STATE.md) em dia.
