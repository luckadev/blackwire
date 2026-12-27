# Próximo ciclo

Verificar a entrada virtual no Android 15 e no Android 16, com [testes independentes](https://github.com/luckadev/blackwire/actions). A [candidata alpha.3](https://github.com/luckadev/blackwire/tree/b5f417bfd5d1ee1205085797078a4860dd2237ff) passou nos testes do instalador, do APK e de três navegadores. A [reprodução no Windows](WINDOWS-AUDIO.md) passou no host de teste. A publicação depende da verificação de áudio nos dois sentidos no Android, da inspeção REA e da repetição de todos os testes no mesmo commit.

## Prioridade da fase 02

Validar o [percurso entre duas pessoas](QA.md) no Windows 11 e em Android ARM64. Confirmar amizade, troca de mensagens e convite para sala privada. Entrar por voz antes de convidar, ouvir nos dois sentidos, usar mudo, alternar entrada e saída quando disponíveis e testar o retorno ao sistema. Conferir o fim da captura quando o microfone é desconectado ou quando o usuário sai.

Na fase 03, testar câmera e compartilhamento de uma janela no Windows, inclusive cancelamento e interrupção pelo sistema. Verificar o que o usuário vê quando a captura ou a conexão falha. Alternar Wi-Fi e rede móvel e medir o retorno de texto e mídia. A interrupção prolongada de pacotes e a substituição automática dos pares WebRTC já foram exercitadas em laboratório. Mudança física de rota, Bluetooth e NAT restritivo continuam pendentes.

Em paralelo, preparar um teste isolado entre emulador e navegador, com rede privada, mídias sintéticas e autorização de captura explícita. Priorizar recuperação de conta, exclusão consentida e proteção das cotas antes de ampliar o piloto. Seguir os limites de [custo](COSTS.md) e [acesso](BLOCKERS.md). Manter a distribuição permanente separada até concluir os testes, o provisionamento seguro da chave e a revisão das licenças.
