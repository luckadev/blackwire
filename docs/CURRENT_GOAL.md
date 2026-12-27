# Próximo ciclo

A [avaliação v0.1.0-alpha.1](https://github.com/luckadev/blackwire/releases/tag/v0.1.0-alpha.1) foi publicada a partir de 1d247e0 pelo [GitHub Actions](https://github.com/luckadev/blackwire/actions/runs/52061899815). Os binários são um pacote Android .test com chave descartável e EXE sem assinatura reconhecida. O código posterior em main não altera esses downloads.

Validar [o primeiro percurso entre pessoas](QA.md) no Windows 11 e em Android ARM64. Medir recepção nos dois sentidos, escuta, captura, troca de rede e retorno da conversa. Um teste automatizado com mídia sintética não conclui essa etapa. Os testes de áudio sintético, consentimento e retomada de sessão no Android já têm [evidências](DEVELOPMENT_STATE.md). O [ensaio de interrupção curta de RTP](../benchmarks/alpha-1.md) passou em ambos os sentidos. A próxima verificação de rede envolve interrupções prolongadas com renegociação ICE, mudança de rota e redes com NAT restritivo. Não atribuir o resultado ao Galaxy S24 FE ou a redes móveis reais.

Preservar os limites de [custo](COSTS.md) e [acesso](BLOCKERS.md). Não ampliar a sala de mídia sem ensaios de capacidade. Só iniciar a distribuição com identidade estável após a autorização de assinatura, os testes e a revisão das licenças.
