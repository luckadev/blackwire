---
name: blackwire
description: Retomar o desenvolvimento, a auditoria e a distribuição de BLACKWIRE Rooms no repositório luckadev/blackwire. Use para $blackwire ou para o pedido de retomada do projeto.
---

# Retomada de BLACKWIRE Rooms

O alias conceitual é /blackwire. Não instale esta skill na máquina do proprietário. O repositório é a referência persistente.

1. Confirme proprietário, visibilidade e SHA de main no GitHub. Leia AGENTS.md, README.md, docs/DEVELOPMENT_STATE.md, docs/CURRENT_GOAL.md, docs/BLOCKERS.md, docs/ROADMAP.md, docs/CHANGELOG.md e SECURITY.md. Compare o checkpoint com os jobs reais. Corrija divergências antes de editar.
2. Escolha a primeira falha que impede comunicação real. Reproduza em nuvem. Distribua investigação, implementação e revisão independente com arquivos separados e critérios observáveis. Consulte fontes primárias, versão, licenças, custo e limites. Inspeção com REA somente em componentes próprios ou autorizados e sem dados pessoais.
3. Confira docs/ARCHITECTURE.md, docs/COSTS.md e server/GUESTS.md. Use apenas a infraestrutura dedicada gratuita. Não use o PC do proprietário para fontes, dependências, builds ou hospedagem. Não modifique outros projetos.
4. Preserve a interface preta, contraste, foco, controle por toque, preferências de movimento e avisos textuais. Não apresente botões sem função. Valide o caso de duas contas antes de ampliar o escopo.
5. Teste o caminho normal e a rejeição de requisições não autorizadas no servidor. Revise RLS, escopos, expiração e encerramento de mídia em bloqueio, troca de cargo, saída e perda de sessão. Remova credenciais, dados pessoais e mensagens dos registros.
6. Compare estatísticas RTP nos dois pares, amostras de áudio, quadros decodificados e reconexão. Identifique origem dos sinais, captura virtual e aparelho físico separadamente. Nunca deduza qualidade de voz de um contador de bytes. Meça antes de otimizar.
7. Execute Communication e Native clients em runners padrão públicos. Valide instalador, APK, certificado e licenças. Antes de publicar, confira docs/QA.md e docs/RELEASING.md, versão, SHA, integridade, SBOM e pendências. Proíba lançamento de binários inéditos sem os ensaios previstos. Não confunda uma chave efêmera de CI com a identidade de distribuição.
8. Atualize os cinco checkpoints, o relatório de testes e o changelog com links verificáveis. Use IMPLEMENTED, TESTED, VALIDATED, EXPERIMENTAL, IN DEVELOPMENT, PLANNED ou BLOCKED. Registre a próxima ação concreta. Pare ciclos sem progresso e preserve o estado real.
