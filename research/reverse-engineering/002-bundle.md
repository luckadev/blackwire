# Inspeção estática de dist/app.js

A [workflow de inspeção](../../.github/workflows/inspection.yml) usa um runner temporário Ubuntu 24.04. O único alvo é o JS empacotado neste repositório. A [operação oficial do REA](https://github.com/morluto/rea/blob/b945c9c83362fc49e12082378d09f77b2a386544/docs/ci-analysis.md) exige um diretório. Por isso o runner cria uma pasta vazia, copia `dist/app.js` e compara os bytes com o arquivo original. Não executa o aplicativo.

## Procedência e inventário

A etapa usa [rea-agents 7.2.0](https://github.com/morluto/rea/releases/tag/rea-agents-7.2.0), publicado no [registro npm](https://registry.npmjs.org/rea-agents/7.2.0). A versão 7.1.0 do estudo inicial continua documentada no [registro anterior](001-rea.md). A revisão da versão 7.2.0 conferiu os seguintes identificadores.

| Item | Valor |
| --- | --- |
| Commit da release | `b945c9c83362fc49e12082378d09f77b2a386544` |
| Blob do lockfile | `87fd45d6693a64970f82f88c8283e8c5d30590ec` |
| Blob da licença MIT | `2d476d24fa5a9ae2ab35e5fd121494049eb2ee5d` |
| Blob de scripts/rea.mjs | `85b4383b822a5a7b3dd8a91ab83275ab001fae77` |
| Integridade npm | `sha512-cI5q3PhNHIhvpKtY3tqkIDcdfo79S2gcM3xtzzkkz1YYqEyfk7uvu20niLCqvMqyS4Eel03cEfxzg3xj8Ku4pg==` |

O [lockfile oficial](https://github.com/morluto/rea/blob/b945c9c83362fc49e12082378d09f77b2a386544/package-lock.json) tem 44 dependências diretas obrigatórias. A árvore de execução inclui 133 entradas obrigatórias com subdependências, sem contar a CLI. Todas têm origem no registro npm e integridade SHA-512. Nenhuma dessas entradas exige script de instalação declarado no lock. A licença da dependência aninhada [commander 2.0.0](https://github.com/tj/commander.js/blob/2.0.0/Readme.md) consta no README da versão. O REA tem [licença MIT](https://github.com/morluto/rea/blob/b945c9c83362fc49e12082378d09f77b2a386544/LICENSE) e mantém [avisos de terceiros](https://github.com/morluto/rea/blob/b945c9c83362fc49e12082378d09f77b2a386544/THIRD_PARTY_NOTICES.md). A ferramenta não faz parte dos instaladores.

## Condições de execução

O [verificador](../../.github/inspection/verify.mjs) deriva um lock v3 temporário do arquivo fixado, preserva as versões aninhadas e acrescenta a CLI como dependência do projeto de inspeção. O npm omite dependências opcionais, inclusive Frida, e ignora scripts de instalação. O verificador exige a lista esperada de pacotes, suas versões e integridades. A [verificação de assinaturas do npm](https://docs.npmjs.com/cli/v11/commands/npm-audit/#audit-signatures) confere assinaturas do registro e atestações. O verificador exige a atestação SLSA da CLI vinculada ao repositório, ao workflow de publicação, ao commit e ao digest do pacote.

Somente após essas verificações o runner pode executar a CLI com usuário sem privilégios, ambiente limpo e rede isolada. O relatório bruto permanece no runner efêmero. O resumo de sucesso contém caminho, SHA-256, bytes, contagem de arquivos, falhas de análise e nós de sintaxe visitados. Uma falha de verificação ou isolamento interrompe o fluxo. A conclusão do parser não comprova semântica completa, segurança nem comunicação entre dispositivos.

Os resultados devem ser conferidos nas [execuções do GitHub Actions](https://github.com/luckadev/blackwire/actions/workflows/inspection.yml). O arquivo de workflow sozinho não comprova execução.

## Validação remota

A [primeira tentativa](https://github.com/luckadev/blackwire/actions/runs/52060422075) parou antes de carregar a CLI. O npm valida o grafo opcional mesmo com `--omit=optional`. Sem o override de `minimatch` no [manifesto da versão](https://github.com/morluto/rea/blob/b945c9c83362fc49e12082378d09f77b2a386544/package.json), a resolução pedia 10.2.6, ausente do lock. A derivação passa a preservar o override oficial 11.0.10. O pacote opcional continua excluído da instalação.
