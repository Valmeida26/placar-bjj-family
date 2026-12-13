# SPEC v1 — Placar BJJ Family (Desktop Offline em React — 2 Telas)

- **Status**: Aprovada e concluída (v1 Windows pronta para `developer`)
- **Branch de trabalho**: `feature/react-offline-v1` (criada a partir de `developer`)
- **Branch de backup da versão anterior**: `feature/backup-developer-v1` (`3ece940`, salva local e no `origin`)

---

## 1. Decisões Mais Impactantes (Arquitetura e Produto)

1. **Stack 100% Offline (React 19 + TypeScript + Vite + Tailwind + Electron)**:
   - Substitui o legado HTML/Alpine/CDN por um aplicativo desktop instalável (NSIS `.exe` no Windows; pronto para `.dmg` no macOS), com protocolo interno `app://placar/`, fontes Oswald locais, áudio local, logos locais e ícone empacotado — **zero chamadas de rede**.
2. **Troca do Upload por Foto/PDF (OCR) pelo Chaveamento Espelhado Nativo + Arquivo `.bjjfamily`**:
   - OCR de PDFs/fotos foi descontinuado por fragilidade visual; substituído por um motor estruturado de chaves espelhadas (2 a 8 atletas + Absoluto 2 a 16 atletas) e portabilidade via arquivo único `.bjjfamily` (Windows ↔ Mac) com seleção de chaves, modo substituir/adicionar e opção de zerar placares.
3. **Vencedor Automático + Checks Rápidos (`✓`) com Proteção para Finalização**:
   - Ao zerar o tempo (`00:00`), o vencedor é definido automaticamente pelos pontos (empate fica sem efeito; ajuste pós-luta recalcula e revoga promoção na chave se voltar a empatar).
   - Para finalização ou decisão no empate, há checks compactos (`✓`) bloqueados antes do Play e com toggle para desmarcar; quando a luta encerra por finalização com tempo sobrando, ajustes de pontos posteriores preservam o vencedor da finalização.
4. **Motor Oficial CBJJE / IBJJF + Regra BJJ Family de 3 Atletas**:
   - **3 atletas**: `Semifinal 1` (`A × B`, `C` aguarda) → `Semifinal 2` (`Perdedor1 × C`); se `Perdedor1` vencer `C`, chave encerra direto (`V1` Ouro, `P1` Prata, `C` Bronze); se `C` vencer, ocorre a `Final` (`V1 × C`) e `P1` fica com Bronze.
   - **4 atletas**: 2 semifinais → Final + 2 bronzes automáticos (sem disputa de 3º).
   - **5 a 16 atletas**: Quartas/Oitavas com **BYEs distribuídos simetricamente** entre esquerda e direita + **Disputa de 3º Lugar** abaixo da Final.
   - **Edição segura**: corrigir nomes mantendo a contagem de atletas preserva 100% dos placares, vencedores e pódio (e bloqueia `Sortear Ordem` em chaves já iniciadas).
5. **PDF Oficial Sempre Limpo + A4 Paisagem Automático + Assinatura Vetorial**:
   - Imprime sempre a chave inicial em branco (nunca vaza placares/vencedores já ocorridos), com cabeçalho oficial, orientações a atletas/pais/convidados, regras de W.O. (10 min)/golpes proibidos/conduta, assinatura/marca d'água vetorial SVG (**Abraão Falcão — Faixa Preta 2º Grau — CBJJE • IBJJF**) e orientação **A4 Paisagem automática** para chaves de 9 a 16 atletas.
6. **Persistência Resiliente e Sincronização Instantânea (Tela 1 ↔ Tela 2)**:
   - Estado persistido em disco (`AppData\Roaming\BJJ Family - 2 Telas\scoreboard-state.json`) sobrevive a fechamento e reinício do PC, restaurando placares reais de lutas concluídas ao reabrir; sincronização IPC instantânea aguarda hidratação no boot para nunca sobrescrever dados salvos.

---

## 2. Especificação Visual e de UX (Tela 1 e Tela 2)

- **Identidade visual**: Fundo escuro (`#171717`), laranja oficial extraído do logo (**`#FF6A0D`**), fonte local **Oswald**, sem contorno/brilho no card de placar do vencedor (destaque apenas com `VENCEDOR` acima do nome + nome pintado em `#FF6A0D`).
- **Tela 1 (Controle do Juiz)**:
  - Barra superior limpa: `Montar Chave` / `Ver Chave`, seletor rápido de chaves, `Tela 2` e `Tela Cheia`.
  - Nomes, teclas `+2/+3/+4`, `-2/-3/-4` e placar centralizados entre si com espaçamento igual.
  - Relógio em caixa discreta (`shadow-xl`) com tempos oficiais **`2` (`02:00`), `3` (`03:00`) e `5` (`05:00`) minutos**, fase da luta com checks rápidos (`✓`) abaixo da seleção de tempo e botão dinâmico **`Próxima Luta`** / **`Próxima Chave`** (exibido somente após decisão da luta atual, com busca circular de chaves pendentes).
- **Tela 2 (Placar TV / Projetor)**:
  - Logo grande e cheio no centro, relógio compacto abaixo com a mesma fonte de fase da luta da Tela 1, sem badge de chave.
  - Placar na posição fixa (`pb-[14vh]`) e nome do atleta posicionado mais alto com amplo espaçamento entre nome e placar (`gap-[clamp(76px,13vh,155px)]`), centralizados.
- **Modal de Chaves**:
  - Layout espelhado (Esquerda → Final Centro ← Direita + 3º Lugar compacto abaixo da Final para 5+ atletas; chave de 2 atletas centralizada).
  - Slots cinza antes da luta, laranja `#FF6A0D` para vencedor e cinza apagado para perdedor.
  - Clique no card abre a luta no placar; clique no troféu marca/desmarca vencedor pausando relógio e sincronizando nomes em cascata.
  - `Importar chave de luta` e `Baixar chave de luta` visíveis na visualização/tela vazia e ocultos durante criação/edição; barra inferior de ações com `Nova Chave`, `Absoluto` (ao lado direito), `Imprimir Campeonato` e `Excluir Chave`.
  - Absoluto suporta **2 a 16 atletas** (todos os números de 2 a 16), divisões **Livre** e **Cruzador**, sem seletor de faixa, com **Puxar Medalhistas** e **Sortear Ordem**.

---

## 3. Critérios de Aceite Validados

- [x] Operação simples e intuitiva para usuários de nível básico/intermediário.
- [x] 100% offline (sem URLs externas no bundle `dist/`, instalador NSIS `.exe` autossuficiente).
- [x] Tempos oficiais respeitados (`2`, `3` e `5` minutos) + alerta sonoro ao fim da luta.
- [x] Sincronização instantânea Tela 1 ↔ Tela 2 ao editar pontos, nomes, relógio, vencedor e chaves.
- [x] Chaves de 2 a 8 atletas e Absoluto de 2 a 16 atletas com BYEs simétricos e pódio íntegro.
- [x] Exportação/importação `.bjjfamily` entre computadores (Windows/Mac) e impressão PDF limpa.
- [x] **Qualidade automatizada**: `npx tsc --noEmit` (0 erros), `npm test` (**34/34 testes passando** em 6 suítes, incluindo stress test de 66 torneios completos de 2 a 16 atletas e integração IPC 2 telas) e `npm run dist:win` (`Placar BJJ Family Setup 1.0.0.exe` gerado com sucesso).
