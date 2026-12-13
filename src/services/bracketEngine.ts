import {
  AbsolutoClass,
  BeltDivision,
  Bracket,
  BracketMatch,
  BracketPodium,
} from '../types/scoreboard';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function getMatchOutcomeName(
  match: BracketMatch | undefined,
  outcome: 'winner' | 'loser'
): string | null {
  if (!match || match.status !== 'done' || match.winnerSide === null) return null;
  if (outcome === 'winner') {
    return match.winnerSide === 1 ? match.athleteOne : match.athleteTwo;
  }
  return match.winnerSide === 1 ? match.athleteTwo : match.athleteOne;
}

export interface CreateBracketOptions {
  customId?: string;
  isAbsoluto?: boolean;
  absolutoClass?: AbsolutoClass;
  absolutoBelt?: BeltDivision;
}

/**
 * Embaralha lista de competidores (sorteio aleatório).
 */
export function shuffleCompetitors(names: string[]): string[] {
  const arr = [...names];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Coleta medalhistas (Ouro, Prata, Bronze) das chaves de peso já encerradas
 * para facilitar a montagem rápida do Absoluto.
 */
export function collectMedalistsFromBrackets(brackets: Bracket[]): string[] {
  const seen = new Set<string>();
  const list: string[] = [];

  for (const br of brackets) {
    if (br.isAbsoluto) continue;
    const candidates = [
      br.podium.gold,
      br.podium.silver,
      ...br.podium.bronze,
    ].filter((n): n is string => Boolean(n && n.trim()));

    for (const name of candidates) {
      const key = name.trim().toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push(name.trim());
      }
    }
  }

  return list;
}

/**
 * Cria uma chave estruturada seguindo regras CBJJE / IBJJF + Campeonato Interno BJJ Family:
 * - 2 atletas: Final direta (Ouro / Prata)
 * - 3 atletas: Semifinal 1 (A x B), C aguarda; Semifinal 2 (Perdedor1 x C);
 *   se Perdedor1 vencer C -> fim com V1 Ouro, P1 Prata, C Bronze;
 *   se C vencer P1 -> Final V1 x C, P1 fica com Bronze
 * - 4 atletas: Semifinal 1 (esq) e Semifinal 2 (dir) -> Final (centro), 2 bronzes automáticos
 * - 5 a 8 atletas: Quartas (com BYEs balanceados) -> Semifinais -> Final + Disputa de 3º Lugar
 * - 9 a 16 atletas (Absoluto): Oitavas (com BYEs balanceados) -> Quartas -> Semifinais -> Final + Disputa de 3º Lugar
 */
export function createBracket(
  name: string,
  rawCompetitors: string[],
  optionsOrId?: string | CreateBracketOptions
): Bracket {
  const opts: CreateBracketOptions =
    typeof optionsOrId === 'string' ? { customId: optionsOrId } : optionsOrId ?? {};

  const maxLimit = opts.isAbsoluto ? 16 : 8;
  const minLimit = 2;

  const competitors = rawCompetitors
    .map((c, idx) => c.trim() || `ATLETA ${idx + 1}`)
    .slice(0, maxLimit);

  while (competitors.length < minLimit) {
    competitors.push(`ATLETA ${competitors.length + 1}`);
  }

  const count = competitors.length;
  const id = opts.customId || makeId(opts.isAbsoluto ? 'absoluto' : 'bracket');
  const matches: BracketMatch[] = [];
  let mode: Bracket['mode'] = 'elimination';

  if (count === 2) {
    mode = 'single-match';
    matches.push({
      id: 'final',
      round: 1,
      roundTitle: 'Final',
      slotIndex: 0,
      athleteOne: competitors[0],
      athleteTwo: competitors[1],
      winnerSide: null,
      status: 'ready',
    });
  } else if (count === 3) {
    mode = 'three-way-bjj';
    matches.push(
      {
        id: 'm1',
        round: 1,
        roundTitle: 'Semifinal 1',
        slotIndex: 0,
        athleteOne: competitors[0],
        athleteTwo: competitors[1],
        winnerSide: null,
        status: 'ready',
      },
      {
        id: 'm2',
        round: 2,
        roundTitle: 'Semifinal 2',
        slotIndex: 0,
        athleteOne: null,
        athleteTwo: competitors[2],
        winnerSide: null,
        status: 'waiting',
        sourceOne: { matchId: 'm1', outcome: 'loser' },
      },
      {
        id: 'final',
        round: 3,
        roundTitle: 'Final',
        slotIndex: 0,
        athleteOne: null,
        athleteTwo: null,
        winnerSide: null,
        status: 'waiting',
        sourceOne: { matchId: 'm1', outcome: 'winner' },
        sourceTwo: { matchId: 'm2', outcome: 'winner' },
      }
    );
  } else if (count === 4) {
    // 4 atletas: 2 semifinais -> final, 2 terceiros lugares automáticos (sem disputa de 3º)
    mode = 'elimination';
    matches.push(
      {
        id: 'sf1',
        round: 1,
        roundTitle: 'Semifinal 1',
        slotIndex: 0,
        athleteOne: competitors[0],
        athleteTwo: competitors[1],
        winnerSide: null,
        status: 'ready',
      },
      {
        id: 'sf2',
        round: 1,
        roundTitle: 'Semifinal 2',
        slotIndex: 1,
        athleteOne: competitors[2],
        athleteTwo: competitors[3],
        winnerSide: null,
        status: 'ready',
      },
      {
        id: 'final',
        round: 2,
        roundTitle: 'Final',
        slotIndex: 0,
        athleteOne: null,
        athleteTwo: null,
        winnerSide: null,
        status: 'waiting',
        sourceOne: { matchId: 'sf1', outcome: 'winner' },
        sourceTwo: { matchId: 'sf2', outcome: 'winner' },
      }
    );
  } else if (count <= 8) {
    // 5, 6, 7 ou 8 competidores: Quartas -> Semifinais -> Final + Disputa de 3º Lugar
    // Distribui quartas e BYEs de forma simétrica entre Semifinal 1 (esq) e Semifinal 2 (dir)
    mode = 'elimination';
    const qfCount = count - 4;
    let cursor = 0;

    for (let i = 0; i < qfCount; i++) {
      matches.push({
        id: `qf${i + 1}`,
        round: 1,
        roundTitle: `Quartas ${i + 1}`,
        slotIndex: i,
        athleteOne: competitors[cursor++],
        athleteTwo: competitors[cursor++],
        winnerSide: null,
        status: 'ready',
      });
    }

    type SlotSource = {
      name: string | null;
      source?: { matchId: string; outcome: 'winner' };
    };

    const leftQfCount = Math.ceil(qfCount / 2);
    const sf1Slots: SlotSource[] = [];
    const sf2Slots: SlotSource[] = [];

    for (let i = 0; i < leftQfCount; i++) {
      sf1Slots.push({
        name: null,
        source: { matchId: `qf${i + 1}`, outcome: 'winner' },
      });
    }
    for (let i = leftQfCount; i < qfCount; i++) {
      sf2Slots.push({
        name: null,
        source: { matchId: `qf${i + 1}`, outcome: 'winner' },
      });
    }

    while (sf1Slots.length < 2 && cursor < count) {
      sf1Slots.push({ name: competitors[cursor++] });
    }
    while (sf2Slots.length < 2 && cursor < count) {
      sf2Slots.push({ name: competitors[cursor++] });
    }

    matches.push(
      {
        id: 'sf1',
        round: 2,
        roundTitle: 'Semifinal 1',
        slotIndex: 0,
        athleteOne: sf1Slots[0].name,
        athleteTwo: sf1Slots[1].name,
        sourceOne: sf1Slots[0].source,
        sourceTwo: sf1Slots[1].source,
        winnerSide: null,
        status: sf1Slots[0].name && sf1Slots[1].name ? 'ready' : 'waiting',
      },
      {
        id: 'sf2',
        round: 2,
        roundTitle: 'Semifinal 2',
        slotIndex: 1,
        athleteOne: sf2Slots[0].name,
        athleteTwo: sf2Slots[1].name,
        sourceOne: sf2Slots[0].source,
        sourceTwo: sf2Slots[1].source,
        winnerSide: null,
        status: sf2Slots[0].name && sf2Slots[1].name ? 'ready' : 'waiting',
      },
      {
        id: 'final',
        round: 3,
        roundTitle: 'Final',
        slotIndex: 0,
        athleteOne: null,
        athleteTwo: null,
        sourceOne: { matchId: 'sf1', outcome: 'winner' },
        sourceTwo: { matchId: 'sf2', outcome: 'winner' },
        winnerSide: null,
        status: 'waiting',
      },
      {
        id: 'third',
        round: 3,
        roundTitle: '3º Lugar',
        slotIndex: 1,
        athleteOne: null,
        athleteTwo: null,
        sourceOne: { matchId: 'sf1', outcome: 'loser' },
        sourceTwo: { matchId: 'sf2', outcome: 'loser' },
        winnerSide: null,
        status: 'waiting',
      }
    );
  } else {
    // 9 a 16 competidores (Absoluto): Oitavas -> Quartas -> Semifinais -> Final + Disputa de 3º Lugar
    // Distribui oitavas e BYEs simetricamente entre lado esquerdo (qf1, qf2) e direito (qf3, qf4)
    mode = 'elimination';
    const r16Count = count - 8;
    let cursor = 0;

    for (let i = 0; i < r16Count; i++) {
      matches.push({
        id: `r16_${i + 1}`,
        round: 1,
        roundTitle: `Oitavas ${i + 1}`,
        slotIndex: i,
        athleteOne: competitors[cursor++],
        athleteTwo: competitors[cursor++],
        winnerSide: null,
        status: 'ready',
      });
    }

    type SlotSource = {
      name: string | null;
      source?: { matchId: string; outcome: 'winner' };
    };

    // 4 quartas: qf1 (0), qf2 (1) no lado esquerdo; qf3 (2), qf4 (3) no lado direito
    const qfPairs: [SlotSource[], SlotSource[], SlotSource[], SlotSource[]] = [
      [],
      [],
      [],
      [],
    ];

    const leftR16Count = Math.ceil(r16Count / 2);
    // Distribui oitavas da esquerda alternando entre qf1 e qf2 (evita acumular BYEs em uma só quarta)
    for (let i = 0; i < leftR16Count; i++) {
      const targetQf = i % 2; // 0 (qf1), 1 (qf2), 0 (qf1), 1 (qf2)
      qfPairs[targetQf].push({
        name: null,
        source: { matchId: `r16_${i + 1}`, outcome: 'winner' },
      });
    }
    // Distribui oitavas da direita alternando entre qf3 e qf4
    for (let i = leftR16Count; i < r16Count; i++) {
      const targetQf = 2 + ((i - leftR16Count) % 2); // 2 (qf3), 3 (qf4), 2, 3
      qfPairs[targetQf].push({
        name: null,
        source: { matchId: `r16_${i + 1}`, outcome: 'winner' },
      });
    }

    // Completa os slots restantes das 4 quartas com atletas que entram de BYE
    for (let q = 0; q < 4; q++) {
      while (qfPairs[q].length < 2 && cursor < count) {
        qfPairs[q].push({ name: competitors[cursor++] });
      }
    }

    for (let i = 0; i < 4; i++) {
      const slotA = qfPairs[i][0];
      const slotB = qfPairs[i][1];
      matches.push({
        id: `qf${i + 1}`,
        round: 2,
        roundTitle: `Quartas ${i + 1}`,
        slotIndex: i,
        athleteOne: slotA.name,
        athleteTwo: slotB.name,
        sourceOne: slotA.source,
        sourceTwo: slotB.source,
        winnerSide: null,
        status: slotA.name && slotB.name ? 'ready' : 'waiting',
      });
    }

    matches.push(
      {
        id: 'sf1',
        round: 3,
        roundTitle: 'Semifinal 1',
        slotIndex: 0,
        athleteOne: null,
        athleteTwo: null,
        sourceOne: { matchId: 'qf1', outcome: 'winner' },
        sourceTwo: { matchId: 'qf2', outcome: 'winner' },
        winnerSide: null,
        status: 'waiting',
      },
      {
        id: 'sf2',
        round: 3,
        roundTitle: 'Semifinal 2',
        slotIndex: 1,
        athleteOne: null,
        athleteTwo: null,
        sourceOne: { matchId: 'qf3', outcome: 'winner' },
        sourceTwo: { matchId: 'qf4', outcome: 'winner' },
        winnerSide: null,
        status: 'waiting',
      },
      {
        id: 'final',
        round: 4,
        roundTitle: 'Final',
        slotIndex: 0,
        athleteOne: null,
        athleteTwo: null,
        sourceOne: { matchId: 'sf1', outcome: 'winner' },
        sourceTwo: { matchId: 'sf2', outcome: 'winner' },
        winnerSide: null,
        status: 'waiting',
      },
      {
        id: 'third',
        round: 4,
        roundTitle: '3º Lugar',
        slotIndex: 1,
        athleteOne: null,
        athleteTwo: null,
        sourceOne: { matchId: 'sf1', outcome: 'loser' },
        sourceTwo: { matchId: 'sf2', outcome: 'loser' },
        winnerSide: null,
        status: 'waiting',
      }
    );
  }

  return recomputeBracket({
    id,
    name: name.trim() || (opts.isAbsoluto ? 'Absoluto' : 'Chave 01'),
    competitors,
    mode,
    isAbsoluto: opts.isAbsoluto,
    absolutoClass: opts.absolutoClass,
    absolutoBelt: opts.absolutoBelt,
    matches,
    podium: { gold: null, silver: null, bronze: [] },
    isComplete: false,
  });
}

export function recomputeBracket(bracket: Bracket): Bracket {
  const cloned: BracketMatch[] = bracket.matches.map((m) => ({ ...m }));
  const byId = new Map<string, BracketMatch>(cloned.map((m) => [m.id, m]));

  const ordered = [...cloned].sort((a, b) => a.round - b.round || a.slotIndex - b.slotIndex);

  // Retrocompatibilidade: normaliza rótulos antigos de chaves de 3 atletas ("Luta 1"/"Luta 2" -> "Semifinal 1"/"Semifinal 2")
  if (bracket.mode === 'three-way-bjj') {
    const m1 = byId.get('m1');
    const m2 = byId.get('m2');
    if (m1 && m1.roundTitle === 'Luta 1') m1.roundTitle = 'Semifinal 1';
    if (m2 && m2.roundTitle === 'Luta 2') m2.roundTitle = 'Semifinal 2';
  }

  for (const match of ordered) {
    const prevOne = match.athleteOne;
    const prevTwo = match.athleteTwo;

    if (match.sourceOne) {
      const src = byId.get(match.sourceOne.matchId);
      match.athleteOne = getMatchOutcomeName(src, match.sourceOne.outcome);
    }
    if (match.sourceTwo) {
      const src = byId.get(match.sourceTwo.matchId);
      match.athleteTwo = getMatchOutcomeName(src, match.sourceTwo.outcome);
    }

    if (prevOne !== match.athleteOne || prevTwo !== match.athleteTwo) {
      match.winnerSide = null;
      match.scoreOne = undefined;
      match.scoreTwo = undefined;
    }

    if (match.winnerSide !== null && match.athleteOne && match.athleteTwo) {
      match.status = 'done';
    } else if (match.athleteOne && match.athleteTwo) {
      match.status = 'ready';
    } else {
      match.status = 'waiting';
    }
  }

  let podium: BracketPodium = { gold: null, silver: null, bronze: [] };
  let isComplete = false;

  if (bracket.mode === 'single-match') {
    const finalMatch = byId.get('final');
    if (finalMatch?.status === 'done') {
      podium = {
        gold: getMatchOutcomeName(finalMatch, 'winner'),
        silver: getMatchOutcomeName(finalMatch, 'loser'),
        bronze: [],
      };
      isComplete = true;
    }
  } else if (bracket.mode === 'three-way-bjj') {
    const m1 = byId.get('m1');
    const m2 = byId.get('m2');
    const finalMatch = byId.get('final');

    if (m1?.status === 'done' && m2?.status === 'done' && finalMatch) {
      const v1 = getMatchOutcomeName(m1, 'winner');
      const p1 = getMatchOutcomeName(m1, 'loser');
      const c = m2.athleteTwo;

      if (m2.winnerSide === 1) {
        finalMatch.status = 'skipped';
        finalMatch.winnerSide = null;
        finalMatch.athleteTwo = null;
        podium = {
          gold: v1,
          silver: p1,
          bronze: c ? [c] : [],
        };
        isComplete = true;
      } else if (m2.winnerSide === 2) {
        podium.bronze = p1 ? [p1] : [];
        if (finalMatch.status === 'done') {
          podium = {
            gold: getMatchOutcomeName(finalMatch, 'winner'),
            silver: getMatchOutcomeName(finalMatch, 'loser'),
            bronze: p1 ? [p1] : [],
          };
          isComplete = true;
        }
      }
    }
  } else {
    const sf1 = byId.get('sf1');
    const sf2 = byId.get('sf2');
    const finalMatch = byId.get('final');
    const thirdMatch = byId.get('third');

    // No Jiu-Jitsu (4 atletas: 2 terceiros automáticos; 5+ atletas: disputa de 3º lugar)
    let bronzes: string[] = [];
    if (thirdMatch) {
      if (thirdMatch.status === 'done') {
        const w3 = getMatchOutcomeName(thirdMatch, 'winner');
        const l3 = getMatchOutcomeName(thirdMatch, 'loser');
        // Mantém 2 terceiros (com vencedor da disputa em destaque primeiro)
        if (w3) bronzes.push(w3);
        if (l3) bronzes.push(l3);
      } else {
        const l1 = getMatchOutcomeName(sf1, 'loser');
        const l2 = getMatchOutcomeName(sf2, 'loser');
        if (l1) bronzes.push(l1);
        if (l2) bronzes.push(l2);
      }
    } else {
      const l1 = getMatchOutcomeName(sf1, 'loser');
      const l2 = getMatchOutcomeName(sf2, 'loser');
      if (l1) bronzes.push(l1);
      if (l2) bronzes.push(l2);
    }

    const thirdDoneOrAbsent = !thirdMatch || thirdMatch.status === 'done';

    if (finalMatch?.status === 'done') {
      podium = {
        gold: getMatchOutcomeName(finalMatch, 'winner'),
        silver: getMatchOutcomeName(finalMatch, 'loser'),
        bronze: bronzes,
      };
      isComplete = thirdDoneOrAbsent;
    } else if (bronzes.length > 0) {
      podium.bronze = bronzes;
    }
  }

  return {
    ...bracket,
    matches: cloned,
    podium,
    isComplete,
  };
}

export function recordBracketMatchWinner(
  bracket: Bracket,
  matchId: string,
  winnerSide: 1 | 2,
  scoreOne?: number,
  scoreTwo?: number
): Bracket {
  const updatedMatches = bracket.matches.map((m) =>
    m.id === matchId
      ? {
          ...m,
          winnerSide,
          scoreOne,
          scoreTwo,
          status: 'done' as const,
        }
      : m
  );

  return recomputeBracket({
    ...bracket,
    matches: updatedMatches,
  });
}

/**
 * Remove o vencedor de uma luta da chave (ex.: correção de placar para empate ou desmarcar check)
 * e recalcula imediatamente as rodadas seguintes e o pódio.
 */
export function clearBracketMatchWinner(bracket: Bracket, matchId: string): Bracket {
  const updatedMatches = bracket.matches.map((m) =>
    m.id === matchId
      ? {
          ...m,
          winnerSide: null,
          scoreOne: undefined,
          scoreTwo: undefined,
          status: m.athleteOne && m.athleteTwo ? ('ready' as const) : ('waiting' as const),
        }
      : m
  );

  return recomputeBracket({
    ...bracket,
    matches: updatedMatches,
  });
}

/**
 * Indica se a chave já possui alguma luta concluída (útil para avisar antes de reestruturar).
 */
export function bracketHasProgress(bracket: Bracket): boolean {
  return bracket.matches.some((m) => m.status === 'done' || m.winnerSide !== null);
}

/**
 * Atualiza nome, metadados e nomes dos atletas de uma chave existente.
 * Se a quantidade de competidores e o tipo (padrão/absoluto) não mudarem,
 * preserva 100% dos placares e vencedores já registrados, propagando apenas os nomes corrigidos.
 */
export function updateBracketPreservingResults(
  existing: Bracket,
  name: string,
  rawCompetitors: string[],
  options: CreateBracketOptions = {}
): Bracket {
  const isAbsoluto = Boolean(options.isAbsoluto);
  const maxLimit = isAbsoluto ? 16 : 8;
  const normalizedCompetitors = rawCompetitors
    .map((c, idx) => c.trim() || `ATLETA ${idx + 1}`)
    .slice(0, maxLimit);
  while (normalizedCompetitors.length < 2) {
    normalizedCompetitors.push(`ATLETA ${normalizedCompetitors.length + 1}`);
  }

  const sameStructure =
    normalizedCompetitors.length === existing.competitors.length &&
    isAbsoluto === Boolean(existing.isAbsoluto);

  if (!sameStructure) {
    return createBracket(name, normalizedCompetitors, {
      ...options,
      customId: existing.id,
      isAbsoluto,
    });
  }

  const freshTemplate = createBracket(name, normalizedCompetitors, {
    ...options,
    customId: existing.id,
    isAbsoluto,
  });
  const freshById = new Map<string, BracketMatch>(
    freshTemplate.matches.map((m) => [m.id, m])
  );

  // Clona lutas existentes mantendo resultados e aplica novos nomes nos slots iniciais (sem source)
  const clonedMatches: BracketMatch[] = existing.matches.map((m) => {
    const tpl = freshById.get(m.id);
    if (!tpl) return { ...m };
    return {
      ...m,
      roundTitle: tpl.roundTitle,
      athleteOne: m.sourceOne ? m.athleteOne : tpl.athleteOne,
      athleteTwo: m.sourceTwo ? m.athleteTwo : tpl.athleteTwo,
    };
  });

  // Propaga os nomes renomeados em ordem topológica sem zerar winnerSide/scores existentes
  const byId = new Map<string, BracketMatch>(clonedMatches.map((m) => [m.id, m]));
  const ordered = [...clonedMatches].sort(
    (a, b) => a.round - b.round || a.slotIndex - b.slotIndex
  );

  for (const match of ordered) {
    if (match.sourceOne) {
      const src = byId.get(match.sourceOne.matchId);
      match.athleteOne = getMatchOutcomeName(src, match.sourceOne.outcome);
    }
    if (match.sourceTwo) {
      const src = byId.get(match.sourceTwo.matchId);
      match.athleteTwo = getMatchOutcomeName(src, match.sourceTwo.outcome);
    }
  }

  return recomputeBracket({
    ...existing,
    name: name.trim() || (isAbsoluto ? 'Absoluto' : 'Chave 01'),
    competitors: normalizedCompetitors,
    isAbsoluto,
    absolutoClass: isAbsoluto ? options.absolutoClass : undefined,
    absolutoBelt: isAbsoluto ? options.absolutoBelt : undefined,
    matches: clonedMatches,
  });
}

/**
 * Encontra a próxima chave ainda não concluída após a chave atual;
 * se não houver depois, percorre circularmente do início para encontrar alguma pendente.
 */
export function findNextIncompleteBracket(
  brackets: Bracket[],
  currentBracketId: string | null
): Bracket | null {
  if (brackets.length === 0) return null;
  const currentIdx = currentBracketId
    ? brackets.findIndex((b) => b.id === currentBracketId)
    : -1;

  // Primeiro procura depois da chave atual
  for (let i = currentIdx + 1; i < brackets.length; i++) {
    if (!brackets[i].isComplete) return brackets[i];
  }
  // Depois procura circularmente antes da chave atual
  for (let i = 0; i < currentIdx; i++) {
    if (!brackets[i].isComplete) return brackets[i];
  }
  return null;
}

export function getNextReadyMatch(bracket: Bracket): BracketMatch | null {
  const ordered = [...bracket.matches].sort((a, b) => {
    // Se 3º lugar e final estiverem prontos juntos, prioriza 3º lugar antes da Final
    if (a.round === b.round) {
      if (a.id === 'third' && b.id === 'final') return -1;
      if (a.id === 'final' && b.id === 'third') return 1;
      return a.slotIndex - b.slotIndex;
    }
    return a.round - b.round;
  });
  return ordered.find((m) => m.status === 'ready') ?? null;
}

export interface MirroredBracketLayout {
  leftColumns: Array<{ title: string; matches: BracketMatch[] }>;
  centerFinal: BracketMatch | null;
  centerThird: BracketMatch | null;
  rightColumns: Array<{ title: string; matches: BracketMatch[] }>;
}

/**
 * Organiza a chave no formato visual espelhado (Esquerda -> Centro (Final + 3º) <- Direita),
 * igual ao print oficial do Campeonato Interno BJJ Family!
 */
export function buildMirroredLayout(bracket: Bracket): MirroredBracketLayout {
  const byId = new Map<string, BracketMatch>(bracket.matches.map((m) => [m.id, m]));
  const centerFinal = byId.get('final') ?? null;
  const centerThird = byId.get('third') ?? null;

  if (bracket.mode === 'single-match') {
    return { leftColumns: [], centerFinal, centerThird: null, rightColumns: [] };
  }

  if (bracket.mode === 'three-way-bjj') {
    const m1 = byId.get('m1');
    const m2 = byId.get('m2');
    return {
      leftColumns: m1 ? [{ title: 'Semifinal 1', matches: [m1] }] : [],
      centerFinal,
      centerThird: null,
      rightColumns: m2 ? [{ title: 'Semifinal 2', matches: [m2] }] : [],
    };
  }

  const sf1 = byId.get('sf1');
  const sf2 = byId.get('sf2');
  const qfs = bracket.matches
    .filter((m) => m.id.startsWith('qf'))
    .sort((a, b) => a.slotIndex - b.slotIndex);
  const r16s = bracket.matches
    .filter((m) => m.id.startsWith('r16_'))
    .sort((a, b) => a.slotIndex - b.slotIndex);

  // Separa Quartas pertencentes ao lado da Semi 1 (esquerda) e da Semi 2 (direita)
  const leftQfs = qfs.filter((q) => {
    if (sf1?.sourceOne?.matchId === q.id || sf1?.sourceTwo?.matchId === q.id) return true;
    if (sf2?.sourceOne?.matchId === q.id || sf2?.sourceTwo?.matchId === q.id) return false;
    return q.slotIndex < Math.ceil(qfs.length / 2);
  });
  const rightQfs = qfs.filter((q) => !leftQfs.some((lq) => lq.id === q.id));

  const leftQfIds = new Set(leftQfs.map((q) => q.id));
  const leftR16s = r16s.filter((r) =>
    leftQfs.some((q) => q.sourceOne?.matchId === r.id || q.sourceTwo?.matchId === r.id)
  );
  const rightR16s = r16s.filter(
    (r) =>
      !leftR16s.some((lr) => lr.id === r.id) &&
      (rightQfs.some((q) => q.sourceOne?.matchId === r.id || q.sourceTwo?.matchId === r.id) ||
        !leftQfIds.size)
  );

  const leftColumns: Array<{ title: string; matches: BracketMatch[] }> = [];
  const rightColumns: Array<{ title: string; matches: BracketMatch[] }> = [];

  if (leftR16s.length > 0) leftColumns.push({ title: 'Oitavas', matches: leftR16s });
  if (leftQfs.length > 0) leftColumns.push({ title: 'Quartas', matches: leftQfs });
  if (sf1) leftColumns.push({ title: 'Semifinal 1', matches: [sf1] });

  if (sf2) rightColumns.push({ title: 'Semifinal 2', matches: [sf2] });
  if (rightQfs.length > 0) rightColumns.push({ title: 'Quartas', matches: rightQfs });
  if (rightR16s.length > 0) rightColumns.push({ title: 'Oitavas', matches: rightR16s });

  return {
    leftColumns,
    centerFinal,
    centerThird,
    rightColumns,
  };
}
