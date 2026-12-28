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

A [segunda execução](https://github.com/luckadev/blackwire/actions/runs/52060499749/job/160972172924), no [commit 18896ee](https://github.com/luckadev/blackwire/commit/18896ee406478b4a11d9699e33b47f7dce95a2c1), passou em 27/12/2026. O runner confirmou a procedência do REA 7.2.0, as assinaturas do registro e as 133 dependências de execução antes de invocar a ferramenta. A análise isolada leu os 260.150 bytes de `dist/app.js`, visitou 69.532 nós de sintaxe, processou um arquivo e não registrou omissões ou falhas de parsing. O SHA-256 do arquivo foi `13833928815bdd3458010a014b38b9dc20257a22121c09db6d83728960098fe5`. O resultado vale para esse artefato. Uma nova compilação que mude o arquivo exige nova verificação.

## Avaliação alpha.1

A [execução de publicação](https://github.com/luckadev/blackwire/actions/runs/52061899815/job/160976708252) analisou 262.286 bytes, 70.221 nós e um arquivo, sem falhas ou omissões. O SHA-256 de app.js foi `9fb5371b1b6e7fa6b9f1daec4a8cc5582ea95b982368ec1472efa7be18aa52b0`. Uma [verificação independente](https://github.com/luckadev/blackwire/actions/runs/52062660967/job/160979052559) baixou o APK público sem credenciais e conferiu o mesmo SHA-256 em assets/app.js. A comparação se limita a esse arquivo e à tag v0.1.0-alpha.1.


## Avaliação alpha.2

A [inspeção da alpha.2](https://github.com/luckadev/blackwire/actions/runs/52065129340/job/160986976874) leu 270.572 bytes de JavaScript e percorreu 72.724 nós de sintaxe. Um arquivo processado, nenhum omitido e nenhuma falha de análise. O SHA-256 de `dist/app.js` foi `d2db3a17e410ded311b7d5a1f5df2268ca913885b0b1dd2d1d0c58b5adf79ba0`. O [verificador dos downloads](https://github.com/luckadev/blackwire/actions/runs/52065899455/job/160989329064) encontrou o mesmo hash em `assets/app.js` no APK. O [teste da atualização no Windows](https://github.com/luckadev/blackwire/actions/runs/52066286201/job/160990521993) confirmou o mesmo arquivo em `web/app.js` depois de instalar o EXE. A comparação cobre o JavaScript. A análise não inspecionou o código nativo como parte desse arquivo.

## Avaliação alpha.5

Na [execução de publicação](https://github.com/luckadev/blackwire/actions/runs/52153289938/job/161269088986), a ferramenta REA percorreu 76.674 nós de sintaxe do arquivo de 283.756 bytes, sem omissões nem erros de análise. O SHA-256 foi `7becccc4382e140a5a32353414a131c99c6fd797007705af671c5261d553217a`. O [verificador do APK](https://github.com/luckadev/blackwire/actions/runs/52154172897/job/161271865294) e o [teste com os EXEs](https://github.com/luckadev/blackwire/actions/runs/52154410083/job/161272631075) confirmaram o mesmo JavaScript após a publicação. A correspondência identifica a versão do arquivo. Não demonstra ausência de falhas, nem cobre a implementação dos componentes nativos.

## Avaliação alpha.6

Na [inspeção da publicação](https://github.com/luckadev/blackwire/actions/runs/52157776940/job/161283406338), a ferramenta REA percorreu 77.383 nós de sintaxe do JavaScript próprio empacotado. Foram 286.691 bytes, um arquivo analisado, zero arquivos ignorados e zero erros de leitura. O SHA-256 foi `9d6c65ae2287fce77ccc11167f6fa42203ac3bc7997c898034c26ca8ae8b533a`. O [teste do EXE](https://github.com/luckadev/blackwire/actions/runs/52157776940/job/161283406773) calculou o mesmo hash no diretório instalado. O [relatório de integridade](../../benchmarks/alpha-6.md) registra a verificação do arquivo no APK público. A inspeção não cobre os componentes nativos nem substitui uma auditoria independente.

## Integração de tela depois da alpha.6

A [inspeção em ambiente isolado](https://github.com/luckadev/blackwire/actions/runs/52163825134/job/161302709369) do [código integrado](https://github.com/luckadev/blackwire/commit/20ce3dab4df4d7c82a155939e700479ae2e5dca9) percorreu 78.730 nós de sintaxe em 291.256 bytes de `dist/app.js`. Um arquivo processado, nenhum ignorado e nenhum erro de leitura. SHA-256 `b40bb4be406474a4a8311bc41befb98d06a1d13498353a583b5cf36d8fd9ea40`.

O [teste no Windows](https://github.com/luckadev/blackwire/actions/runs/52163825107/job/161302709162) obteve o mesmo SHA-256 no arquivo instalado. Essa análise cobre as rotinas JavaScript da nova ponte. O código Java e a permissão do Android ficam fora do alcance do REA neste ensaio. Consulte [resultados e limites da projeção](../../benchmarks/android-projection.md).


## Reprodutor remoto e variante Android de teste

A [verificação REA](https://github.com/luckadev/blackwire/actions/runs/52168878247/job/161319016677) do [código do receptor](https://github.com/luckadev/blackwire/commit/5f068dddec6541a370a0663003efb4a58ff26d18) processou os 292.483 bytes de `dist/app.js` em ambiente sem rede ou credenciais. O analisador contou 79.127 nós de sintaxe em um arquivo, sem omissões nem erros de leitura. SHA-256 `11a7ba4b658ba9b28f525a2cad125f3c21325674afc135d66b691912ccdbe300`.

O [ensaio de encerramento de vídeo](../../benchmarks/remote-video-stop.md) cobre a reprodução no Chromium e no WebView2. O verificador de sintaxe não testa a aplicação em execução nem os componentes Java, o manifesto ou a assinatura do APK. Consulte [o escopo do pacote Android](../../docs/ANDROID-SCREEN.md).

A [cópia instalada no Windows](https://github.com/luckadev/blackwire/actions/runs/52168878231/job/161319016921) e a [variante de desenvolvimento no Android](https://github.com/luckadev/blackwire/actions/runs/52168878231/job/161319017164) apresentaram esse mesmo SHA-256. A identidade de teste usada nessa etapa foi substituída pela A7.

## Publicação da alpha.7

A [verificação da versão distribuída](https://github.com/luckadev/blackwire/actions/runs/52170688006/job/161326312420) encontrou o mesmo SHA-256 `11a7ba4b658ba9b28f525a2cad125f3c21325674afc135d66b691912ccdbe300` na [revisão publicada](https://github.com/luckadev/blackwire/tree/17c50e060f1064e12613a8ffcd84a0e8922ebc5f). O [verificador do APK](https://github.com/luckadev/blackwire/actions/runs/52172100459/job/161329356486) e o [teste do EXE instalado](https://github.com/luckadev/blackwire/actions/runs/52172138169/job/161329480100) confirmaram esse hash nos downloads públicos. Foram 292.483 bytes, 79.127 nós de sintaxe, um arquivo processado, zero ignorados e zero falhas de leitura.

## Microfone da candidata alpha.8

O [REA](https://github.com/luckadev/blackwire/actions/runs/52175146818/job/161339249562) processou somente o JavaScript empacotado pelo BLACKWIRE na [revisão de entrada de voz](https://github.com/luckadev/blackwire/tree/45239e075079616daf7b7a146bc6f8f1c1a71301). A análise sem rede processou um arquivo de 294.734 bytes com 79.735 nós de sintaxe, zero omissões e zero erros de leitura. SHA-256 `86f3e70327c88983305da02ad495a077576b56f451358df1dec1abbdbc63e754`. O arquivo cresceu 2.251 bytes frente à alpha.7. O resultado confirma a leitura do pacote e permite comparar os clientes. A [verificação de som](../../benchmarks/voice-entry.md) depende de executar a aplicação.

## Publicação da alpha.8

O [REA da publicação](https://github.com/luckadev/blackwire/actions/runs/52178500800/job/161350262107) confirmou o SHA-256 `86f3e70327c88983305da02ad495a077576b56f451358df1dec1abbdbc63e754`. O [arquivo do APK](https://github.com/luckadev/blackwire/actions/runs/52179559937) e o [arquivo instalado no Windows](https://github.com/luckadev/blackwire/actions/runs/52179635446) coincidiram com o pacote analisado. Consulte os [hashes da alpha.8](../../benchmarks/alpha-8.md).

## Pausa por participante

A [inspeção de 976ea65](https://github.com/luckadev/blackwire/actions/runs/52182619509/job/161363427684) leu os 298.028 bytes de `dist/app.js` e encontrou 80.756 nós na árvore sintática. Um arquivo processado, nenhum ignorado e nenhuma falha de análise. O SHA-256 `94701d2cf5d9daf0c4423b4bb5d46eeb704a36c8a86ec0a7282b4395ef081760` coincidiu com o [JavaScript instalado no Windows](https://github.com/luckadev/blackwire/actions/runs/52182619537/job/161363428033) e o [incluído no APK de teste](https://github.com/luckadev/blackwire/actions/runs/52182619537/job/161363428471). Esta conferência identifica o código empacotado. Os ensaios de transmissão e reprodução têm [relatório próprio](../../benchmarks/receiver-video.md).

## Preferência de vídeo na reconexão

A [inspeção de e667668](https://github.com/luckadev/blackwire/actions/runs/52184069577/job/161368100751) leu os 298.355 bytes de `dist/app.js`, com 80.870 nós e nenhuma falha de análise. O SHA-256 `34cb8fa8cb6a0d4eb66e62dfe26aee4dcca9e01b425eee16e2b53fe24c99f2f2` coincidiu com o [JavaScript instalado no Windows](https://github.com/luckadev/blackwire/actions/runs/52184069560/job/161368101206) e o [incluído no APK](https://github.com/luckadev/blackwire/actions/runs/52184069560/job/161368100887). Estes arquivos de desenvolvimento não substituíram os [instaladores públicos](../../benchmarks/alpha-8.md).

## Limite de quadros por destinatário

Na revisão [ae91127](https://github.com/luckadev/blackwire/commit/ae911273ed2839979c2859c8618edc3d08506a96), a [inspeção do JavaScript empacotado](https://github.com/luckadev/blackwire/actions/runs/52188255298/job/161381652620) analisou um arquivo de 301.796 bytes, com 81.944 nós na árvore sintática. Nenhum arquivo ignorado e nenhuma falha de análise. O SHA-256 `487633cc865cb7ab99be1dbfb115717fd435322af437c479271e72ca8b5dbb67` coincidiu com o código [instalado no Windows](https://github.com/luckadev/blackwire/actions/runs/52188255321/job/161381652403) e o [incluído no APK](https://github.com/luckadev/blackwire/actions/runs/52188255321/job/161381652746). A inspeção identifica o pacote desse ensaio. Consulte o [relatório de execução](../../benchmarks/receive-rate.md) para as taxas de quadros.


## Interface e sons da alpha.9

A [inspeção do pacote](https://github.com/luckadev/blackwire/actions/runs/52193391036/job/161398263007) analisou o arquivo gerado pelo próprio projeto, com 324.018 bytes, 87.450 nós de sintaxe, um arquivo processado, nenhum ignorado e nenhuma falha de leitura. O SHA-256 `4a7118a8f6f92d4fcd630504e91e55ffd78a80bb481334827727c2852c5e3d77` coincide com o observado nos clientes Windows e Android. [Publicação e verificação](../../benchmarks/alpha-9.md). A inspeção estática não mede desempenho nem comprova a ausência de vulnerabilidades.
