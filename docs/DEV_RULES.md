# Regras de Desenvolvimento — Placar BJJ Family

Este documento define as regras obrigatórias de fluxo Git, aprovações e metodologia de desenvolvimento assistido por IA (**AI SDD — Spec-Driven Development**) para este repositório.

## 1. Fluxo de Branches (4 Camadas)

O repositório segue estritamente a estrutura de 4 branches:

1. `main` / `master` — Produção estável (releases publicadas).
2. `release` — Homologação / preparação de versão antes de subir para `main`/`master`.
3. `developer` — Integração principal de desenvolvimento.
4. `feature/<tarefa-da-feature>` — Branch de trabalho sempre criada **a partir da `developer`** (ou outra branch informada pelo usuário).

### Criação de branches `feature/*`
- Quando o usuário pedir para criar uma nova `feature/*`, **pode criar diretamente sem pedir autorização**, mas **sempre perguntar primeiro a partir de qual branch** ela deve ser criada (caso o usuário ainda não tenha especificado).

### Backup obrigatório
- `feature/backup-developer-v1` mantém uma cópia intacta da branch `developer` anterior à migração para React Desktop Offline.

## 2. Regra de Commits e Promoção

- **Ordem obrigatória de fluxo**:
  `feature/<tarefa>` → `developer` → `release` → `main` / `master`.
- **Aprovação obrigatória antes de TODO commit**:
  - **NUNCA** executar `git commit` automaticamente sem aprovação prévia e explícita do proprietário do repositório.
  - Antes de qualquer commit, apresentar: lista de arquivos modificados/criados, resumo das mudanças, resultado dos testes/builds e a mensagem de commit sugerida, aguardando confirmação.

## 3. Modelo de Desenvolvimento: AI SDD (Spec-Driven Development)

Toda feature ou alteração relevante deve seguir o ciclo SDD:

1. **Especificação (`docs/sdd/SPEC-*.md`)**:
   - Definir contexto, requisitos funcionais, requisitos visuais, requisitos técnicos/offline, casos de borda e critérios de aceite verificáveis antes de escrever código.
2. **Plano Técnico**:
   - Estruturar arquitetura, componentes, contratos de estado/IPC e plano de testes a partir da Spec.
3. **Implementação Guiada pela Spec**:
   - Implementar exatamente o escopo especificado, sem desvios não acordados e mantendo fidelidade visual e funcional.
4. **Verificação Contra os Critérios de Aceite**:
   - Executar testes automatizados (unitários + build) e validar manualmente cada critério listado na Spec.
5. **Revisão e Aprovação de Commit**:
   - Apresentar evidências de verificação e aguardar aprovação expressa para commitar na branch `feature/...`.
