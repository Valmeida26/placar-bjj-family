# SPEC v1 — Placar BJJ Family (Desktop Offline em React — 2 Telas)

- **Status**: Em validação final (Revisão 4 — Chaveamento Espelhado, `.bjjfamily`, PDF Limpo + Paisagem, 20 correções de QA)
- **Branch de trabalho**: `feature/react-offline-v1` (criada a partir de `developer`)
- **Branch de backup**: `feature/backup-developer-v1`

---

## 1. Visual e Controle de Vencedor (Tela 1 e Tela 2)

- **Cor laranja oficial do logo**: `#FF6A0D`.
- **Fonte 100% offline**: Oswald local (`fonts/Oswald/`).
- **Vencedor Automático + Check Rápido para Empate/Finalização**:
  - Ao encerrar o tempo (`00:00`), o sistema identifica automaticamente o vencedor por maior pontuação e atualiza se o juiz corrigir pontos pós-luta (voltando para sem vencedor e revogando a promoção na chave caso empate).
  - **Em caso de empate**: sem efeito de vencedor até decisão do árbitro.
  - **Checks rápidos (`✓`)** compactos ao lado da fase da luta no relógio (bloqueados antes do Play; clicar no `✓` já selecionado desmarca o vencedor). Quando a luta termina por finalização (`✓` com tempo restante), ajustar pontos depois preserva o vencedor da finalização.
- **Estilo do Vencedor**:
  - Sem contorno nem brilho no card de placar.
  - Exibe badge **`VENCEDOR`** acima do nome do atleta vencedor, pintando apenas o nome no **laranja oficial do logo (`#FF6A0D`)**.
- **Tela 1 (Juiz)**:
  - Barra superior limpa: `Montar Chave` / `Ver Chave`, seletor rápido de chaves, `Tela 2` e `Tela Cheia`.
  - Espaçamento igual entre Nome ↔ Botões (`+2/+3/+4`, `-2/-3/-4`) ↔ Placar, todos centralizados.
  - Caixa discreta do relógio (`shadow-xl`), fase da luta abaixo da seleção de tempo com os dois checks compactos e botão dinâmico **`Próxima Luta`** / **`Próxima Chave`** (exibido somente após a luta atual ter vencedor).
- **Tela 2 (TV)**:
  - Logo bem grande e evidente no centro, relógio compacto abaixo com a mesma fonte de fase da luta da Tela 1.
  - Fundo dos placares alinhado ao meio do timer, nomes centralizados acima dos placares, sem badge de chave.
- **Sincronização em Tempo Real**: instantânea entre Tela 1 e Tela 2 (IPC Electron + `BroadcastChannel` / `localStorage`), aguardando hidratação no boot para nunca sobrescrever dados persistidos.
- **Tempos oficiais do cronômetro**: **2 minutos (`02:00` / 120s)**, **3 minutos (`03:00` / 180s)** e **5 minutos (`05:00` / 300s)**.

---

## 2. Chaveamento Espelhado (CBJJE / IBJJF) e Absoluto

- **Descontinuado**: Upload de lutas por PDF/Foto/Texto e botão "Finalizar Campeonato".
- **Visualização Espelhada** (Esquerda → Final Centro ← Direita, com Disputa de 3º Lugar menor abaixo da Final para 5+ atletas):
  - Antes da luta: slots em cinza escuro; vencedor em laranja `#FF6A0D`; perdedor em cinza apagado.
  - Clicar diretamente no card da luta carrega ela no placar (sem botões `Colocar no Placar` / `Reabrir no Placar`).
  - Clicar no troféu do card define/desmarca o vencedor manualmente, pausando o relógio se for a luta atual e sincronizando nomes em tempo real se uma rodada anterior mudar.
  - **Editar chave** preserva 100% dos placares, vencedores e pódio quando a quantidade de competidores não muda (bloqueando `Sortear Ordem` em chaves já iniciadas e exibindo aviso claro se a quantidade mudar).
- **Chaves de Peso (2 a 8 competidores)**:
  - **2**: Final direta (🥇 Ouro, 🥈 Prata), card centralizado.
  - **3**: `Semifinal 1` (`A × B`, `C` aguarda) → `Semifinal 2` (`Perdedor1 × C`); se `Perdedor1` vencer `C`, chave encerra com `V1` Ouro, `P1` Prata, `C` Bronze; se `C` vencer, `Final` (`V1 × C`) define Ouro e Prata e `P1` fica com Bronze.
  - **4**: `Semifinal 1` + `Semifinal 2` → `Final` (🥇 Ouro, 🥈 Prata, 🥉🥉 2 Bronzes automáticos, sem disputa de 3º).
  - **5, 6, 7, 8**: Quartas com **BYEs distribuídos simetricamente** → Semifinais → Final + **Disputa de 3º Lugar** (🥇 Ouro, 🥈 Prata, 🥉🥉 2 Bronzes).
- **Campeonato Absoluto**:
  - Divisões: **Absoluto Livre** e **Absoluto Cruzador (Galo ao Leve)**, sem seletor de faixa.
  - Aceita de **2 a 16 competidores** (todos os números de 2 a 16 disponíveis), com distribuição simétrica de Oitavas/Quartas/BYEs, botão **Puxar Medalhistas** e **Sortear Ordem**.
- **Navegação inteligente**:
  - `Próxima Chave` e troca de tempo ao encerrar uma chave usam busca circular para ir à próxima chave ainda pendente.
  - Excluir todas as chaves exibe tela limpa com `Nova Chave`, `Absoluto` e `Importar chave de luta`.

---

## 3. Portabilidade Entre Computadores (`.bjjfamily`)

- **Baixar chave de luta** / **Importar chave de luta** (`.bjjfamily`) disponíveis na tela de visualização/vazia e ocultos durante criação/edição.
- Suporta selecionar chaves específicas, escolher **Substituir** ou **Adicionar** (sem colisão de IDs e preservando o título atual ao adicionar) e opção de **Zerar placares** ao carregar em outro tatame (Windows ou Mac).
- Valida arquivos corrompidos, vazios ou sem IDs com mensagens claras.

---

## 4. Impressão do Campeonato em PDF (100% Offline)

Geração nativa via Electron (`printToPDF` com `preferCSSPageSize: true`):
1. **Sempre imprime a chave inicial limpa** (sem placares ou vencedores já ocorridos).
2. **Cabeçalho**: Logo grande à esquerda, `BJJ FAMILY — Escola de Jiu-Jitsu` e título editável do campeonato.
3. **Orientações Breves**: *Orientações aos Atletas* e *Orientações aos Pais e Convidados*.
4. **Chaves Desenhadas em Ordem**: Formato espelhado com pódio em branco para preenchimento; **A4 Retrato** para chaves padrão (2 atletas centralizada) e **A4 Paisagem automático** (`@page landscape-page`) para chaves de 9 a 16 atletas.
5. **Orientações Finais**: Tolerância de 10 min para W.O., alerta de golpes proibidos com a frase *"Dê tudo de si pela vitória, mas nunca faça qualquer coisa para conquistá-la."*, conduta/espírito esportivo.
6. **Assinatura e Marca d'água vetorial SVG**: **Abraão Falcão** / **Faixa Preta 2º Grau** / **CBJJE • IBJJF** / faixa preta de professor com 2 graus.
