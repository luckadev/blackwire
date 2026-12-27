# Histórico de engenharia

## Ciclo de avaliação 0.1.0-alpha.1

* Criados o repositório público MIT, identidade monocromática, skill de retomada, clientes Windows e Android e o projeto gratuito dedicado. Ver [histórico da versão](../CHANGELOG.md).
* Aplicadas as migrações de esquema e convidados. A presença passou para uma tabela protegida. A confirmação de email foi preservada. O [piloto](https://github.com/luckadev/blackwire/actions/runs/52060586902) demonstrou comunicação entre duas sessões no servidor ativo.
* Corrigidos os caminhos do emulador, a atualização do painel de membros, o retorno após falha de conexão, a revogação de cargos e o teste do rótulo de push-to-talk. Ver [comunicação](https://github.com/luckadev/blackwire/actions/runs/52061283067) e [clientes](https://github.com/luckadev/blackwire/actions/runs/52061282897).
* Separadas a avaliação manual e a distribuição de longo prazo. O ambiente de assinatura permanente exige revisão do proprietário em main. [Critérios](RELEASING.md).
* Inspecionado o JavaScript próprio com REA. [Evidências, resultados e limitações](DEVELOPMENT_STATE.md).
* Publicada a [pré-release de avaliação](https://github.com/luckadev/blackwire/releases/tag/v0.1.0-alpha.1) pelo [Actions](https://github.com/luckadev/blackwire/actions/runs/52061899815) com sete arquivos verificados. A [suíte paralela](https://github.com/luckadev/blackwire/actions/runs/52061808500) passou após nova tentativa por erro de infraestrutura durante a inicialização do banco descartável.

## Após a pré-release

* Ampliado o teste de áudio para medir a energia das amostras recebidas, o silêncio durante o mute e a retomada. Consultar o job de comunicação do respectivo commit para ver o resultado.
