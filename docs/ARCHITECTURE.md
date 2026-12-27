# Arquitetura do piloto

O núcleo roda em módulos JavaScript com APIs da Web, empacotados com esbuild. A biblioteca supabase-js usa Auth, PostgREST e Realtime. A interface não carrega scripts de CDN. As páginas são embaladas no instalador e no APK. O servidor de CI só atende os dois navegadores durante testes.

| Opção | Evidência e decisão |
|---|---|
| [Tauri 2](https://v2.tauri.app/reference/webview-versions/) | Usa WebView2 no Windows e WebView no Android. Exigiria uma camada nativa para permissões e captura além da integração Rust. Reavaliar se os plugins trouxerem benefícios medidos. |
| [Electron](https://www.electronjs.org/docs/latest/api/desktop-capturer) | Dá controle sobre o Chromium e as fontes de tela no desktop. Não resolve o Android e incorpora um motor adicional à distribuição. |
| [Flutter WebRTC](https://flutter-webrtc.org/docs/flutter-webrtc/api-docs/media-devices/) | Alternativa para acesso nativo a dispositivos. Exigiria validar os plugins de captura, áudio e reconexão em cada alvo e outra base de apresentação. |
| [WebView2](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution) e [Android WebView](https://developer.android.com/reference/android/webkit/PermissionRequest) | Opção experimental. Dois hosts pequenos, acesso a APIs por origem e testes de integração com o mesmo conteúdo. Ainda precisam de testes cruzados em hardware. |

## Caminho dos dados

O login produz uma sessão do Supabase Auth. A pessoa escolhe o nome de exibição. Pedidos de amizade e convites são aceitos explicitamente. A conversa direta requer amizade nos dois sentidos. Sala privada, grupo, comunidade e música usam uma sala cada. Comunidades com vários canais e categorias ainda não existem.

Em cada abertura o cliente assina os eventos da sala e lê as 50 mensagens mais recentes. Ao reconectar, pagina a lacuna pelos IDs. Um nonce por tentativa lógica evita duplicação de envio. O navegador atualiza o histórico em ordem e usa textContent. A lista ainda precisa de virtualização. A tabela changes avisa sobre alterações de acesso sem entregar detalhes a terceiros.

Na entrada da chamada, o navegador pede a mídia selecionada. Depois do consentimento, o cliente limita a 15 segundos a espera pela confirmação inicial da sala. Em caso de resposta tardia após a saída, envia uma nova despedida vinculada ao registro anterior. A limpeza no servidor depende da rede e das permissões. Uma sessão por pessoa e sala troca eventos hello, welcome, description, candidate e bye. O servidor verifica membro, cargo, modo, bloqueios e destino. Ofertas, respostas e candidatos usam a sinalização efêmera. A mídia segue diretamente por WebRTC. As estatísticas vêm de [getStats](https://www.w3.org/TR/webrtc-stats/). O limite de quatro presenças de mídia é um teto preventivo, não uma medição de capacidade. Uma live admite um apresentador. Sem TURN, pares em redes incompatíveis podem não se conectar.

Sessions registra links canônicos como mensagens com tipo próprio. A [fila](../apps/web/core.js) agrupa links iguais das mensagens carregadas, conta autores distintos e desempata pela mensagem mais antiga. Apoiar uma sugestão publica o mesmo link no chat. Alterações de acesso, paginação e reconexão podem mudar a contagem. Não há extração, busca automática de metadados, mistura de áudio ou bot de retransmissão. O player oficial, os votos reversíveis e a reprodução sincronizada de arquivos autorizados são trabalhos futuros.

## Licenças

O código próprio usa MIT. As dependências JS de produção travadas na versão inicial declaram MIT ou 0BSD. WebView2 e o instalador têm termos próprios. O Android depende da WebView do sistema. Confira os avisos dos pacotes, os termos de redistribuição e o inventário do release antes de distribuir. Nenhuma licença sobre música é conferida pela licença do código.

## Atualização dos participantes

O cliente busca perfis, contatos, salas, membros e bloqueios em conjunto. Aplica a lista de membros à conexão antes de consultar o estado online dos contatos. Uma falha de presença não impede a aplicação dos cargos. O cliente descarta respostas de presença referentes a listas antigas e evita substituir uma atualização mais recente. Depois da alpha.5, o cliente acompanha o [prazo das leituras de acesso](../benchmarks/live-access.md). Se qualquer uma falhar ou o lote ultrapassar 10 segundos, o cliente encerra a participação na live e exige atualização antes de nova tentativa. O temporizador depende de execução no dispositivo. Perder o evento de mudança de cargo continua sendo um risco. O [cancelamento da captura](../benchmarks/capture-stop.md) invalida a solicitação pendente e evita habilitar a faixa durante a troca de fonte. Consulte [segurança e privacidade](../SECURITY.md).

## Reprodução e captura

Para cada participante remoto, a aplicação liga a faixa de voz a um reprodutor de áudio e a faixa de imagem a um elemento de vídeo sem som. A ausência de quadros de vídeo deixa de bloquear o início da voz. O usuário pode escolher uma saída de áudio nos sistemas compatíveis. O cliente silencia uma nova faixa até confirmar a rota e descarta solicitações antigas ao desconectar. Consulte [áudio](AUDIO.md) e [câmera](CAMERA.md).

O [laboratório Android](ANDROID-CALL.md) usa um relay privado e uma instância descartável do Supabase só dentro do runner. O APK e o EXE de avaliação usam a infraestrutura do piloto e tentam conexão WebRTC direta.

## Projeção Android em laboratório

O [fluxo experimental](../benchmarks/android-projection.md) usa a autorização de uma única sessão, uma tela virtual, um leitor de imagens e uma porta vinculada à origem HTTPS empacotada. O JavaScript recebe imagens limitadas em memória, confirma a decodificação e liga a faixa de vídeo ao emissor da chamada. O microfone usa a faixa que já existia. A barra de parada pertence à atividade Android. O manifesto da alpha.6 exclui o serviço e o receptor de parada. O [APK da alpha.7](ANDROID-SCREEN.md) inclui os dois componentes privados e usa o servidor do piloto.

Na recepção, o [controle do vídeo remoto](../benchmarks/remote-video-stop.md) guarda a faixa do receptor para a próxima troca de fonte. Ao encerrar a apresentação, desvincula o vídeo, preserva o áudio e solicita a saída dos modos de exibição associados àquele vídeo. As leituras de estatísticas ajudam a identificar interrupções sem o aviso da outra ponta.

## Preferência de vídeo recebido

O [módulo de recepção](../apps/web/receive.js) mantém uma escolha por participante até o fim da chamada. A mensagem que transporta a oferta ou a resposta anuncia `videoControl` e leva a escolha inicial em `videoPaused`. Se receber uma solicitação de pausa, o transmissor tenta aplicá-la antes de concluir a negociação. Uma mudança enquanto a resposta está pendente é reconciliada ao conectar. Um cliente compatível pode pedir a suspensão do vídeo enviado a ele por meio de `welcome.videoView`. A resposta `welcome.videoReceipt` identifica a revisão, a escolha e o resultado da leitura dos parâmetros. A revisão só cresce dentro da negociação correspondente. Checam-se o destinatário, a sessão, a negociação, a validade do par, o modo e as permissões de live. Essas mensagens não renovam a participação nem alteram a fonte anunciada.

O remetente usa `RTCRtpSender.setParameters` na conexão do solicitante e preserva a máscara das codificações anteriores. A preferência não é uma barreira de acesso nem uma garantia de economia de dados. O receptor não controla um remetente antigo ou modificado. Consulte os [ensaios](../benchmarks/receiver-video.md).

## Cadência de vídeo por conexão

O [módulo de controle](../apps/web/rate.js) distingue o suporte ao protocolo (`videoRate`) da capacidade de ajustar o envio (`canLimitVideo`). A oferta e a resposta podem incluir a preferência inicial `videoLow`. A escolha é por participante e dura até o fim da chamada. O receptor reenvia a escolha ao conectar se ela mudou durante a negociação.

Os envelopes direcionados `welcome.videoRateRequest` e `welcome.videoRateReceipt` têm revisão e confirmação próprias. Pedidos e confirmações misturados são descartados. O tratamento usa as mesmas verificações de destino, validade, sessão e negociação da pausa e a mesma fila de entrada por remetente. A preferência é booleana. O outro participante não escolhe parâmetros arbitrários. O teto de cada camada pode ser reduzido a 12 fps, preservando limites menores e o estado de pausa. A [medição](../benchmarks/receive-rate.md) distingue a confirmação do aplicativo da taxa de quadros realmente recebida.
