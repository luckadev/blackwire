# BLACKWIRE Rooms v0.1.0-alpha.1

[Downloads](https://github.com/luckadev/blackwire/releases/tag/v0.1.0-alpha.1) · [Fonte](https://github.com/luckadev/blackwire/tree/1d247e090bef7096b9d13b78590879e0d1621c8d) · [Execução de publicação](https://github.com/luckadev/blackwire/actions/runs/52061899815)

## Arquivos públicos

| Arquivo | Bytes | SHA-256 |
|---|---:|---|
| Blackwire-Windows-x64.exe | 37.623.613 | `48c22b4b92f0b97c348548bb5cd7ef2d9c33d27110e6b45d71527d143244984d` |
| Blackwire-Android-universal-test.apk | 99.154 | `cc16cffac11e18e9bacbd09f7ea50dabe3e57cd21693b56b2901c7a0d12000c3` |

O [verificador](../.github/workflows/verify-downloads.yml) baixa os sete arquivos da tag em um runner descartável, sem checkout ou token. Verifica o hash de SHA256SUMS fixado no workflow antes de conferir os arquivos. O [resultado](https://github.com/luckadev/blackwire/actions/runs/52062660967/job/160979052559) confirma o inventário dos pacotes, assinatura de teste v3, alinhamento do APK, avisos de licença e [JavaScript inspecionado com REA](../research/reverse-engineering/002-bundle.md). Nenhum desses hashes substitui assinatura reconhecida de editor.

O pacote Android é `io.github.luckadev.blackwire.test`, versionCode 1. A impressão SHA-256 do certificado de avaliação é `d284ddb4bc0b9ce49e217cbdbef1ab092b39d686a4415de297033d606a909eab`. Foi emitido por dois dias, com chave descartada. A distribuição definitiva precisa de identidade separada e estável. Ver [assinatura Android](https://developer.android.com/studio/publish/app-signing).

## Medições em CI

* [Instalação do APK](https://github.com/luckadev/blackwire/actions/runs/52061899815/job/160976708630). O Android 15 x86_64 em emulador reportou 3.007 ms em TotalTime no lançamento a frio da atividade. Uma medida, sem sensores. Não mede o tempo até concluir login.
* [Entrega entre navegadores](https://github.com/luckadev/blackwire/actions/runs/52061899815/job/160976708666). Oito intervalos de envio pela interface até a observação na outra ponta, em ordem crescente, foram de 72, 229, 231, 350, 835, 836, 839 e 849 ms. Mediana de 592,5 ms. Dois processos Chromium no mesmo runner e Supabase descartável. O [piloto hospedado](https://github.com/luckadev/blackwire/actions/runs/52060586902/job/160972444314) mediu dois envios em 1.545 e 817 ms.
* [Sinal de voz](https://github.com/luckadev/blackwire/actions/runs/52062727096/job/160979271315). Teste posterior com o mesmo aplicativo, microfones sintéticos e transporte WebRTC. O teste calcula a raiz da variação da energia de áudio dividida pela variação da duração das amostras, seguindo a [definição do W3C](https://www.w3.org/TR/webrtc-stats/). Espera ao menos 2,2 segundos de amostras recebidas e rejeita contadores parados. RMS inicial de 0,507 e 0,551. No segundo receptor, após o primeiro silenciar, RMS de 0,000 e, após reativar, 0,501. Não houve gravação.
* [Vídeo, tela e live](https://github.com/luckadev/blackwire/actions/runs/52061899815/job/160976708666). Câmeras virtuais nos dois lados, 18 e 15 quadros observados no primeiro intervalo. Mais 30 quadros decodificados após a troca para a fonte de tela sintética. Um espectador recebeu a transmissão sem publicar mídia. Esses números não representam FPS sustentado.
* [Persistência Android](https://github.com/luckadev/blackwire/actions/runs/52062104149/job/160977280307). A WebView instalada e um Chromium independente trocaram mensagens no servidor hospedado antes de reiniciar o Android e confirmar o histórico. O teste usou um APK de teste recompilado a partir do mesmo código. O certificado difere do arquivo publicado.

* **TESTED** · [EXE baixado de Releases](https://github.com/luckadev/blackwire/actions/runs/52062950536/job/160980007868). Testado no runner Windows Server 2025. Hash confirmado antes da instalação, consentimento cancelado e aceito, conta de teste criada, indicador Online, mesmo identificador após fechar e reabrir, saída e desinstalação. Não houve chamada com o Android neste teste.

A interrupção de rede do navegador testa a reação da aplicação. Não garante queda de UDP ou troca de interface celular. Ainda não há números confiáveis de CPU, GPU, memória, bateria, temperatura, latência fim a fim de voz e vídeo, recuperação entre redes, capacidade simultânea ou desempenho no Galaxy S24 FE. Ver [roteiro em aparelhos reais](../docs/QA.md).

## Interrupção de RTP em duas direções

No [ensaio posterior à publicação](https://github.com/luckadev/blackwire/actions/runs/52063295673/job/160981063876), dois processos independentes rodaram [o teste de mídia](../tests/media.mjs) em um runner descartável. A [regra global de emulação de rede do Chromium](https://github.com/ChromeDevTools/devtools-protocol/blob/master/pdl/domains/Network.pdl) configurou 100% de perda de pacotes WebRTC em ambas as páginas, mantendo o estado online do aplicativo. Não foi feita alteração na rede do usuário.

Após 1,2 s para drenar pacotes em trânsito, o teste comparou dois instantes separados por 2,5 s. Em cada ponta o contador permaneceu em 215 pacotes. O primeiro receptor manteve 12.104 bytes e o segundo, 12.281. A duração das amostras continuou avançando apesar da ausência de pacotes. Por isso a medição exige o retorno dos contadores de pacotes e bytes e um novo sinal de áudio com energia positiva.

Ao restaurar o tráfego, o primeiro avanço foi observado aos 84 e 83 ms, com consultas a cada 80 ms. Os níveis RMS posteriores foram 0,504 e 0,550. Os valores são tempos de observação em um único ensaio, medidos após o retorno do comando de rede. Não representam a latência da voz, uma garantia de tempo de recuperação, troca de rede física ou renegociação completa de ICE.
