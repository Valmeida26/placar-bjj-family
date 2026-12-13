# 🥋 Placar BJJ Family — Desktop Offline (2 Telas)

Aplicativo desktop **100% offline** em **React 19 + TypeScript + Vite + Tailwind CSS + Electron**, desenvolvido para competições internas e externas da **BJJ Family – Escola de Jiu-Jitsu**.

## Funcionalidades (v1)

- **Duas Telas Sincronizadas em Tempo Real (Electron IPC)**:
  - **Tela 1 (Controle do Juiz)**: placar, nomes centralizados, botões `+2/+3/+4` e `-2/-3/-4` com trava pré-Play, cronômetro de `2`, `3` e `5` minutos, Play/Pause, fase da luta, checks rápidos (`✓`) para empate/finalização, avanço para `Próxima Luta` / `Próxima Chave` e gestão de chaves.
  - **Tela 2 (Placar TV / Projetor)**: logo grande e evidente no centro, nomes e placares dos dois atletas, destaque `VENCEDOR` em `#FF6A0D`, relógio compacto e fase da luta (abre automaticamente em tela cheia no segundo monitor quando conectado).
- **100% Offline e Instalável**:
  - Tailwind compilado localmente, fonte **Oswald** local, logos locais, alerta sonoro `alerta_fim_luta.mp3` local e instalador **Windows NSIS (`.exe`)** pronto em `release-builds/`.
  - Dados das chaves persistidos automaticamente em disco (sobrevivem a fechamento do app e reinício do PC).
- **Chaveamento Espelhado (CBJJE / IBJJF + Absoluto)**:
  - Chaves de **2 a 8 competidores** (incluindo regra de 3 atletas `Semifinal 1`/`Semifinal 2`, 2 bronzes automáticos em 4 atletas e Disputa de 3º Lugar em 5+).
  - **Absoluto** (Livre e Cruzador) para **2 a 16 competidores**, BYEs simétricos, sorteio de ordem e importação automática de medalhistas.
  - Edição de nomes preservando placares, vencedores e pódio já registrados.
- **Portabilidade `.bjjfamily` (Windows ↔ Mac)**:
  - **Baixar chave de luta** / **Importar chave de luta** em arquivo único `.bjjfamily` com seleção de chaves, modo substituir/adicionar e opção de zerar resultados ao transferir para outro tatame.
- **Impressão Oficial do Campeonato em PDF (100% Offline)**:
  - Sempre imprime a chave inicial limpa, com cabeçalho e logo, orientações a atletas/pais/convidados, chaves espelhadas em ordem (**A4 Paisagem automático** para 9–16 atletas), regras de W.O./conduta e assinatura vetorial **Abraão Falcão — Faixa Preta 2º Grau (CBJJE • IBJJF)**.

## Comandos

```bash
# Instalar dependências
npm install

# Rodar em modo desenvolvimento (Vite + Electron 2 telas)
npm run dev

# Executar todos os testes unitários e de integração
npm test

# Gerar build de produção web/assets offline
npm run build

# Gerar instalador Windows (.exe NSIS em release-builds/)
npm run dist:win

# Gerar instalador macOS (.dmg/.zip - executar em um Mac)
npm run dist:mac
```

## Fluxo de Desenvolvimento e AI SDD

Consulte [`AGENTS.md`](AGENTS.md), [`docs/DEV_RULES.md`](docs/DEV_RULES.md) e a especificação v1 em [`docs/sdd/SPEC-v1-react-offline.md`](docs/sdd/SPEC-v1-react-offline.md).
