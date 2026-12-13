import { BJJ_LOGO_ORANGE, Bracket, BracketMatch } from '../types/scoreboard';
import { buildMirroredLayout, createBracket } from './bracketEngine';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function fetchImageAsDataUrl(relativePath: string): Promise<string> {
  try {
    const url = new URL(`./${relativePath.replace(/^\/+/, '')}`, window.location.href).toString();
    const res = await fetch(url);
    if (!res.ok) return '';
    const blob = await res.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => resolve('');
      reader.readAsDataURL(blob);
    });
  } catch {
    return '';
  }
}

/**
 * Assinatura vetorial limpa (sem ruído de foto):
 * Abraão Falcão
 * Faixa Preta 2º Grau
 * CBJJE • IBJJF
 * Faixa Preta de Professor (ponta vermelha com bordas brancas e 2 graus brancos)
 */
function buildSignatureSvg(widthPx = 300): string {
  return `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 132" width="${widthPx}" style="display:block;max-width:100%;height:auto;">
      <!-- Nome -->
      <text x="210" y="34" text-anchor="middle"
            font-family="'Segoe Script', 'Brush Script MT', Georgia, 'Times New Roman', serif"
            font-style="italic" font-weight="700" font-size="34" fill="#171717">
        Abraão Falcão
      </text>

      <!-- Faixa Preta 2º Grau -->
      <text x="210" y="64" text-anchor="middle"
            font-family="Georgia, 'Times New Roman', serif"
            font-style="italic" font-weight="600" font-size="19" fill="#262626">
        Faixa Preta 2º Grau
      </text>

      <!-- CBJJE • IBJJF -->
      <text x="210" y="88" text-anchor="middle"
            font-family="'Segoe UI', Arial, sans-serif"
            font-weight="800" font-size="14" letter-spacing="2">
        <tspan fill="#166534">CBJJE</tspan>
        <tspan fill="#737373">  •  </tspan>
        <tspan fill="#1e3a8a">IBJJF</tspan>
      </text>

      <!-- Faixa Preta de Professor com ponta vermelha e 2 graus -->
      <g transform="translate(20, 102)">
        <!-- Corpo da faixa preta -->
        <rect x="0" y="0" width="380" height="20" rx="2" fill="#141414" />
        <!-- Costuras sutis -->
        <line x1="2" y1="4" x2="378" y2="4" stroke="#2c2c2c" stroke-width="0.7" />
        <line x1="2" y1="16" x2="378" y2="16" stroke="#2c2c2c" stroke-width="0.7" />
        <!-- Bordas brancas da ponta de professor -->
        <rect x="278" y="0" width="4" height="20" fill="#ffffff" />
        <!-- Ponta vermelha de professor -->
        <rect x="282" y="0" width="66" height="20" fill="#b91c1c" />
        <!-- 2 Graus brancos -->
        <rect x="326" y="0" width="5" height="20" fill="#ffffff" />
        <rect x="336" y="0" width="5" height="20" fill="#ffffff" />
        <!-- Borda branca externa da ponta de professor -->
        <rect x="348" y="0" width="4" height="20" fill="#ffffff" />
      </g>
    </svg>
  `;
}

function renderPdfMatchBox(
  match: BracketMatch,
  options?: { compact?: boolean; isFinal?: boolean }
): string {
  const a1 = match.athleteOne ? escapeHtml(match.athleteOne) : '&nbsp;';
  const a2 = match.athleteTwo ? escapeHtml(match.athleteTwo) : '&nbsp;';
  const w1 = match.winnerSide === 1 ? 'winner-slot' : '';
  const w2 = match.winnerSide === 2 ? 'winner-slot' : '';
  const classes = [
    'match-box',
    options?.compact ? 'match-compact' : '',
    options?.isFinal ? 'match-final' : '',
    match.status === 'skipped' ? 'match-skipped' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return `
    <div class="${classes}">
      <div class="match-meta">${escapeHtml(match.roundTitle)}</div>
      <div class="slot ${w1}">
        <span class="slot-name">${a1}</span>
        ${typeof match.scoreOne === 'number' ? `<span class="slot-score">${match.scoreOne}</span>` : ''}
      </div>
      <div class="slot slot-bottom ${w2}">
        <span class="slot-name">${a2}</span>
        ${typeof match.scoreTwo === 'number' ? `<span class="slot-score">${match.scoreTwo}</span>` : ''}
      </div>
    </div>
  `;
}

function renderBracketCardHtml(bracket: Bracket, index: number): string {
  // O PDF sempre imprime a chave inicial limpa (sem placares ou vencedores já ocorridos)
  const freshBracket = createBracket(bracket.name, bracket.competitors, {
    customId: bracket.id,
    isAbsoluto: bracket.isAbsoluto,
    absolutoClass: bracket.absolutoClass,
    absolutoBelt: bracket.absolutoBelt,
  });
  const mirrored = buildMirroredLayout(freshBracket);
  const totalCols = mirrored.leftColumns.length + 1 + mirrored.rightColumns.length;

  const leftHtml = mirrored.leftColumns
    .map(
      (col) => `
      <div class="round-col round-left">
        <div class="round-title">${escapeHtml(col.title)}</div>
        <div class="round-matches">
          ${col.matches.map((m) => renderPdfMatchBox(m)).join('')}
        </div>
      </div>
    `
    )
    .join('');

  const rightHtml = mirrored.rightColumns
    .map(
      (col) => `
      <div class="round-col round-right">
        <div class="round-title">${escapeHtml(col.title)}</div>
        <div class="round-matches">
          ${col.matches.map((m) => renderPdfMatchBox(m)).join('')}
        </div>
      </div>
    `
    )
    .join('');

  const championName = '&nbsp;';

  const centerHtml = `
    <div class="round-col round-center">
      <div class="round-title round-title-final">Final</div>
      <div class="round-matches round-matches-center">
        ${mirrored.centerFinal ? renderPdfMatchBox(mirrored.centerFinal, { isFinal: true }) : ''}
        <div class="champion-box">
          <div class="champion-label">CAMPEÃO</div>
          <div class="champion-name">${championName}</div>
        </div>
        ${
          mirrored.centerThird
            ? `
            <div class="third-place-wrap">
              <div class="third-place-heading">Disputa de 3º Lugar</div>
              ${renderPdfMatchBox(mirrored.centerThird, { compact: true })}
            </div>
          `
            : ''
        }
      </div>
    </div>
  `;

  const subtitleParts: string[] = [`${bracket.competitors.length} atletas`];
  if (bracket.isAbsoluto) {
    subtitleParts.push(
      bracket.absolutoClass === 'cruzador' ? 'Absoluto Cruzador' : 'Absoluto Livre'
    );
    if (bracket.absolutoBelt) subtitleParts.push(`Faixa ${bracket.absolutoBelt}`);
  }

  const goldText = '';
  const silverText = '';
  const bronze1 = '';
  const bronze2 = '';
  const showSecondBronze = freshBracket.competitors.length >= 4;

  const cardClasses = [
    'bracket-card',
    totalCols === 1 ? 'bracket-single' : '',
    totalCols >= 6 ? 'bracket-landscape' : '',
    totalCols === 5 ? 'bracket-dense' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return `
    <section class="${cardClasses}">
      <div class="bracket-header">
        <div class="bracket-title">
          <span class="bracket-order">#${String(index + 1).padStart(2, '0')}</span>
          <span>${escapeHtml(bracket.name)}</span>
        </div>
        <div class="bracket-meta">${escapeHtml(subtitleParts.join(' • '))}</div>
      </div>

      <div class="bracket-grid" style="grid-template-columns: repeat(${totalCols}, minmax(0, 1fr));">
        ${leftHtml}
        ${centerHtml}
        ${rightHtml}
      </div>

      <div class="podium-row">
        <div class="podium-item"><strong>1º Ouro:</strong> <span class="podium-line">${goldText}</span></div>
        <div class="podium-item"><strong>2º Prata:</strong> <span class="podium-line">${silverText}</span></div>
        <div class="podium-item"><strong>3º Bronze:</strong> <span class="podium-line">${bronze1}</span></div>
        ${
          showSecondBronze
            ? `<div class="podium-item"><strong>3º Bronze:</strong> <span class="podium-line">${bronze2}</span></div>`
            : ''
        }
      </div>
    </section>
  `;
}

export async function buildChampionshipPdfHtml(
  championshipTitle: string,
  brackets: Bracket[]
): Promise<string> {
  const logoDataUrl = await fetchImageAsDataUrl('img/logo-bjj-family-dark.png');

  const safeTitle = escapeHtml(
    championshipTitle.trim() || 'Campeonato Interno BJJ Family'
  );

  const bracketsHtml =
    brackets.length > 0
      ? brackets.map((b, i) => renderBracketCardHtml(b, i)).join('')
      : `<div class="empty-brackets">Nenhuma chave cadastrada até o momento.</div>`;

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>${safeTitle}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 11mm 11mm 13mm 11mm;
    }

    @page landscape-page {
      size: A4 landscape;
      margin: 10mm 10mm 11mm 10mm;
    }

    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    body {
      margin: 0;
      padding: 0;
      font-family: 'Segoe UI', Arial, Helvetica, sans-serif;
      color: #171717;
      background: #ffffff;
      font-size: 11px;
      line-height: 1.4;
    }

    /* Marca d'água vetorial limpa da assinatura em todas as páginas */
    .page-watermark {
      position: fixed;
      left: 50%;
      top: 54%;
      transform: translate(-50%, -50%);
      opacity: 0.08;
      pointer-events: none;
      z-index: 0;
    }

    .content {
      position: relative;
      z-index: 1;
    }

    /* Cabeçalho Oficial: Logo grande e evidente à esquerda */
    .doc-header {
      display: flex;
      align-items: center;
      justify-content: flex-start;
      gap: 22px;
      padding-bottom: 12px;
      margin-bottom: 14px;
      border-bottom: 3.5px solid ${BJJ_LOGO_ORANGE};
    }

    .doc-logo {
      width: 168px;
      height: 168px;
      object-fit: contain;
      flex-shrink: 0;
    }

    .doc-header-text {
      text-align: left;
      flex: 1;
    }

    .school-name {
      font-size: 28px;
      font-weight: 900;
      letter-spacing: 1px;
      text-transform: uppercase;
      margin: 0;
      color: #111111;
      line-height: 1.05;
    }

    .school-name span {
      color: ${BJJ_LOGO_ORANGE};
    }

    .school-sub {
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 2.5px;
      text-transform: uppercase;
      color: #525252;
      margin: 3px 0 8px 0;
    }

    .championship-title {
      font-size: 16px;
      font-weight: 800;
      text-transform: uppercase;
      color: #171717;
      background: #fff3eb;
      border-left: 4px solid ${BJJ_LOGO_ORANGE};
      padding: 5px 12px;
      display: inline-block;
      margin: 0;
    }

    /* Orientações */
    .guidelines-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      margin-bottom: 14px;
    }

    .guide-box {
      border: 1px solid #d4d4d4;
      border-radius: 6px;
      padding: 9px 11px;
      background: rgba(255, 255, 255, 0.92);
    }

    .guide-box h3 {
      margin: 0 0 6px 0;
      font-size: 11.5px;
      font-weight: 800;
      text-transform: uppercase;
      color: ${BJJ_LOGO_ORANGE};
      border-bottom: 1px solid #e5e5e5;
      padding-bottom: 3px;
    }

    .guide-box ul {
      margin: 0;
      padding-left: 15px;
    }

    .guide-box li {
      margin-bottom: 3px;
      font-size: 9.8px;
      color: #262626;
    }

    .section-heading {
      font-size: 13px;
      font-weight: 900;
      text-transform: uppercase;
      letter-spacing: 1px;
      color: #171717;
      margin: 12px 0 8px 0;
      padding-left: 8px;
      border-left: 4px solid ${BJJ_LOGO_ORANGE};
    }

    /* Chaves desenhadas no modelo espelhado (Esquerda -> Final Centro <- Direita) */
    .bracket-card {
      border: 1.5px solid #262626;
      border-radius: 8px;
      padding: 10px 12px;
      margin-bottom: 14px;
      background: rgba(255, 255, 255, 0.9);
      page-break-inside: avoid;
      break-inside: avoid;
    }

    /* Chaves grandes (9 a 16 atletas / 6-7 colunas) imprimem automaticamente em A4 Paisagem */
    .bracket-landscape {
      page: landscape-page;
      padding: 8px 10px;
    }

    .bracket-landscape .bracket-grid,
    .bracket-dense .bracket-grid {
      gap: 7px;
    }

    .bracket-landscape .slot,
    .bracket-dense .slot {
      padding: 3px 5px;
      font-size: 8.4px;
      min-height: 18px;
    }

    .bracket-landscape .match-meta,
    .bracket-dense .match-meta {
      font-size: 7.5px;
      padding: 1.5px 5px;
    }

    .bracket-landscape .round-title,
    .bracket-dense .round-title {
      font-size: 8.2px;
      padding: 2px 3px;
    }

    .bracket-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1px solid #d4d4d4;
      padding-bottom: 6px;
      margin-bottom: 10px;
    }

    .bracket-title {
      font-size: 13px;
      font-weight: 800;
      text-transform: uppercase;
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .bracket-order {
      background: #171717;
      color: #ffffff;
      padding: 1px 6px;
      border-radius: 4px;
      font-size: 10px;
    }

    .bracket-meta {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      color: ${BJJ_LOGO_ORANGE};
    }

    .bracket-grid {
      display: grid;
      gap: 12px;
      align-items: stretch;
    }

    /* Chave de 2 atletas (1 coluna): mantém proporção elegante centralizada */
    .bracket-single .bracket-grid {
      max-width: 340px;
      margin: 0 auto;
    }

    .round-col {
      display: flex;
      flex-direction: column;
      gap: 6px;
      position: relative;
    }

    .round-title {
      text-align: center;
      font-size: 9px;
      font-weight: 800;
      text-transform: uppercase;
      background: #f5f5f5;
      border: 1px solid #d4d4d4;
      border-radius: 4px;
      padding: 3px 4px;
      color: #404040;
    }

    .round-title-final {
      background: #fff3eb;
      border-color: ${BJJ_LOGO_ORANGE};
      color: ${BJJ_LOGO_ORANGE};
    }

    .round-matches {
      display: flex;
      flex-direction: column;
      justify-content: space-around;
      gap: 8px;
      flex: 1;
    }

    .round-matches-center {
      justify-content: center;
      gap: 8px;
    }

    .match-box {
      border: 1.3px solid #262626;
      border-radius: 5px;
      overflow: hidden;
      background: #ffffff;
      position: relative;
    }

    .match-final {
      border: 1.8px solid ${BJJ_LOGO_ORANGE};
    }

    .match-compact {
      width: 88%;
      margin: 0 auto;
      border-color: #737373;
    }

    .match-compact .slot {
      padding: 2.5px 6px;
      font-size: 8.8px;
      min-height: 17px;
    }

    .match-skipped {
      opacity: 0.55;
      border-style: dashed;
    }

    .match-meta {
      font-size: 8px;
      font-weight: 700;
      text-transform: uppercase;
      background: #fafafa;
      color: #525252;
      padding: 2px 6px;
      border-bottom: 1px solid #e5e5e5;
    }

    .slot {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 4px 7px;
      font-size: 9.5px;
      font-weight: 700;
      text-transform: uppercase;
      min-height: 21px;
      min-width: 0;
    }

    .slot-name {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      min-width: 0;
    }

    .slot-bottom {
      border-top: 1px solid #d4d4d4;
    }

    .winner-slot {
      background: #fff3eb;
      color: ${BJJ_LOGO_ORANGE};
    }

    .slot-score {
      font-size: 8.5px;
      background: #171717;
      color: #ffffff;
      border-radius: 3px;
      padding: 0 4px;
      margin-left: 4px;
    }

    .champion-box {
      border: 1.8px solid #171717;
      border-radius: 5px;
      text-align: center;
      padding: 4px 6px;
      background: #fafafa;
    }

    .champion-label {
      font-size: 8.5px;
      font-weight: 900;
      letter-spacing: 1.5px;
      color: ${BJJ_LOGO_ORANGE};
    }

    .champion-name {
      font-size: 10.5px;
      font-weight: 800;
      text-transform: uppercase;
      min-height: 15px;
      color: #171717;
    }

    .third-place-wrap {
      margin-top: 4px;
      padding-top: 5px;
      border-top: 1px dashed #a3a3a3;
    }

    .third-place-heading {
      text-align: center;
      font-size: 8px;
      font-weight: 800;
      text-transform: uppercase;
      color: #92400e;
      margin-bottom: 3px;
    }

    .podium-row {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      margin-top: 9px;
      padding-top: 7px;
      border-top: 1px dashed #a3a3a3;
      font-size: 9.8px;
    }

    .podium-item {
      display: flex;
      align-items: baseline;
      gap: 5px;
      flex: 1;
      min-width: 130px;
    }

    .podium-line {
      flex: 1;
      border-bottom: 1px solid #525252;
      min-height: 13px;
      text-transform: uppercase;
      font-weight: 700;
      padding-left: 3px;
    }

    /* Orientações Finais */
    .final-rules {
      margin-top: 14px;
      border: 1.5px solid #262626;
      border-radius: 8px;
      padding: 11px 14px;
      background: rgba(255, 255, 255, 0.94);
      page-break-inside: avoid;
      break-inside: avoid;
    }

    .final-rules h3 {
      margin: 0 0 8px 0;
      font-size: 12.5px;
      font-weight: 900;
      text-transform: uppercase;
      color: #111111;
      border-bottom: 2px solid ${BJJ_LOGO_ORANGE};
      padding-bottom: 4px;
    }

    .final-rules ul {
      margin: 0;
      padding-left: 16px;
    }

    .final-rules li {
      margin-bottom: 6px;
      font-size: 10.5px;
      color: #1f1f1f;
    }

    .quote-highlight {
      margin: 8px 0;
      padding: 7px 12px;
      background: #fff3eb;
      border-left: 4px solid ${BJJ_LOGO_ORANGE};
      font-style: italic;
      font-weight: 700;
      font-size: 11.5px;
      color: #171717;
    }

    .signature-footer {
      margin-top: 16px;
      display: flex;
      justify-content: center;
      align-items: center;
      page-break-inside: avoid;
      break-inside: avoid;
    }

    .empty-brackets {
      padding: 20px;
      text-align: center;
      border: 1px dashed #a3a3a3;
      border-radius: 8px;
      color: #525252;
    }
  </style>
</head>
<body>
  <div class="page-watermark">
    ${buildSignatureSvg(430)}
  </div>

  <div class="content">
    <header class="doc-header">
      ${logoDataUrl ? `<img src="${logoDataUrl}" class="doc-logo" alt="Logo BJJ Family" />` : ''}
      <div class="doc-header-text">
        <h1 class="school-name">BJJ <span>FAMILY</span></h1>
        <div class="school-sub">Escola de Jiu-Jitsu</div>
        <div class="championship-title">${safeTitle}</div>
      </div>
    </header>

    <section class="guidelines-grid">
      <div class="guide-box">
        <h3>Orientações aos Atletas</h3>
        <ul>
          <li>Kimono limpo e higiene pessoal em dia.</li>
          <li>Nada de creme, gel ou produtos no cabelo que possam grudar ou molhar o tatame.</li>
          <li>Não use maquiagem (especialmente cores vibrantes) para não manchar os kimonos.</li>
          <li>Fruta e água gratuitas no evento — guarde sua garrafa para reabastecer no filtro.</li>
          <li>Chegue pelo menos 30 min antes da sua luta para aquecer e evitar lesões.</li>
          <li>Cumprimente o tatame ao entrar e sair e deixe calçados organizados na saída.</li>
          <li>Evite objetos pontiagudos (chaveiros, acessórios) para não furar o tatame.</li>
          <li>Permaneça na área de aquecimento enquanto houver lutas em andamento.</li>
        </ul>
      </div>

      <div class="guide-box">
        <h3>Orientações aos Pais e Convidados</h3>
        <ul>
          <li>Não entre no tatame sem autorização do professor ou de um organizador.</li>
          <li>Nunca entre no tatame usando sapatos, chinelos ou qualquer calçado.</li>
          <li>Leve uma garrafa de água identificada para o seu atleta.</li>
          <li>Evite chamar seu filho(a) durante a concentração pré-luta para não prejudicar o desempenho ou a organização do evento.</li>
          <li>Divirta-se muito e apoie seu pequeno do início ao fim: o resultado é apenas um detalhe na formação do atleta que ele vai se tornar.</li>
        </ul>
      </div>
    </section>

    <div class="section-heading">Chaves de Luta (Em Ordem)</div>
    ${bracketsHtml}

    <section class="final-rules">
      <h3>W.O., Golpes Proibidos e Conduta</h3>
      <ul>
        <li>
          <strong>W.O. por Atraso:</strong> Tolerância máxima de <strong>10 minutos</strong> a partir do início da luta; caso contrário, o atleta perde por W.O.
        </li>
        <li>
          <strong>NÃO APLIQUE GOLPES PROIBIDOS:</strong> Pesquise e se informe com seu professor quais golpes são proibidos na sua categoria de idade e faixa.
        </li>
      </ul>

      <div class="quote-highlight">
        "Dê tudo de si pela vitória, mas nunca faça qualquer coisa para conquistá-la."
      </div>

      <ul>
        <li>
          <strong>Conduta e Espírito Esportivo:</strong> Mantenha a conduta e o espírito esportivo o tempo inteiro. Este campeonato é um evento para comemorar e celebrar nossa escola, amizades, parceiros de treino e resenhas — não para criar rivalidades internas desnecessárias. Somos um time e crescemos apoiando uns aos outros.
        </li>
      </ul>

      <div class="signature-footer">
        ${buildSignatureSvg(290)}
      </div>
    </section>
  </div>
</body>
</html>`;
}
