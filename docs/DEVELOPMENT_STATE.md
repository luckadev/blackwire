# Estado de BLACKWIRE Rooms

Projeto em avaliação. O objetivo persistente é comunicação verificável entre duas pessoas em clientes independentes. A [prévia pública](https://github.com/luckadev/blackwire/releases/tag/v0.1.0-alpha.1) corresponde ao [código 1d247e0](https://github.com/luckadev/blackwire/tree/1d247e090bef7096b9d13b78590879e0d1621c8d). Consulte as [medições reproduzíveis e a verificação dos downloads](../benchmarks/alpha-1.md). As fases 01 a 04 têm cobertura parcial. A validação humana da primeira chamada continua aberta.

[Repositório](https://github.com/luckadev/blackwire) · [Releases](https://github.com/luckadev/blackwire/releases) · [Próxima ação](CURRENT_GOAL.md) · [Bloqueios](BLOCKERS.md) · [Roadmap](ROADMAP.md) · [Histórico](CHANGELOG.md)

## Ciclo alpha.2

IN DEVELOPMENT · A nova candidata inclui [controles de áudio](AUDIO.md), correção do [convite durante a chamada](CHANGELOG.md) e ensaios de interrupção prolongada. Acompanhe a [publicação](https://github.com/luckadev/blackwire/releases) e o [roteiro em aparelhos físicos](QA.md).

## Evidências da alpha.1

| Estado | Parte | Alcance verificado |
|---|---|---|
| VALIDATED | Dois convidados no servidor hospedado | [Piloto](https://github.com/luckadev/blackwire/actions/runs/52060586902/job/160972444314) em dois processos Chromium. Amizade, mensagens nos dois sentidos, áudio e vídeo com entradas sintéticas, remoção da amizade, revogação e saída. |
| TESTED | Contas, conversa e salas | [Servidor descartável e dois navegadores](https://github.com/luckadev/blackwire/actions/runs/52061283067/job/160974649929). Cadastro e login com senha, amizade, mensagens, histórico após interrupção, salas, grupo, comunidade, convites, cargos e bloqueio. |
| TESTED | Mídia entre navegadores | Transporte WebRTC real. Áudio recebido nos dois lados, transição de voz para câmera, vídeo decodificado nos dois lados, troca para tela sintética. A origem da mídia é virtual. Escuta humana pendente. |
| EXPERIMENTAL | Live e Sessions | Um apresentador e um espectador em CI com envio de mídia em uma direção. Fila compartilhada de links YouTube e Spotify. Não há reprodução sincronizada. |
| TESTED | Windows | [Instalar, abrir e remover](https://github.com/luckadev/blackwire/actions/runs/52061282897/job/160974648462) em windows-2025 x64, WebView2. Sem Authenticode. |
| TESTED | Android | [Verificação de assinatura de teste e abertura](https://github.com/luckadev/blackwire/actions/runs/52061282897/job/160974648728) em emulador Android 15 x86_64. APK DEX universal. ARM64 físico pendente. |
| IMPLEMENTED | Identidade e interface | [Marca](../branding/GUIDE.md), navegação responsiva, estados de captura e falha. Nome provisório, sem liberação comercial de marca. |
| VALIDATED | [Avaliação v0.1.0-alpha.1](https://github.com/luckadev/blackwire/releases/tag/v0.1.0-alpha.1) | Os sete jobs da [execução de publicação](https://github.com/luckadev/blackwire/actions/runs/52061899815) passaram no [commit 1d247e0](https://github.com/luckadev/blackwire/tree/1d247e090bef7096b9d13b78590879e0d1621c8d). Sete arquivos publicados, incluindo o EXE sem assinatura, o APK de teste, hashes, SBOM e avisos. Tag, tamanhos e hashes confirmados pela API do GitHub. |
| BLOCKED | Distribuição Android atualizável | Sem chave permanente. O ambiente android-release aguarda provisionamento pelo proprietário. |
| PLANNED | Evolução | Tela no Android, seleção de dispositivos, relay, gestão de contas, expansão da moderação e integrações autorizadas. |

A inspeção REA da [versão publicada](https://github.com/luckadev/blackwire/actions/runs/52061899815/job/160976708252) analisou o arquivo JavaScript de 262.286 bytes e 70.221 nós de sintaxe sem erro de análise. Isso não certifica a ausência de falhas de segurança. O [teste adicional de Windows](https://github.com/luckadev/blackwire/actions/runs/52062110504/job/160977300028) abriu o consentimento de convidado no cliente instalado, fechou sem criar conta e confirmou a desinstalação.

### Verificações posteriores à publicação

* **TESTED** · [Android e Chromium independentes](https://github.com/luckadev/blackwire/actions/runs/52062104149/job/160977280307) no servidor hospedado. A automação Android abriu e cancelou o aviso inicial, criou um convidado de teste, confirmou a amizade e trocou mensagens com o outro processo. O aplicativo recuperou a sessão e as duas mensagens após reiniciar. Ambos saíram. APK recompilado com o mesmo código do produto, emulador API 35, sem câmera nem microfone.
* **TESTED** · [Áudio e retorno da rede](https://github.com/luckadev/blackwire/actions/runs/52062727096/job/160979271315). Em dois navegadores, a energia recebida caiu a zero quando o emissor silenciou o microfone e voltou após a reativação. A conexão da aplicação voltou ao estado online e o áudio estava ativo. Não houve mudança física de rede.
* **VALIDATED** · [Integridade pública](https://github.com/luckadev/blackwire/actions/runs/52062660967/job/160979052559). O runner sem credenciais baixou os sete arquivos e verificou hashes, SBOM, assinatura APK v3, versão, avisos e correspondência com o JavaScript analisado.
* **TESTED** · [EXE baixado de Releases](https://github.com/luckadev/blackwire/actions/runs/52062950536/job/160980007868). Testado no runner Windows Server 2025. Hash confirmado antes da instalação, consentimento cancelado e aceito, conta de teste criada, indicador Online, mesmo identificador após fechar e reabrir, saída e desinstalação. Não houve chamada com o Android neste teste.
* **TESTED** · [Perda temporária do transporte de voz](https://github.com/luckadev/blackwire/actions/runs/52063295673/job/160981063876). Sem avanço de pacotes e bytes por 2,5 segundos com perda emulada de 100%. Após a restauração do tráfego, os dois lados voltaram a receber pacotes e sinal de áudio. Consulte as [medições](../benchmarks/alpha-1.md) para os limites do ensaio.

## Medições e validade

Na [execução de publicação](https://github.com/luckadev/blackwire/actions/runs/52061899815/job/160976708666), a entrega de oito mensagens variou de 72 a 849 ms. Os receptores registraram 25.440 e 29.760 amostras em 2.143 ms incluindo inicialização e coleta. O servidor recusou sinalização após revogação de permissão.

Na execução 52061283067, oito envios pela interface levaram de 142 a 852 ms até aparecerem na outra ponta, no mesmo runner. O teste de voz registrou 25.440 e 28.800 amostras recebidas, em 2.185 ms incluindo inicialização e coleta. Na troca para tela, o teste observou 30 quadros decodificados após a mudança de fonte. No piloto hospedado anterior, dois envios levaram 1.545 e 817 ms. São amostras pequenas em ambientes diferentes. Não estimam de forma confiável a latência de chamadas na internet, qualidade percebida, capacidade, consumo de bateria ou disponibilidade.

## Operação

GitHub público, runners padrão e Supabase Free dedicado em São Paulo. Custo adicional obrigatório de R$ 0 dentro das franquias. Na consulta agregada de 27/12/2026 às 05h30 UTC, o projeto registrou seis convidados no dia, de 24 permitidos. O banco ocupava 13.063.859 bytes segundo pg_database_size e as dez tabelas do esquema público tinham RLS habilitado. A maior parte dos testes usa infraestrutura descartável dentro do Actions. Sem Codespace ativo criado pelo projeto. Consumo mensal de tráfego, minutos e armazenamento não aferido neste relatório. Conferir os painéis e [limites](COSTS.md) antes de ampliar o uso. Nenhuma contratação automática.

A coordenação integrou frentes paralelas de infraestrutura e testes nativos, pesquisa de mídia, inspeção REA e revisão de acesso. As revisões foram feitas por agentes de software. Recursos usados incluem REA, Supabase, TDD, CI/CD, diagnóstico, revisão de código, design de interfaces, humanizer e a [skill de retomada](../.agents/skills/blackwire/SKILL.md). Consulte a [comparação técnica](../research/alternatives.md), [análise inicial](../research/reverse-engineering/001-rea.md) e [inspeção estática do pacote próprio](../research/reverse-engineering/002-bundle.md). Nenhuma inspeção de serviço privado de terceiros.

O [roteiro manual](QA.md) continua pendente. Atualize este relatório com evidências agregadas. Não registre credenciais, conteúdo de conversas, dados de cadastro nem gravações.
