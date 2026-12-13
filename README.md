# 🥋 Placar BJJ Family — Desktop Offline (2 Telas)

Aplicativo desktop **100% offline** em **React + TypeScript + Vite + Tailwind CSS + Electron**, desenvolvido para competições internas e externas da **BJJ Family – Escola de Jiu-Jitsu**.

## Funcionalidades (v1)

- **Duas Telas Sincronizadas em Tempo Real (Electron IPC)**:
  - **Tela 1 (Controle do Juiz)**: placar, nomes dos atletas, logo menor, botões `+2/+3/+4` e `-2/-3/-4` com trava antes do início da luta, cronômetro com seleção de `5`, `3` e `2` minutos, Play/Pause, upload de chaves e seletor de lutas.
  - **Tela 2 (Placar TV / Projetor)**: logo evidente e maior no centro, nomes e placares gigantes dos dois atletas e tempo de luta alinhado abaixo do logo (abre automaticamente em tela cheia no segundo monitor quando conectado).
- **100% Offline**: Tailwind compilado localmente, fonte **Oswald** local, logo local, alerta sonoro `alerta_fim_luta.mp3` local e motor de leitura de PDF/OCR (`pdfjs-dist` + `tesseract.js` com modelo Português `por.traineddata.gz`) embutidos no instalador.
- **Nomes Padrão**: Caso nenhum arquivo de chaves seja importado, exibe **`ATLETA 1`** e **`ATLETA 2`** por padrão.
- **Lutas Casadas (Foto ou PDF Offline)**:
  - Suba uma **Foto (PNG/JPG/WEBP)** ou **PDF** com as lutas casadas (`Atleta 1 x Atleta 2`).
  - Tela de conferência lado a lado (arquivo original × lista editável de chaves).
  - Campo seletor na Tela 1 para o juiz **escolher qualquer chave de luta**, navegar entre anterior/próxima e opção de **avanço automático ao zerar o placar**.

## Comandos

```bash
# Instalar dependências
npm install

# Rodar em modo desenvolvimento (Vite + Electron 2 telas)
npm run dev

# Executar testes unitários
npm test

# Gerar build de produção web/assets offline
npm run build

# Gerar instalador Windows (.exe NSIS em release-builds/)
npm run dist:win

# Gerar instalador macOS (.dmg/.zip - executar em um Mac)
npm run dist:mac
```

## Fluxo de Desenvolvimento e AI SDD

Consulte [`docs/DEV_RULES.md`](docs/DEV_RULES.md) e as especificações em [`docs/sdd/`](docs/sdd/).
