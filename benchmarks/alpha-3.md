# BLACKWIRE Rooms v0.1.0-alpha.3

[Prévia de avaliação](https://github.com/luckadev/blackwire/releases/tag/v0.1.0-alpha.3) · [Código dos pacotes](https://github.com/luckadev/blackwire/tree/e11cc0ecee3344f5bf5340904da1344755837daf) · [Execução de publicação](https://github.com/luckadev/blackwire/actions/runs/52143237788) · [Roteiro para duas pessoas](../docs/QA.md)

Use a alpha.3 nas duas pontas para testar chamadas. A [análise da falha](../research/reverse-engineering/003-voice-playback.md) mostrou que os pacotes podiam chegar sem que a reprodução começasse. Agora cada participante remoto tem reprodutores separados de voz e imagem.

## Arquivos públicos

| Arquivo | Bytes | SHA-256 |
|---|---:|---|
| [Windows x64](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.3/Blackwire-Windows-x64.exe) | 37.597.653 | `8c461f4d6f0be9fb89cb0b5aecc6d434faddf197efa52e1ed52cdaf71dda9449` |
| [Android universal de teste](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.3/Blackwire-Android-universal-test.apk) | 103.250 | `61a2639121143ae23a083996924911f9f3c13a02f47126d735684a240f09600f` |

O [verificador independente](https://github.com/luckadev/blackwire/actions/runs/52144353281/job/161240360770) baixou os sete anexos sem credenciais, validou o [manifesto](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.3/SHA256SUMS) e comparou os hashes dos dois instaladores com o [inventário CycloneDX](https://github.com/luckadev/blackwire/releases/download/v0.1.0-alpha.3/SBOM.cdx.json). A conferência incluiu alinhamento, assinatura, identidade do APK e os avisos de licença. SHA-256 do próprio manifesto `2562a614772ddb43649c0e3903f756d51dd8a6371a02fc4f4af9f452f7bd39fa`. A cadeia de conferência ajuda a detectar divergências e não garante a identidade do editor.

O [job REA](https://github.com/luckadev/blackwire/actions/runs/52143237788/job/161236944785) analisou 275.236 bytes em dist/app.js. O verificador comparou o SHA-256 com assets/app.js no APK. Resultado `131634861d9e5159dccaa93dff84862f184ce464c3aedcfdd9c759b8c443f40e`. A verificação estrutural do arquivo não substitui uma auditoria de segurança.

## Clientes

* **Windows** · O [ensaio de instalação](https://github.com/luckadev/blackwire/actions/runs/52143237788/job/161236945157) usa Windows Server 2025 x64, WebView2 e um instalador por usuário sem Authenticode. O Windows pode mostrar um aviso. Feche o aplicativo antes de instalar na mesma pasta. No [teste com os dois EXEs públicos](https://github.com/luckadev/blackwire/actions/runs/52144518934/job/161240885553), a alpha.3 substituiu a alpha.2 no mesmo diretório. O runner confirmou a versão da DLL e do registro, o SHA-256 do JavaScript instalado e o mesmo perfil de convidado online. O aplicativo continuou desconectado após a saída e o reinício. A remoção apagou o programa e a entrada do desinstalador. Dados da WebView podem permanecer.
* **Android** · O [ensaio de instalação](https://github.com/luckadev/blackwire/actions/runs/52143237788/job/161236945120) confirmou que as três avaliações coexistem no Android 15 x86_64. A atividade da nova versão abriu em 2.568 ms em uma execução, segundo TotalTime do Android. O cliente exibiu o login em contexto seguro com WebRTC, sem permissão prévia de câmera ou microfone. Não há promessa de tempo de inicialização em outro dispositivo.
* **Assinatura de teste** · O APK usa o identificador `io.github.luckadev.blackwire.alpha3.test`, versionCode 3, nome BLACKWIRE A3 e certificado com impressão SHA-256 `8535fe138e2c0aa294c50ceb80afac47035f81826b906405916c24e6dbf67a55`. A chave é descartável. Uma instalação anterior continua com sua própria sessão. Preserve os dados de cada instalação que ainda usa.

## Reprodução no Windows

No [teste do WebView2](https://github.com/luckadev/blackwire/actions/runs/52143237788/job/161236945135), o receptor avançou 2.299 ms antes do vídeo, com 109.920 amostras e RMS de 0,15025. Quando o transmissor silenciou, o relógio continuou e o RMS caiu a zero. Após a retomada, chegou a 0,15218. O receptor decodificou 23 quadros e continuou a reproduzir áudio depois que o vídeo parou. O indicador nativo de reprodução foi verificado. O [procedimento](../docs/WINDOWS-AUDIO.md) usa uma cópia de teste e um processo Edge separado. Não houve pedido de microfone, câmera ou tela no receptor.

## Chamada entre Android e Chromium

O [ensaio](https://github.com/luckadev/blackwire/actions/runs/52143237788/job/161236945145) usou duas contas e uma instância descartável com autenticação, banco e Realtime. As ações de amizade, duas mensagens, sala privada e convite passaram pela interface. A primeira tentativa de usar o microfone foi recusada no sistema. O cliente precisou voltar ao repouso sem permissões ou par ativo. A segunda tentativa liberou apenas o microfone. O vídeo exigiu nova autorização.

| Etapa | Chromium recebe do Android | Android recebe do Chromium |
|---|---:|---:|
| Voz antes do vídeo | 2.872 ms · 0,44572 | 2.528 ms · 0,52283 |
| Mudo no Android | 2.543 ms · 0,000031 | 2.415 ms · 0,47658 |
| Retomada | 2.598 ms · 0,21664 | 2.544 ms · 0,48954 |
| Vídeo | 4.469 ms · 0,26601 · 33 quadros | 2.372 ms · 0,50836 · 16 quadros |
| Após trocar a câmera | 3.361 ms · 0,21120 · 16 quadros | 2.739 ms · 0,50359 · 1 quadro |

Cada célula traz milissegundos de avanço do reprodutor, RMS do áudio recebido e, se aplicável, novos quadros decodificados no intervalo. As janelas de amostragem variam. As medições comprovam transporte e reprodução no software com sinais sintéticos. Os aparelhos não compartilharam um microfone físico. O relay existe apenas na rede interna do runner e os instaladores usam conexão direta.

Na última janela, o Android decodificou apenas um quadro novo. O teste exige progresso e não estabelece uma taxa mínima confortável para vídeo. A fluidez após a troca merece nova medição. No [ensaio complementar Android 16](../docs/ANDROID-CALL.md), mudar a placa de som virtual fez a diferença entre áudio quase silencioso e sinal nos dois sentidos.

### Continuidade após a troca de câmera

Em uma [repetição de maior duração](https://github.com/luckadev/blackwire/actions/runs/52144932766/job/161242221854) com Android 15 e Chromium, o [teste de apresentação](https://github.com/luckadev/blackwire/blob/0a8047d6cf580d59d66bdb00c7a0ae8d054b0047/qa/android-call/run.mjs) observou os callbacks de vídeo depois da primeira janela de amostragem após a troca. Nenhum quadro foi gravado.

| Receptor | Duração observada | Quadros decodificados | Callbacks de vídeo observados | Maior intervalo na observação |
|---|---:|---:|---:|---:|
| Chromium | 13.043 ms | 92 | 85 | 667 ms |
| Android 15 | 13.108 ms | 212 | 99 | 717 ms |

As contagens de decodificação são somas de quatro intervalos. **Correção de interpretação.** O teste contou chamadas a requestVideoFrameCallback. O navegador pode enviar vários quadros para composição antes de executar outra chamada. Para contar esses quadros, a [especificação](https://wicg.github.io/video-rvfc/#dom-videoframecallbackmetadata-presentedframes) define o contador presentedFrames, ausente neste ensaio. A maior lacuna inclui as bordas da coleta e atrasos da thread principal. Esses números não comprovam um congelamento da imagem nem representam uma taxa de quadros. Não mede o tempo entre o toque para trocar a câmera e o primeiro quadro da nova lente.

Os dois lados receberam áudio com energia nas quatro leituras. No Android, o relógio do reprodutor avançou 1.863, 2.066, 6.148 e 2.110 ms em janelas de aproximadamente três segundos. O salto do terceiro intervalo requer investigação de temporização e sincronismo com vídeo. A medição não permite diagnosticar sozinha uma interrupção audível.

## Mensagens, grupo e recuperação

No [teste de comunicação](https://github.com/luckadev/blackwire/actions/runs/52143237788/job/161236945127), oito entregas pela interface levaram 94, 144, 244, 256, 843, 851, 852 e 855 ms. A mediana foi 549,5 ms entre ações no mesmo runner. A amostra curta não descreve o tempo típico na internet. A suíte também verificou contas, convite durante uma chamada, grupo, comunidade, revogação de papéis, bloqueio e fila de referências de Sessions.

* **Voz em grupo** · Três navegadores receberam seis fluxos. A remoção de um participante encerrou os pares afetados em 947 ms a partir do clique. A outra conexão continuou nas duas direções.
* **Interrupção** · Após 18.798 ms de perda emulada, o teste detectou a retomada nos dois receptores em 1.254 ms, com substituição dos dois pares locais. Isso não comprova troca de rede móvel.
* **Tela e live** · O receptor decodificou 30 novos quadros após a troca para uma fonte de tela sintética. A live de um apresentador para um espectador registrou 29.760 amostras e nove quadros na medição de recepção. A escolha real de janelas, o áudio do sistema e a transmissão de tela Android continuam fora desse resultado.
* **Verificações automáticas** · [23 testes unitários, lint, tipos e auditoria npm](https://github.com/luckadev/blackwire/actions/runs/52143237788/job/161236945199) passaram. O npm não apontou vulnerabilidades nessa execução. O aviso de fim de suporte do ESLint 9 requer uma migração separada.

## Piloto hospedado

O [teste com o APK público e o Chromium](https://github.com/luckadev/blackwire/actions/runs/52144535296/job/161240937990) conferiu a assinatura do APK e seu hash antes da instalação no emulador Android 15. Também comparou os arquivos app.js e index.html com os do cliente de navegador gerado a partir do mesmo código. O aplicativo abriu e cancelou o aviso de acesso temporário antes do consentimento. O piloto criou dois convidados independentes, aceitou a amizade, enviou uma mensagem do Chromium ao Android e recebeu a resposta no Chromium. Após o reinício do APK, a sessão e as duas mensagens reapareceram. As sessões foram encerradas. O APK continuou sem permissão de microfone ou câmera. Esse teste usou o serviço hospedado e verificou texto. A chamada de mídia foi testada separadamente no laboratório.

O novo ensaio Windows consumiu uma vaga. O piloto Android e Chromium consumiu mais duas. A consulta agregada ao fim dos testes indicou 12 novos convidados no dia, metade da cota interna.

Os testes hospedados usam convidados sintéticos e consomem a cota do piloto. Os ensaios de mídia em ambiente descartável não usam essa cota. Não foram registrados áudio, câmera ou conteúdo de mensagens nos relatórios. O [roteiro com pessoas e equipamentos físicos](../docs/QA.md) permanece pendente.
