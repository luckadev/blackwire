# Próximo ciclo

Executar os testes e a publicação de avaliação da alpha.3 em main. A [chamada entre Android 15 e Chromium](ANDROID-CALL.md) e a [reprodução no WebView2](WINDOWS-AUDIO.md) integram os requisitos de publicação. Conferir os sete arquivos públicos sem credenciais e verificar a atualização manual do cliente Windows. O roteiro de escuta humana segue pendente.

## Prioridade da fase 02

Validar o [percurso entre duas pessoas](QA.md) no Windows 11 e em Android ARM64. Confirmar amizade, troca de mensagens e convite para sala privada. Entrar por voz antes de convidar, ouvir nos dois sentidos, usar mudo, alternar entrada e saída quando disponíveis e testar o retorno ao sistema. Conferir o fim da captura quando o microfone é desconectado ou quando o usuário sai.

Na fase 03, testar câmera e compartilhamento de uma janela no Windows, inclusive cancelamento e interrupção pelo sistema. Verificar o que o usuário vê quando a captura ou a conexão falha. Alternar Wi-Fi e rede móvel e medir o retorno de texto e mídia. A interrupção prolongada de pacotes e a substituição automática dos pares WebRTC já foram exercitadas em laboratório. Mudança física de rota, Bluetooth e NAT restritivo continuam pendentes.

Em paralelo, preparar um teste isolado entre emulador e navegador, com rede privada, mídias sintéticas e autorização de captura explícita. Priorizar recuperação de conta, exclusão consentida e proteção das cotas antes de ampliar o piloto. Seguir os limites de [custo](COSTS.md) e [acesso](BLOCKERS.md). Manter a distribuição permanente separada até concluir os testes, o provisionamento seguro da chave e a revisão das licenças.
