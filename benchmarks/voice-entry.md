# Entrada de voz e repetição de teclas

**TESTED** em Chromium no GitHub Actions. O [ensaio direcionado](../qa/voice-entry/run.mjs) usa dois pontos WebRTC na mesma página, duas capturas sintéticas e sinalização local. A medição lê contadores agregados do receptor. Nenhum áudio foi salvo. O [teste entre perfis independentes](../tests/media.mjs) cobre a sinalização de sala em outro ambiente.

## Regressões reproduzidas

A [primeira execução](https://github.com/luckadev/blackwire/actions/runs/52174291964/job/161336490090) usou o cliente anterior. A [segunda reprodução](https://github.com/luckadev/blackwire/actions/runs/52174751190/job/161337978300) usou a primeira correção com os casos adicionais de Espaço e troca de entrada. O [ensaio completo](https://github.com/luckadev/blackwire/actions/runs/52174936629/job/161338579238) passou na [revisão de teste](https://github.com/luckadev/blackwire/tree/6994abae97b57fb667dbc4f7dd28d15bf3d517a2).

| Ação | RMS antes | RMS após a correção |
| --- | ---: | ---: |
| Enter repetido ao silenciar | 0,5024 | 0 |
| Enter repetido no modo de fala | 0,5066 | 0 |
| Soltar Shift mantendo Espaço | 0 | 0,5046 |
| Repetição de Espaço depois de perder o foco | 0,5069 | 0 |
| Mudar para o botão de modo com Espaço pressionado | 0,5052 | 0,000004 |
| Tentar ativar a entrada anterior durante a troca | 0,4176 | 0,000031 |

O RMS é a raiz da variação de energia dividida pelo tempo de áudio recebido, conforme as [estatísticas WebRTC](https://www.w3.org/TR/webrtc-stats/#dom-rtcinboundrtpstreamstats-totalaudioenergy). A referência aberta final foi 0,5027. Em cada transição, esperamos 0,8 s de amostras e medimos por pelo menos 1,3 s. Silêncio exige RMS abaixo de 5% da referência e fala acima de 12%. A interrupção dos contadores reprova o teste. Essa janela não mede o atraso exato até o silêncio.

## Primeira conexão

Nos modos silenciado e de apertar para falar, a faixa estava desativada ao registrar a sessão e ao conectá-la ao transmissor. Desde a primeira amostra, a energia acumulada foi inferior a 0,000000002 em pelo menos 1,3 s em cada modo. Ativar o microfone levou o RMS a 0,5550 e segurar F8 a 0,4196. A entrada de texto interrompeu e bloqueou o atalho. A falha de troca manteve a entrada anterior silenciada.

A revisão independente levantou a hipótese de que manter o botão do meio pressionado poderia reter a fala. O Chromium testado [já silenciou](https://github.com/luckadev/blackwire/actions/runs/52174591754/job/161337452530) ao soltar o principal. Mantivemos a verificação de botões no movimento do ponteiro, de acordo com [Pointer Events](https://www.w3.org/TR/pointerevents3/#chorded-button-interactions). A implementação considera a [repetição de teclado](https://www.w3.org/TR/uievents/#dom-keyboardevent-repeat), o [estado da faixa](https://www.w3.org/TR/mediacapture-streams/#track-enabled) e a [desativação de atalhos](https://www.w3.org/WAI/WCAG22/Understanding/character-key-shortcuts.html).

O laboratório não avalia escuta humana, teclados físicos, Bluetooth ou permissões de fabricantes. Repita o [roteiro manual](../docs/QA.md) nas duas plataformas. Não use chamadas confidenciais durante a avaliação.

## Confirmação na versão publicada

Na [execução da alpha.8](https://github.com/luckadev/blackwire/actions/runs/52178500800/job/161350262593), os ensaios direcionados e os de duas contas independentes passaram. O cliente entrou silenciado por voz e usou o modo de apertar para falar por vídeo. No receptor, a energia aumentou com F9 pressionada e voltou a cair depois da liberação. A instalação dos [dois pacotes públicos](alpha-8.md) foi verificada separadamente.
