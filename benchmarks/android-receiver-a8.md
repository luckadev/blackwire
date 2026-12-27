# Reprodução de vídeo no Android após a troca de câmera

**EXPERIMENTAL** · No [primeiro ensaio da alpha.8](https://github.com/luckadev/blackwire/actions/runs/52175754596/job/161341252024), a câmera local mudou de lente duas vezes e a voz continuou. A segunda janela terminou sem vídeo pronto no Android. A conexão estava ativa. O Chromium ainda recebia a imagem do Android. O fluxo falhou antes da publicação. A primeira medição não distinguia pausa, ausência de quadro e perda da faixa. Não há base para atribuir a causa ao microfone.

## Como ler os dados

O [coletor](../qa/android-call/continuity.mjs) usa estatísticas agregadas em janelas de pelo menos 12 segundos. A câmera que troca é a do Android. A tabela mostra o **vídeo que o Android recebe** do Chromium enquanto troca a própria entrada. Ida e volta correspondem às duas mudanças na mesma chamada. A coluna de áudio usa a variação de tempo acumulado de amostras do receptor. Pode divergir do relógio de parede. Não é uma medição da saída acústica.

A variação de [totalFreezesDuration](https://www.w3.org/TR/webrtc-stats/#dom-rtcinboundrtpstreamstats-totalfreezesduration) é uma soma de intervalos entre quadros que o navegador classificou como congelamentos. Cada intervalo pode cruzar o início da janela. A última coluna exige o reprodutor em execução, largura positiva e [readyState](https://html.spec.whatwg.org/multipage/media.html#ready-states) de pelo menos 2 ao final. Uma resposta positiva não garante fluidez.

| Ensaio | Troca | Janela em ms | Quadros decodificados | Congelamentos | Duração acumulada em ms | Áudio em ms | Vídeo pronto no fim |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| [Publicação A7](https://github.com/luckadev/blackwire/actions/runs/52170688006/job/161326312616) | Ida | 12264,1 | 248 | 8 | 2312 | 7900 | Sim |
| [Publicação A7](https://github.com/luckadev/blackwire/actions/runs/52170688006/job/161326312616) | Volta | 12383,1 | 226 | 11 | 3094 | 9350 | Sim |
| [Após A7](https://github.com/luckadev/blackwire/actions/runs/52172914388/job/161332005760) | Ida | 12144,4 | 227 | 7 | 2328 | 8810 | Sim |
| [Após A7](https://github.com/luckadev/blackwire/actions/runs/52172914388/job/161332005760) | Volta | 12100,1 | 239 | 14 | 3791 | 9530 | Sim |
| [Candidata A8](https://github.com/luckadev/blackwire/actions/runs/52175754596/job/161341252024) | Ida | 12581,4 | 142 | 14 | 6067 | 7450 | Sim |
| [Candidata A8](https://github.com/luckadev/blackwire/actions/runs/52175754596/job/161341252024) | Volta | 12363,7 | 144 | 15 | 6600 | 7630 | Não |
| [Painel original](https://github.com/luckadev/blackwire/actions/runs/52176653453/job/161344171716) | Ida | 12287,4 | 123 | 16 | 6446 | 7270 | Sim |
| [Painel original](https://github.com/luckadev/blackwire/actions/runs/52176653453/job/161344171716) | Volta | 12217,9 | 121 | 10 | 5580 | 7270 | Sim |
| [Painel reduzido](https://github.com/luckadev/blackwire/actions/runs/52176640075/job/161344127039) | Ida | 12256,3 | 246 | 0 | 0 | 11360 | Sim |
| [Painel reduzido](https://github.com/luckadev/blackwire/actions/runs/52176640075/job/161344127039) | Volta | 12311 | 247 | 0 | 0 | 11450 | Sim |
| [Publicação A8](https://github.com/luckadev/blackwire/actions/runs/52178500800/job/161350262519) | Ida | 12169 | 243 | 12 | 3093 | 8540 | Sim |
| [Publicação A8](https://github.com/luckadev/blackwire/actions/runs/52178500800/job/161350262519) | Volta | 12079,7 | 223 | 13 | 4030 | 8630 | Sim |

## Comparação

Os ensaios com diagnóstico usam duas máquinas distintas e o mesmo cliente. O laboratório usa [SwiftShader](https://developer.android.com/studio/run/emulator-acceleration), que renderiza por software. O ensaio de painel reduzido pediu 720 × 1600 a 280 dpi para reduzir os pixels desenhados com área lógica comparável. Consulte a [conversão entre dp e pixels](https://developer.android.com/training/multiscreen/screendensities). Não houve alteração de perfil de câmera nem redução dos critérios de aprovação. Os dois ensaios coletaram também o estado do elemento de vídeo e da faixa sem salvar quadros.

O painel original passou na repetição, com 40 de 40 amostras prontas entre as duas janelas. O Android ainda registrou 16 e 10 congelamentos. No painel reduzido, 61 de 61 amostras estavam prontas, sem congelamento registrado. Os dois ensaios terminaram com a faixa ativa, o elemento visível e readyState 4. A resolução recebida variou. Na segunda janela, a largura final foi 640 no painel original e 320 no reduzido. Não alteramos o ensaio de publicação para obter o resultado mais favorável.

Na [execução de publicação](https://github.com/luckadev/blackwire/actions/runs/52178500800/job/161350262519), o vídeo estava pronto no fim das duas janelas. Foram 12 e 13 congelamentos, com aumentos de 3.093 e 4.030 ms no contador de duração. A fluidez permanece em avaliação.

A variação entre máquinas, a adaptação do WebRTC e o número pequeno de observações impedem isolar a causa. Antes de recomendar o vídeo, repetir em ARM64 com o aparelho em primeiro plano, comparar com a prévia oculta e medir estabilidade de áudio, resposta da troca e congelamentos. Não gravar a chamada.
