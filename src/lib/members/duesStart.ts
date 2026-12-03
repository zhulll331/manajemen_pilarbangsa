export interface DuesStartMemberCandidate {
  id: string;
  name: string;
  nim?: string | null;
  generation?: string | null;
}

export interface DuesStartMatchedEntry {
  id: string;
  name: string;
  matchedFrom: string;
}

function normalizeNameForMatch(value: string): string {
  return value
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Mencocokkan teks tempelan daftar nama anggota baru (satu nama per baris)
 * terhadap katalog anggota periode berjalan.
 */
export function matchMemberNamesForDuesStart(
  rawText: string,
  members: DuesStartMemberCandidate[]
): {
  matchedIds: string[];
  matchedNames: DuesStartMatchedEntry[];
  unmatchedNames: string[];
} {
  const lines = rawText.split(/\r?\n/);
  const seenIds = new Set<string>();
  const matchedIds: string[] = [];
  const matchedNames: DuesStartMatchedEntry[] = [];
  const unmatchedNames: string[] = [];

  for (const rawLine of lines) {
    const cleanedLine = rawLine
      .trim()
      .replace(/^\d+[.)]\s*/, '')
      .replace(/^[-•*]\s+/, '')
      .trim();
    if (!cleanedLine) continue;

    // Abaikan teks dalam kurung atau catatan di kanan tanda '-' jika ada
    const leftPart = cleanedLine.split(/\s+[-–—:]\s+/)[0].replace(/\([^)]*\)/g, ' ').trim();
    const queryNorm = normalizeNameForMatch(leftPart);
    if (!queryNorm) continue;

    const exactMatches = members.filter((m) => {
      const mNorm = normalizeNameForMatch(m.name.replace(/\([^)]*\)/g, ' '));
      const mNim = normalizeNameForMatch(m.nim || '');
      return mNorm === queryNorm || (mNim && mNim === queryNorm);
    });

    let chosen: DuesStartMemberCandidate | null =
      exactMatches.length === 1 ? exactMatches[0] : null;

    if (!chosen && exactMatches.length === 0) {
      const qTokens = queryNorm.split(' ').filter(Boolean);
      const tokenMatches = members.filter((m) => {
        const mTokens = normalizeNameForMatch(m.name.replace(/\([^)]*\)/g, ' '))
          .split(' ')
          .filter(Boolean);
        return qTokens.every((qt) => mTokens.includes(qt));
      });
      if (tokenMatches.length === 1) {
        chosen = tokenMatches[0];
      }
    }

    if (!chosen) {
      unmatchedNames.push(cleanedLine);
      continue;
    }

    if (seenIds.has(chosen.id)) continue;
    seenIds.add(chosen.id);
    matchedIds.push(chosen.id);
    matchedNames.push({
      id: chosen.id,
      name: chosen.name,
      matchedFrom: cleanedLine,
    });
  }

  return { matchedIds, matchedNames, unmatchedNames };
}
