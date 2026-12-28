# Interface e avisos da série 02

**TESTED** · [Chromium no GitHub Actions](https://github.com/luckadev/blackwire/actions/runs/52191712652/job/161392745877) com duas sessões autenticadas, banco isolado, Realtime e WebRTC. As entradas de câmera e microfone eram sintéticas. As [prévias da interface](../docs/ROOMS.md#prévias) mostram contas inventadas para esse teste. Nenhum dado visual de aplicativos de terceiros foi copiado para o projeto.

## Espaço para a conversa

O [primeiro ensaio de transição](https://github.com/luckadev/blackwire/actions/runs/52191433657/job/161391846248) reprovou a altura disponível para mensagens a 320 px. A regra responsiva agora retira o painel de detalhes antes de o JavaScript recalcular a grade. O teste mede a página após dois quadros do navegador, verifica a largura dos contêineres e mantém o critério de mais de 60 pixels de altura útil. Os números medem o histórico com a área de chamada aberta, antes de entrar e com o teclado virtual fechado.

| Janela em pixels CSS | Histórico visível em pixels CSS |
| --- | --- |
| 320 × 640 | 320 × 175 |
| 360 × 780 | 360 × 280 |
| 390 × 844 | 390 × 344 |
| 768 × 1024 | 768 × 658 |
| 781 × 720 | 451 × 303 |
| 1024 × 800 | 694 × 399 |
| 1100 × 768 | 492 × 367 |
| 1440 × 860 | 832 × 502 |

O ensaio conferiu as setas do teclado, arraste por ponteiro, restauração de largura, troca de capa, modo compacto, recarga da página e abertura do perfil em tela estreita. O fluxo de mídia também testou Ctrl+K em tela larga, a redução da janela com voz ativa e a saída pelo botão de voltar. O navegador não registrou erros no percurso de captura.

## Oito efeitos

O [observador de Web Audio](../tests/cues.mjs) mede o caminho local da saída, estado do contexto, duração, ganho, pico e energia do efeito sintetizado até o término. Ele não armazena amostras de uma chamada. Os [testes de unidade](../tests/cues.test.js) verificam silêncio, repetição, forma dos efeitos e isolamento das preferências.

| Ação observada | Duração |
| --- | --- |
| Mensagem recebida | 95 ms |
| Convite recebido | 185 ms |
| Entrada por voz | 155 ms |
| Participante conectado | 80 ms |
| Saída | 165 ms |
| Início da live | 220 ms |
| Vídeo | 115 ms |
| Entrada como espectador | 175 ms |

A medição é do sinal digital e do roteamento no navegador. Falta conferir a reprodução nos alto-falantes e fones dos aparelhos físicos, inclusive com leitor de tela, Bluetooth e teclado virtual.

## Clientes

A [execução nativa](https://github.com/luckadev/blackwire/actions/runs/52191938664) conferiu o EXE em Windows e a coexistência das nove instalações em um emulador Android 15. As avaliações A7 e A8 reabriram nos respectivos espaços de dados. A9 abriu sem os sensores e sem iniciar projeção. Os dois pacotes tinham a mesma soma SHA-256 de app.js que a [inspeção REA](https://github.com/luckadev/blackwire/actions/runs/52191938542). Esse teste cobre o pacote do projeto. Uma leitura estática bem-sucedida não certifica a segurança do aplicativo.
