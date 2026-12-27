# Segurança e privacidade

Este projeto está em testes. Não use para conversas confidenciais. Reporte detalhes em privado pelo canal de segurança do GitHub quando disponível. Se o canal privado estiver desativado, peça contato em uma issue sem incluir dados sensíveis. Não publique chaves, sessões, capturas de pessoas, strings de conexão, sinalização, endereços IP ou mensagens.

## Teclado e microfone

Na alpha.7, manter Enter pressionado sobre os controles de voz ou voltar com Espaço pressionado pode reabrir o microfone. Use um clique ou toque curto. Evite mexer no controle enquanto troca o microfone. Para interromper a captura, encerre a chamada. A [correção da alpha.8](benchmarks/voice-entry.md) ignora repetições, interrompe a fala quando o foco sai do botão e evita transmitir pelo microfone anterior durante uma troca. O modo inicial é **Aberto**. Antes de conectar, confira [como entrar em silêncio](docs/AUDIO.md).

## Encerramento de uma apresentação

Na alpha.6, o vídeo pode continuar ligado ao reprodutor oculto. Saia da tela cheia e da janela flutuante quando a apresentação terminar. Se necessário, encerre a chamada. A partir da alpha.7, a [correção do receptor](benchmarks/remote-video-stop.md) também detecta ausência prolongada de quadros quando o aviso se perde. Não conte com limpeza instantânea em uma conexão interrompida. Destinatários podem guardar imagens que já receberam.

## Projeção de tela no Android

O [serviço experimental](benchmarks/android-projection.md) exige confirmação no aplicativo e seleção no sistema. O Android pode incluir avisos, mensagens e a interface do próprio BLACKWIRE na área escolhida. Use apenas conteúdo de teste, sem contas pessoais. Desligue a câmera antes de abrir o seletor se não quiser continuar enviando sua imagem. Mantenha o aplicativo visível. Para interromper a transmissão, use a barra nativa ou o controle do Android. A notificação do serviço pode estar oculta. A alpha.6 não inclui as permissões do serviço. O [APK da alpha.7](docs/ANDROID-SCREEN.md) inclui essas permissões em um pacote de teste separado.

## Quem tem acesso

O Supabase Auth gerencia a senha e a sessão. O aplicativo guarda a sessão no armazenamento da WebView. Um dispositivo comprometido pode expô-la. O modo convidado não comprova identidade e perde o acesso ao sair. Não há rotação entre dispositivos pela interface nem cofre nativo de credenciais nesta versão.

O cliente usa HTTPS e WSS. A configuração de [cliente público](https://supabase.com/docs/guides/getting-started/api-keys) identifica o projeto e não confere acesso administrativo. A autorização ocorre no banco, com uso do ID extraído da sessão. Permissões de leitura passam por RLS e mutações passam pelas funções da API. O esquema bw não deve ser exposto. Não existe chave service_role no pacote.

O provedor de dados e administradores com privilégios suficientes podem ler mensagens, contatos, identificadores e sinalização. Não há promessa de criptografia de ponta a ponta do produto. Quem entra em uma sala pode ler o histórico disponível. O bloqueio restringe a leitura e novas interações entre os dois usuários, sem apagar cópias anteriores.

WebRTC negocia chaves de transporte entre pares. Use apenas salas confiáveis. Uma conexão direta pode revelar o endereço de rede aos demais participantes. O STUN público da Cloudflare recebe consultas de rede. O aplicativo não grava chamadas. Um cliente modificado ou outro aparelho pode gravar o que recebe. O encerramento remoto de pares depende da cooperação dos clientes. Não há SFU para interromper mídia centralmente.

### Troca de cargo durante uma live

Nas avaliações até a alpha.3, um espectador que já recebeu a mudança de cargo pode continuar conectado enquanto o aplicativo do apresentador ainda não recebeu a atualização. O teste reproduziu o caso em uma sala isolada. Encerre a transmissão e confirme a saída dos espectadores antes de retirar o cargo de moderação. Uma atualização de código no repositório não altera os instaladores publicados.

A alpha.4 pode deixar de processar a lista de participantes quando a consulta de presença falha. O [teste com três clientes](https://github.com/luckadev/blackwire/actions/runs/52152097551/job/161265168111) reproduziu essa condição no código da avaliação. Na [correção da alpha.5](https://github.com/luckadev/blackwire/actions/runs/52152381042/job/161266065386), a presença é opcional. O espectador valida o cargo quando recebe a lista de participantes e quando processa sinais pendentes. Falhas nas leituras essenciais ou na entrega dos eventos ainda podem atrasar o encerramento. Em uma conversa direta, os dois contatos ativos continuam elegíveis conforme as regras do servidor. Em salas coletivas, apenas o proprietário e a moderação podem apresentar. Até que um cliente receba a atualização, a conexão direta pode continuar.

### Captura e interrupção de acesso na alpha.6

O [teste com falha de leitura de membros](benchmarks/live-access.md) reproduziu a permanência do espectador na alpha.5. Na alpha.6, uma falha na consulta conjunta do diretório ou um prazo de 10 segundos esgotado durante essa consulta encerra a live no cliente afetado. Uma nova entrada requer dados atualizados. O prazo é por consulta. Eventos que não chegaram, abas suspensas e consultas sucessivas ainda podem atrasar a interrupção. Uma falha de rede pode interromper uma transmissão legítima.

Na alpha.5, [o botão de desligar a câmera fica indisponível](benchmarks/capture-stop.md) enquanto o aplicativo aguarda o seletor de tela. Antes de pedir uma janela, desligue a câmera se não quiser transmitir sua imagem. Se o seletor bloquear o aplicativo, cancele pelo sistema. A alpha.6 permite interromper o vídeo durante a espera, quando o aplicativo está acessível, e descarta autorizações tardias. Ocultar a prévia nunca interrompe o envio.

Se a entrada na chamada não for confirmada em 15 segundos após o pedido ao servidor, a alpha.6 encerra a captura local. A confirmação tardia pode deixar um registro temporário na sala até o recebimento da saída ou a expiração da sessão de mídia. O prazo depende do navegador em execução. [Ensaio de entrada](benchmarks/live-access.md).

## Armazenamento

A sinalização deixa de ser legível após 90 segundos. Uma tarefa por minuto remove registros vencidos. Contas, mensagens, vínculos e histórico administrativo persistem no serviço. Ainda faltam política definitiva de retenção, portabilidade, transferência de salas e exclusão de conta pelo titular. Sair da conta não apaga dados. O piloto não aceita uploads.

## Resposta

Em caso de abuso interrompa novas inscrições de convidados no projeto dedicado, confira o total diário e analise eventos sem copiar conteúdo. Um limite diário não substitui controle de abuso na borda. Revogue sessões comprometidas no provedor e considere a validade de tokens já emitidos. Congele a distribuição se a origem ou a integridade do pacote não puder ser demonstrada.
