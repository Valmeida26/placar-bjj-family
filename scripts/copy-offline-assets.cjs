const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const publicDir = path.join(rootDir, 'public');

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function copyFileSafe(src, dest) {
  if (!fs.existsSync(src)) {
    console.warn(`[offline-assets] Aviso: arquivo nao encontrado: ${src}`);
    return false;
  }
  ensureDir(path.dirname(dest));
  fs.copyFileSync(src, dest);
  return true;
}

function copyDirSafe(srcDir, destDir) {
  if (!fs.existsSync(srcDir)) {
    console.warn(`[offline-assets] Aviso: pasta nao encontrada: ${srcDir}`);
    return;
  }
  ensureDir(destDir);
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyDirSafe(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function removeDirSafe(dir) {
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

console.log('[offline-assets] Preparando assets 100% offline...');

// Limpa pastas antigas de OCR/PDF descontinuadas
removeDirSafe(path.join(publicDir, 'pdfjs'));
removeDirSafe(path.join(publicDir, 'tesseract'));
removeDirSafe(path.join(publicDir, 'tessdata'));

// 1. Áudio de fim de luta
copyFileSafe(
  path.join(rootDir, 'audio', 'alerta_fim_luta.mp3'),
  path.join(publicDir, 'audio', 'alerta_fim_luta.mp3')
);

// 2. Logos oficiais BJJ Family (branco para placar escuro e escuro para PDF branco)
copyFileSafe(
  path.join(rootDir, 'img', 'flags', 'logo-bjj-family-white-sem-fundo.png'),
  path.join(publicDir, 'img', 'logo-bjj-family-white-sem-fundo.png')
);
copyFileSafe(
  path.join(rootDir, 'img', 'flags', 'logo-bjj-family-removebg-preview.png'),
  path.join(publicDir, 'img', 'logo-bjj-family-dark.png')
);

// 3. Remove imagem PNG legada da assinatura (agora é 100% vetorial SVG no PDF)
const legacyWatermark = path.join(publicDir, 'img', 'assinatura-abraao-falcao-watermark.png');
if (fs.existsSync(legacyWatermark)) {
  fs.unlinkSync(legacyWatermark);
}

// 4. Fontes Oswald locais
copyDirSafe(
  path.join(rootDir, 'fonts', 'Oswald'),
  path.join(publicDir, 'fonts', 'Oswald')
);

console.log('[offline-assets] Concluido com sucesso!');
