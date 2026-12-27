# BLACKWIRE Rooms v0.1.0-alpha.2

[Pré-release](https://github.com/luckadev/blackwire/releases/tag/v0.1.0-alpha.2) · [Código publicado](https://github.com/luckadev/blackwire/tree/050e6a4d19933bcbe30f0c3f6fc1f2f30a70e449) · [Sete jobs de publicação](https://github.com/luckadev/blackwire/actions/runs/52065129340) · [Roteiro para duas pessoas](../docs/QA.md)

> [!WARNING]
> Nas versões alpha.1 e alpha.2, uma chamada só de voz pode ficar sem som, mesmo quando aparece como conectada. O [teste de reprodução](https://github.com/luckadev/blackwire/actions/runs/52071824324/job/161008189442) detectou que o reprodutor aguardava o primeiro quadro da câmera. Pacotes recebidos não comprovam que o som foi reproduzido. Evite depender dessas versões para chamadas.

## Downloads verificados

| Arquivo | Bytes | SHA-256 |
|---|---:|---|
| [Blackwire-Windows-x64.exe](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.2/Blackwire-Windows-x64.exe) | 37.629.830 | `c97f71c46a6aa04bae4ffe78772107aee18677c422c82c7cf38d2cb3d0237726` |
| [Blackwire-Android-universal-test.apk](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.2/Blackwire-Android-universal-test.apk) | 103.250 | `09501561df3260858c335a54123973c18b1f697b66a593a8cc85b5d32910b6c0` |

O [verificador](https://github.com/luckadev/blackwire/blob/67e3630932aafd169ad31bc406d615d127c192a7/.github/workflows/verify-downloads.yml) baixou os sete arquivos do Releases sem credenciais em um runner Ubuntu. O [resultado](https://github.com/luckadev/blackwire/actions/runs/52065899455/job/160989329064) confirmou os hashes do EXE, do APK, da licença, dos avisos, do histórico e do SBOM. O SHA-256 do próprio [SHA256SUMS](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.2/SHA256SUMS) foi `d7507311d7f8dfd426081414d0aba22add2e105841bddb91c0f396eaa1fa6faa`. O verificador também conferiu os dois binários no inventário CycloneDX e os avisos no APK.

O pacote Android `io.github.luckadev.blackwire.alpha2.test`, versionCode 2, passou na verificação de alinhamento e assinatura v3. A impressão SHA-256 do certificado é `7d1baa1d64e8cf042693be46719667fd39143060c3868f9ceb08ea202bed409d`. A chave de avaliação foi emitida por dois dias e é descartável. O EXE não tem assinatura Authenticode. Os hashes permitem comparar os arquivos com os que foram publicados. Não comprovam a identidade do editor.

## Testes com os instaladores

* **Windows** · O [teste de publicação](https://github.com/luckadev/blackwire/actions/runs/52065129340/job/160986977042) instalou o cliente, abriu o login em contexto seguro e removeu o aplicativo. Em outro [teste com os dois EXEs públicos](https://github.com/luckadev/blackwire/actions/runs/52066286201/job/160990521993), o runner Windows Server 2025 recusou o primeiro pedido de criação de convidado e aceitou o segundo. Fechou o aplicativo normalmente, instalou a alpha.2 sobre a alpha.1 e verificou a versão no registro e na DLL, o JavaScript instalado e o mesmo perfil online. A conta permaneceu desconectada após sair e abrir de novo. O teste confirmou a remoção do aplicativo e do registro de desinstalação. O perfil WebView2 pode permanecer.
* **Android** · O [emulador Android 15 x86_64](https://github.com/luckadev/blackwire/actions/runs/52065129340/job/160986977026) listou os dois pacotes juntos. A atividade da alpha.2 abriu em 2.761 ms segundo o TotalTime do Android em uma inicialização. O login apareceu sem permissão prévia de microfone ou câmera. Essa medida não inclui autenticação.
* **Isolamento** · No [teste com os dois APKs públicos](https://github.com/luckadev/blackwire/actions/runs/52065981530/job/160989598823), a alpha.1 criou um convidado antes da instalação da alpha.2. A nova instalação pediu consentimento e criou um segundo convidado. Cada aplicativo recuperou o próprio perfil após reiniciar. Os dois usuários fizeram amizade, trocaram mensagens pelo serviço hospedado, desfizeram a amizade e saíram. O teste alternou os processos no mesmo emulador e verificou as mensagens após reabrir os aplicativos. Não mediu entrega simultânea, chamada entre aparelhos nem qualidade de áudio.

## Comunicação no ambiente descartável

A [suíte da publicação](https://github.com/luckadev/blackwire/actions/runs/52065129340/job/160986977044) usou dois processos Chromium, Auth, Postgres e Realtime. As entradas de câmera, microfone, saída e tela eram virtuais. Os clientes negociaram conexões WebRTC e transmitiram pacotes reais. Os [18 testes unitários](https://github.com/luckadev/blackwire/actions/runs/52065129340/job/160986977185) passaram e a auditoria npm não reportou vulnerabilidades nessa execução.

| Cenário | Resultado observado |
|---|---|
| Mensagens | Oito intervalos do envio pela interface até a observação no outro cliente, em ordem crescente, foram 99, 142, 153, 246, 847, 848, 853 e 869 ms. Houve recuperação do histórico após interrupção. |
| Convite durante a chamada | Após aceitar e entrar por voz, os receptores receberam 50 e 51 pacotes em cerca de 1,01 s, com energia positiva. A remoção do convidado fechou a conexão e o servidor rejeitou nova sinalização. |
| Teste do microfone | O cliente mediu sinal local sem enviar sinalização. A captura parou no cancelamento, ao fechar o painel e quando a permissão chegou depois do cancelamento. |
| Voz | Os navegadores registraram 39.360 e 43.680 amostras em 2.160 ms incluindo a entrada e o intervalo de coleta. A troca de microfone encerrou a faixa anterior e manteve o mudo. O teste selecionou uma saída virtual e voltou à padrão. O nível RMS recebido foi a zero no mudo e voltou a 0,508 ao reativar. |
| Perda curta | Os contadores de pacotes e bytes não avançaram por 2,5 s. Após remover a perda emulada, o teste detectou novos pacotes nos dois lados após 83 ms. |
| Perda prolongada | Após 6.166 ms, os dois caminhos ICE estavam desconectados. Cada navegador substituiu uma conexão. Após 18.777 ms de perda emulada, o teste confirmou áudio e vídeo nas duas pontas em 1.254 ms a partir da liberação do tráfego. Foram 39 e 40 quadros decodificados e 96.000 amostras por receptor. |
| Vídeo, tela e live | Foram 18 e 14 quadros de câmera na chamada bidirecional. Depois da mudança para tela, 30 quadros. Na live de um emissor para um espectador, o espectador registrou 10 quadros e 32.160 amostras sem enviar mídia. |
| Social e permissões | Cadastro, login, amizade, grupo, comunidade, alteração de papel, bloqueio e fila de referências em Sessions. O teste não reproduz conteúdo dos provedores. |

As medidas são amostras de CI. Não estimam latência de uma conversa na internet, desempenho no Galaxy S24 FE, troca real de rede ou escuta humana. As execuções de instalação não usaram sensores físicos. A [inspeção estática](../research/reverse-engineering/002-bundle.md) e os testes de acesso não constituem auditoria externa.
