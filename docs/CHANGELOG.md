# Histórico de engenharia

## Ciclo de avaliação 0.1.0-alpha.2

* Reproduzido o [convite que não estabelecia mídia](https://github.com/luckadev/blackwire/actions/runs/52064183549/job/160983883450). O cliente tratava uma atualização do convite ainda pendente como desconexão. A [correção](https://github.com/luckadev/blackwire/actions/runs/52064472912/job/160984809280) preservou o convite e revogou o acesso na expulsão. Para ver o comportamento corrigido, o anfitrião precisa usar o cliente novo.
* Implementado o [painel de áudio](AUDIO.md). A [primeira execução](https://github.com/luckadev/blackwire/actions/runs/52064247841) mostrou a necessidade de detectar a ausência de APIs no teste sem navegador. A revisão incluiu a troca de saída simultânea à reconexão e o risco de reativar mídia depois do cancelamento. Agora as operações de saída de cada participante são serializadas e a reprodução fica silenciada até confirmar a rota.
* No [ensaio prolongado](https://github.com/luckadev/blackwire/actions/runs/52064061899/job/160983505311), a negociação automática substituiu os dois pares de conexão interrompidos. O teste verificou áudio e vídeo nos dois sentidos depois da recuperação. Uma falha temporária de sinalização não marca mais o transporte conectado como inativo. A recusa de permissão interrompe a conexão afetada.
* A avaliação Android passou a usar um pacote e um nome próprios para a segunda instalação, sem substituir a primeira.

## Ciclo de avaliação 0.1.0-alpha.1

* Criados o repositório público MIT, identidade monocromática, skill de retomada, clientes Windows e Android e o projeto gratuito dedicado. Ver [histórico da versão](../CHANGELOG.md).
* Aplicadas as migrações de esquema e convidados. A presença passou para uma tabela protegida. A confirmação de email foi preservada. O [piloto](https://github.com/luckadev/blackwire/actions/runs/52060586902) demonstrou comunicação entre duas sessões no servidor ativo.
* Corrigidos os caminhos do emulador, a atualização do painel de membros, o retorno após falha de conexão, a revogação de cargos e o teste do rótulo de push-to-talk. Ver [comunicação](https://github.com/luckadev/blackwire/actions/runs/52061283067) e [clientes](https://github.com/luckadev/blackwire/actions/runs/52061282897).
* Separadas a avaliação manual e a distribuição de longo prazo. O ambiente de assinatura permanente exige revisão do proprietário em main. [Critérios](RELEASING.md).
* Inspecionado o JavaScript próprio com REA. [Evidências, resultados e limitações](DEVELOPMENT_STATE.md).
* Publicada a [pré-release de avaliação](https://github.com/luckadev/blackwire/releases/tag/v0.1.0-alpha.1) pelo [Actions](https://github.com/luckadev/blackwire/actions/runs/52061899815) com sete arquivos verificados. A [suíte paralela](https://github.com/luckadev/blackwire/actions/runs/52061808500) passou após nova tentativa por erro de infraestrutura durante a inicialização do banco descartável.

## Após a pré-release

* Ampliado o teste de áudio para medir a energia das amostras recebidas, o silêncio durante o mute e a retomada. A [primeira medição](https://github.com/luckadev/blackwire/actions/runs/52062490342) falhou ao avaliar o resultado assíncrono. Após aguardar a conclusão de cada leitura de estatísticas, a [nova execução](https://github.com/luckadev/blackwire/actions/runs/52062727096) passou.
* Confirmados o [acesso público aos sete arquivos](https://github.com/luckadev/blackwire/actions/runs/52062660967) e a [conversa entre APK e Chromium](https://github.com/luckadev/blackwire/actions/runs/52062104149). Ambos usam identidades sintéticas no segundo ensaio. As rotinas de piloto consomem cota e não são executadas em pull requests.
* O [ensaio no Windows](https://github.com/luckadev/blackwire/actions/runs/52062691308) não conseguiu ler o identificador imediatamente após a indicação de rede. O teste agora espera o perfil e o estado de conexão separadamente. Na [segunda execução](https://github.com/luckadev/blackwire/actions/runs/52062950536), o EXE baixado da versão pública restaurou o perfil após a reinicialização e confirmou a saída e a desinstalação. Ver [relatório](DEVELOPMENT_STATE.md).
* A tag v0.1.0-alpha.1 permanece intacta. Os arquivos de teste e o registro de medições posteriores não alteraram os clientes publicados.
* Acrescentado à suíte o [ensaio de perda temporária de RTP](https://github.com/luckadev/blackwire/actions/runs/52063295673/job/160981063876). Os contadores de tráfego e a energia recebida voltaram a avançar nos dois sentidos. O código da aplicação permaneceu inalterado.
