# Primeira chave Android

**Estado experimental.** Este procedimento foi revisado estaticamente. Nenhuma assinatura de distribuição foi criada durante a preparação deste guia. O script só atende à primeira emissão em `luckadev/blackwire`. Não o use para rotação, recuperação nem substituição de uma chave existente.

## Viabilidade e custo

O [token do GitHub Actions](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#permissions) não oferece escrita nos secrets de ambiente. A [lista de permissões configuráveis do Codespaces](https://docs.github.com/en/codespaces/managing-your-codespaces/managing-repository-access-for-your-codespaces#setting-additional-repository-permissions) também não inclui essa permissão. A [API de gravação](https://docs.github.com/en/rest/actions/secrets#create-or-update-an-environment-secret) requer autorização independente com `Environments: write`. O script ainda usa `Actions: read` para [conferir as regras de deploy](https://docs.github.com/en/rest/deployments/branch-policies#list-deployment-branch-policies). O token padrão do Codespaces serve apenas para comparar a revisão atual da branch.

O [GitHub Free pessoal](https://docs.github.com/en/billing/concepts/product-billing/github-codespaces#free-quota) inclui 120 horas de núcleo e 15 GB-mês de armazenamento por mês. Em dois núcleos, uma hora de uso consome duas horas da franquia. Use apenas com saldo suficiente e sem possibilidade de cobrança excedente. Se o saldo ou o bloqueio de cobrança não puder ser confirmado, não inicie o Codespace. Um ambiente parado ainda pode consumir armazenamento. O script não consulta o faturamento.

## Preparação pelo proprietário

1. Revise o commit de `main`, incluindo este script, o [workflow de lançamento](../../.github/workflows/release.yml), a configuração do Codespaces e qualquer automação de inicialização. Use uma única sessão confiável. Não use uma branch de terceiros nem um ambiente compartilhado. Se uma chave Android já existir em qualquer lugar, preserve essa identidade e interrompa o procedimento.
2. O [ambiente protegido](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments#required-reviewers) `android-release` deve estar vazio. Configure pelo menos um revisor obrigatório e apenas a branch `main` em **Selected branches and tags**, sem tags. O GitHub permite revisores obrigatórios para repositórios públicos no plano Free. Se bloquear autoaprovação, outro revisor precisará aprovar os lançamentos.
3. O procedimento usa dois [secrets pessoais do Codespaces](https://docs.github.com/en/codespaces/managing-your-codespaces/managing-your-account-specific-secrets-for-github-codespaces), temporários e restritos exclusivamente a este repositório. `BW_ANDROID_PROVISIONER` contém um token pessoal refinado do proprietário, com a menor validade possível, acesso somente a este repositório e as permissões acima. `BW_ANDROID_RECOVERY` contém uma senha aleatória independente de pelo menos 32 caracteres em uma única linha, já guardada no cofre privado do proprietário. Use os controles do GitHub. Nunca cole esses valores em conversas, issues, arquivos, argumentos ou saídas de terminal.
4. Crie um Codespace temporário pelo navegador em uma cópia limpa de `main`. Use uma imagem confiável com JDK, GitHub CLI, GnuPG, OpenSSL, jq, git e utilitários Linux. Não execute outras aplicações nem inicie outro Codespace enquanto os secrets temporários estiverem disponíveis. O script verifica as [variáveis do Codespaces](https://docs.github.com/en/codespaces/developing-in-a-codespace/default-environment-variables-for-your-codespace), o diretório, a conta, o identificador do repositório e o commit atual. Esses controles evitam erros de destino. Não são uma prova independente de que o host é seguro.

## Operação manual em nuvem

Somente após incorporar e revisar o script em `main`, no terminal interativo do Codespace, a partir da raiz do repositório, o comando de primeira emissão é

```bash
bash ops/android/provision.sh --provision
```

O [keytool](https://docs.oracle.com/en/java/javase/17/docs/specs/man/keytool.html) gera um PKCS12 com RSA de 3072 bits e validade de 12.000 dias, acima dos [25 anos recomendados no Android](https://developer.android.com/studio/publish/app-signing#considerations). A senha aleatória do keystore também protege a chave, conforme a recomendação do Android. A área de trabalho dos segredos em claro fica em memória, fora do checkout. Antes da primeira gravação, o script cria uma [cópia cifrada com GnuPG](https://www.gnupg.org/documentation/manuals/gnupg/Operational-GPG-Commands.html) em uma pasta temporária privada do Codespace. Confere a recuperação dos bytes sem exibi-los.

O [GitHub CLI](https://cli.github.com/manual/gh_secret_set) lê os valores pela entrada padrão e grava os cinco nomes do [guia de publicação](../../docs/RELEASING.md) no ambiente protegido. O keystore é o último. O script confere somente os nomes após a escrita. O GitHub não devolve o valor desses secrets. A API de criação também permite substituição e não oferece uma transação conjunta para os cinco nomes. Não execute sessões concorrentes nem altere o ambiente durante esta operação. Em falha parcial, preserve a cópia cifrada e revise os metadados antes de qualquer recuperação. Não repita a geração.

## Depois da emissão

- Revogue o token temporário e remova os dois secrets pessoais do Codespaces. Os cinco secrets do ambiente `android-release` devem permanecer.
- Guarde a cópia cifrada fora do Codespace em armazenamento privado autorizado na nuvem, com a senha de recuperação protegida separadamente. O script não envia essa cópia a nenhum serviço. O arquivo temporário será perdido ao excluir o Codespace. Não use Git, releases ou artefatos de CI como cofre.
- Confira em ambiente remoto confiável que a recuperação do backup funciona e guarde o SHA-256 público do certificado em canal independente. Só então exclua o Codespace e confira a franquia. Antes de distribuir, compare o certificado do APK com o SHA-256 guardado e cumpra os testes e aprovações do lançamento.
