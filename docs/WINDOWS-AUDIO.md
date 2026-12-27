# Reprodução de voz no WebView2

O [teste no Windows](../.github/workflows/windows-voice-render.yml) roda no Windows Server 2025. Uma cópia temporária do host WinForms carrega o módulo de mídia de BLACKWIRE numa página de teste. O WebView2 entra no modo de espectador. Outro processo Edge envia um sinal sintético por WebRTC. O emissor negocia vídeo desde o início, mas só envia quadros depois da verificação de voz. Essa sequência reproduz o cenário em que o áudio podia ficar parado.

O primeiro [ensaio de automação](https://github.com/luckadev/blackwire/actions/runs/52140340203/job/161227581554) não conseguiu se conectar ao WebView2. O teste passou a usar um canal nomeado acessível somente ao usuário do runner. Não há servidor de depuração, serviço hospedado ou conta. O controlador encaminha a sinalização em memória. A medição usa o [indicador nativo de reprodução](https://learn.microsoft.com/en-us/dotnet/api/microsoft.web.webview2.core.corewebview2.isdocumentplayingaudio), a posição do reprodutor e as estatísticas WebRTC. O receptor não pode pedir acesso a sensores nem à tela.

Na [primeira execução bem-sucedida](https://github.com/luckadev/blackwire/actions/runs/52140711111/job/161228759105), o relógio avançou 2.273 ms antes do primeiro quadro e o receptor contou 109.440 amostras. O RMS caiu de 0,15027 para zero quando o emissor silenciou e voltou a 0,15213. Durante o vídeo, 22 quadros foram decodificados e o áudio continuou após a retirada da faixa de imagem. O teste verificou o controle de saída e o fechamento dos pares.

O ensaio cobre o componente de reprodução. A integração com o backend, o instalador do Windows e a captura Android têm testes separados. O [roteiro com equipamentos reais](QA.md) inclui microfone físico e confirmação da escuta por duas pessoas.
