# Publicações do BLACKWIRE

## Candidata 0.1.0-alpha.6

O fluxo [evaluation.yml](../.github/workflows/evaluation.yml) aceita apenas a alpha.6. A publicação exige confirmação do proprietário e todos os testes da execução. A identidade Android termina em .alpha6.test. O teste de coexistência deve instalar as cinco avaliações anteriores com hashes verificados antes da candidata. O EXE utiliza a mesma pasta. Os testes com duas pessoas continuam pendentes. Não reutilize as chaves temporárias.

Após a publicação, confira os sete arquivos do manifesto da execução, a etiqueta, os hashes e a assinatura de teste antes de atualizar os links. Enquanto a verificação da nova versão estiver em andamento, o verificador anterior permanece vinculado à alpha.5.

## Pacotes para avaliação manual

A [avaliação 0.1.0-alpha.5](https://github.com/luckadev/blackwire/releases/tag/v0.1.0-alpha.5) foi publicada com [evaluation.yml](../.github/workflows/evaluation.yml). Só o proprietário pode iniciar a publicação na ponta de main. A confirmação explícita dispara a auditoria, a inspeção REA, os testes do servidor e de comunicação entre processos, a [chamada Android e Chromium](ANDROID-CALL.md), a [reprodução no Windows](WINDOWS-AUDIO.md), a compilação e os testes nativos. O job que publica não compila código. Ele recupera os artefatos da mesma execução, compara os tamanhos e hashes com a API do GitHub e verifica a tag. Os artefatos temporários expiram em um dia. Confira a aba Releases e o log final de publicação. Se houver um rascunho ou uma tag existente, pare e confira o destino e os hashes. Não substitua binários publicados.

A identidade Android de teste é separada. O identificador da alpha.5 termina em .alpha5.test e o emulador precisa listar as cinco instalações ao mesmo tempo. O instalador Windows mantém o AppId anterior. A chave só existe no runner temporário. O instalador Windows não é assinado. Antes de instalar consulte a [matriz manual](QA.md) e os [limites](BLOCKERS.md). Ao detectar problema grave, interrompa a distribuição, comunique o problema e publique a correção em uma nova versão. A desinstalação pode apagar o acesso de convidados.

Para conferir novamente os sete arquivos da alpha.5 sem instalá-los, execute [Verify public alpha downloads](../.github/workflows/verify-downloads.yml) na main. O verificador não recebe permissão de escrita. Compara o manifesto com o hash publicado, o conteúdo dos pacotes, a assinatura de teste do APK, o código distribuído e as dependências informadas no inventário. Não altere os hashes de referência para fazer uma divergência desaparecer. Investigue a origem e confirme a tag antes de atualizar o verificador para outra versão.

### Atualização manual das avaliações

Confira o arquivo SHA256SUMS da [versão escolhida](https://github.com/luckadev/blackwire/releases). Veja também os [resultados da alpha.5](../benchmarks/alpha-5.md). No Windows, encerre o cliente antes de executar o instalador. O [ensaio anterior da alpha.1 para a alpha.2](https://github.com/luckadev/blackwire/actions/runs/52066286201/job/160990521993) manteve o perfil. O [ensaio com a alpha.2 e a alpha.3](https://github.com/luckadev/blackwire/actions/runs/52144518934/job/161240885553) também confirmou a continuidade da sessão e a saída após a atualização. O [teste da alpha.3 para a alpha.4](https://github.com/luckadev/blackwire/actions/runs/52149642165/job/161257304130) conferiu o mesmo acesso de convidado, encerrou a sessão e confirmou a saída após abrir de novo. O [ensaio da alpha.4 para a alpha.5](https://github.com/luckadev/blackwire/actions/runs/52154410083/job/161272631075) preservou o mesmo convidado, confirmou a saída e removeu a instalação no runner. Evite voltar para binários anteriores com os mesmos dados sem testar a compatibilidade. Se a versão falhar, feche o cliente, preserve os dados e consulte os avisos da versão. Não há reversão automática.

No Android, use o ícone **BLACKWIRE A5**. Os cinco APKs têm perfis e chaves separados. A instalação não migra sessões. Mantenha os aplicativos antigos caso precise das contas de convidado que ficaram neles.

## Distribuição com identidade Android permanente

O [workflow de publicação](../.github/workflows/release.yml) roda apenas por solicitação manual na branch `main` de `luckadev/blackwire`. Um push não publica binários. Somente o último job recebe permissão de escrita no conteúdo do repositório.

## Antes de iniciar

1. Revisar o código, dependências, distribuição de componentes de terceiros e capacidade do serviço gratuito. Definir a versão em `package.json`, atualizar o lockfile e incluir a versão no `CHANGELOG.md`. As versões de 0.1.0-alpha.1 até 0.1.0-alpha.5 são reservadas para avaliações. Não reutilize as tags. O fluxo aceita sufixos numerados `alpha`, `beta` ou `rc`, por exemplo `0.2.0-beta.1`. Incluir a licença na raiz. Não criar a tag antecipadamente.
2. Na versão candidata em `main`, conferir os jobs de [Communication](../.github/workflows/verify.yml) e [Native clients](../.github/workflows/native.yml). Se um filtro de caminhos impediu a execução, iniciar o workflow correspondente em `main` antes de editar a documentação. Ambos precisam concluir no mesmo SHA. O verificador consulta [execuções do GitHub](https://docs.github.com/en/rest/actions/workflow-runs), exige sucesso em todos os jobs da última execução elegível de cada fluxo e rejeita resultados de pull requests, forks e outras branches.
3. Usar dois clientes independentes e autorizados para os testes manuais da tabela abaixo. Registrar o SHA completo em `docs/QA.md`. Não incluir dados pessoais, gravações, mensagens, SDP, endereços IP ou credenciais. Identificar versões dos sistemas e indicar quando o equipamento for virtual. A captura sintética usada nos testes de transporte não comprova que alguém ouviu a chamada.
4. Gravar a avaliação em `main`. Entre o commit testado e a publicação só podem mudar arquivos Markdown em `docs/` e o `CHANGELOG.md` da raiz. Qualquer outra diferença exige novos testes e novo registro. Revisar o documento e o diff antes de confirmar.
5. Usar um ambiente GitHub protegido chamado `android-release`, restringir o deploy a `main` e aplicar revisão humana onde o plano gratuito permitir. Auditar as ações fixadas por SHA e os scripts antes de liberar a chave. Seguir as [orientações de segurança do GitHub](https://docs.github.com/en/actions/reference/security/secure-use).

## Registro de validação

O arquivo `docs/QA.md` deve conter, em linhas separadas, `TESTED_SHA` seguido de um espaço e dos 40 caracteres hexadecimais do commit, `TAG` seguido de um espaço e de `v` mais a versão, e `RESULT PENDING` enquanto houver pendências. Usar `RESULT PASS` somente ao concluir a revisão. Para cada código abaixo, criar uma linha no formato `- [ ] WINDOWS`. Após o teste, marcar com `[x]` e acrescentar na mesma linha um espaço e uma descrição concreta do resultado com pelo menos 12 caracteres. O workflow confere formato, revisão e resultados de CI. A pessoa que confirma a publicação responde pelo teor das observações.

| Código | O que verificar |
| --- | --- |
| WINDOWS | Instalar, abrir, recusar permissões, testar atualização quando disponível e remover no Windows 11 x64 |
| ANDROID | Instalar em ARM64, iniciar, conceder e recusar permissões, alternar câmera, suspender e retomar |
| MESSAGES | Duas contas, aceite de amizade, DM, grupo, comunidade, entrega e histórico sem duplicação |
| VOICE | Ouvir cada interlocutor, testar mudo e confirmar liberação do microfone |
| VIDEO | Conferir imagem recebida de cada lado e desligamento da câmera |
| SCREEN | Selecionar uma janela no Windows, cancelar, transmitir e interromper a captura |
| RECONNECT | Interromper o acesso à rede, retomar e conferir mensagens e mídia |
| ACCESS | Testar convites, acesso de terceiros, bloqueio, remoção e restrições dos convidados |
| LIVE | Transmitir e assistir com espectadores autorizados, depois encerrar. Anotar a quantidade de participantes |
| SESSIONS | Compartilhar referências permitidas e confirmar que a reprodução segue os controles da fonte |

## Assinatura e execução

O [build Android](../apps/android/README.md) exige cinco Secrets no ambiente protegido. Usar uma chave de distribuição persistente, manter uma cópia de segurança sob controle do responsável e conferir a impressão digital por um canal independente. Nunca publicar a chave ou usar a chave efêmera de testes.

| Secret | Conteúdo |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | Keystore codificado em Base64 |
| `ANDROID_KEYSTORE_PASSWORD` | Senha do keystore |
| `ANDROID_KEY_ALIAS` | Identificador da chave |
| `ANDROID_KEY_PASSWORD` | Senha da chave |
| `ANDROID_CERT_SHA256` | SHA-256 do certificado esperado, com ou sem separadores de dois pontos |

No GitHub Actions, abrir **Publish verified prerelease**, selecionar **Run workflow** em `main` e confirmar a revisão. O GitHub precisa reconhecer a função `maintain` ou `admin`. O fluxo usa o número da execução como `versionCode`. Confirmar que ele superará o último publicado, sobretudo após recriar ou renomear o workflow. Em falha, investigar e iniciar outra execução manual. Repetições parciais não publicam.

Os dois clientes usam a mesma compilação web. O [instalador Inno Setup](../apps/desktop/README.md) passa por instalação, abertura e remoção no runner Windows. O APK universal inclui ARM64 por usar DEX sem bibliotecas nativas. O script Android valida assinatura, certificado, versão, alinhamento e conteúdo. O emulador do fluxo nativo testa um APK de teste separado. Os artefatos intermediários ficam disponíveis por um dia. Em um repositório público, tratar esses artefatos como públicos.

## Verificação e atualização

A publicação prepara um [rascunho](https://cli.github.com/manual/gh_release_create) e compara nomes, tamanhos e [digests dos arquivos no GitHub](https://docs.github.com/en/rest/releases/assets) antes e depois da publicação. A avaliação inclui também NOTICES.txt. Os anexos esperados são o EXE x64, o APK universal, a licença, o changelog, `SHA256SUMS` e `SBOM.cdx.json`. O inventário CycloneDX parte de [npm sbom](https://docs.npmjs.com/cli/v11/commands/npm-sbom/) sem dependências de desenvolvimento, incorpora as bibliotecas do manifesto .NET e registra os hashes dos dois instaladores. Não cobre todas as ferramentas de compilação, o WebView do sistema ou serviços externos.

A criação do rascunho e a publicação são operações separadas. Uma falha pode deixar um rascunho para inspeção ou ocorrer depois da publicação. Conferir a tag, o commit e todos os arquivos. Se surgir divergência, interromper a distribuição, avisar os usuários e investigar. Não sobrescrever versões publicadas. Preparar nova versão com os testes refeitos.

O EXE não tem assinatura Authenticode do projeto e o Windows pode exibir um aviso. Baixar cada atualização manualmente pela página oficial e comparar o SHA-256, por exemplo com `Get-FileHash -Algorithm SHA256 .\Blackwire-Windows-x64.exe`. A soma ajuda a detectar corrupção, mas não comprova autoria se o próprio repositório estiver comprometido. Android exige a mesma chave e um código de versão maior. Se uma correção exigir reverter o código, publicar outra versão compatível com o estado dos dados, sem forçar downgrade ou apagar o perfil.
