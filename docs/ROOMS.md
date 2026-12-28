# Usar o BLACKWIRE Rooms

## Encontrar alguém

Em **Pessoas**, informe o identificador de um amigo e escolha **Adicionar**. Compartilhe o seu pelo botão de copiar no cartão do perfil. Quando a outra pessoa aceitar, use **Conversar**. A aba **Convites** reúne pedidos de amizade e convites de sala. **Bloqueados** permite desfazer um bloqueio.

A barra lateral separa diretas, grupos e salas privadas, comunidades e música. O primeiro ícone mostra tudo. Para filtrar pelo nome, clique no campo de busca ou pressione Ctrl+K. Na conversa, a lupa busca por conteúdo e autor entre as mensagens já carregadas. Para incluir mais resultados, carregue as mensagens anteriores. Esc fecha a busca.

O número na conversa mostra as novas mensagens recebidas enquanto outra conversa estava aberta ou o aplicativo estava oculto. O número de cada categoria conta conversas com novidades. São indicadores desta sessão. Ao retomar o aplicativo, o histórico pode recuperar mensagens que chegaram durante uma desconexão sem tocar um aviso.

## Ajustar o espaço

* A partir de 781 pixels de largura, arraste a divisória ao lado das salas com o mouse ou toque. Pelo teclado, use Tab até a divisória e depois as setas. Shift aumenta o passo de 8 para 32 pixels. Home e End levam aos limites. Dois cliques restauram a medida inicial.
* A partir de 1.100 pixels, arraste também a lateral de detalhes. O ícone no canto superior direito oculta ou mostra o painel. Em telas menores, ele abre uma janela com as mesmas informações.
* Até 780 pixels, use a seta para voltar às salas. **Voltar às salas ou pressionar Ctrl+K no celular encerra a chamada.** Antes de entrar, **Recolher chamada** deixa mais espaço para mensagens. Abra **Voz, vídeo e live** para recuperar os controles.
* **Personalizar** oferece três capas e o modo de mensagens compactas. A capa é uma preferência local. Os outros participantes veem o nome e o identificador do perfil, com iniciais geradas pelo cliente. A opção **Restaurar layout e capa** mantém os ajustes de som.

## Prévias

As [telas do computador](../branding/rooms-desktop.jpg), [do celular](../branding/rooms-mobile.jpg) e [das preferências](../branding/rooms-preferences.jpg) vêm do [Chromium em ambiente de teste](https://github.com/luckadev/blackwire/actions/runs/52191433657). Os nomes, as salas e o texto foram criados para o ensaio. A revisão seguinte corrigiu o espaço da conversa em janelas estreitas.

## Sinais sonoros

Abra o sino na barra lateral ou clique no seu perfil. Em **Sons do app**, ajuste o volume, escolha os tipos de aviso e use **Testar som**. **Não perturbe** silencia os efeitos deste aparelho. Para deixar de enviar voz, silencie o microfone na chamada. Para deixar de ouvir os participantes, silencie a saída.

Os avisos locais são impulsos breves criados por Web Audio. O aplicativo não mistura os efeitos nas faixas enviadas aos participantes. Caixas de som próximas ao microfone podem ser ouvidas na chamada. Use fones para evitar esse retorno.

| Evento | Quando o cliente solicita o som |
| --- | --- |
| Mensagem | Inserção de outra pessoa em uma sala acessível |
| Convite | Novo pedido recebido ou novo convite detectado após carregar os contatos |
| Voz e vídeo | Entrada confirmada na chamada ou câmera ativada com sucesso |
| Live | Início de transmissão ou entrada como espectador |
| Participante | Primeira conexão de um par WebRTC |
| Saída | Encerramento de uma participação registrada |

Os avisos dependem de uma interação com a página e do áudio liberado. Eventos muito próximos podem ficar em silêncio para evitar sobreposição. Não há toque telefônico nem notificação push com o aplicativo fechado. Larguras, capa, densidade e preferências de som ficam no armazenamento do aplicativo por conta. Se esse armazenamento falhar, os ajustes só valem na sessão.

## Música

**Sessions** reúne os links sugeridos na conversa. Cada participante abre o link do YouTube ou Spotify no serviço oficial com a própria conta quando exigido. O BLACKWIRE não distribui áudio desses serviços nem garante reprodução sincronizada.

## Referências de implementação

O comportamento de teclado e a descrição dos separadores seguem o [padrão de divisórias da WAI](https://www.w3.org/WAI/ARIA/apg/patterns/windowsplitter/). O desbloqueio do áudio por interação segue a [orientação do Chrome para Web Audio](https://developer.chrome.com/blog/web-audio-autoplay/).
