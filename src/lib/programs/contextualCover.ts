export interface ProgramCoverContext {
  id?: string | null;
  title?: string | null;
  division?: string | null;
}

const COVER_POOLS = {
  riset: [
    'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1532619675605-1ede6c2ed2b0?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1434030216411-0b793f4b4173?auto=format&fit=crop&w=900&q=80',
  ],
  pengabdian: [
    'https://images.unsplash.com/photo-1559027615-cd4628902d4a?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1593113598332-cd288d649433?auto=format&fit=crop&w=900&q=80',
  ],
  pelatihan: [
    'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1515187029135-18ee286d815b?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=900&q=80',
  ],
  arsipDigital: [
    'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1499750310107-5fef28a66643?auto=format&fit=crop&w=900&q=80',
  ],
  lomba: [
    'https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=900&q=80',
  ],
  koordinasi: [
    'https://images.unsplash.com/photo-1517048676732-d65bc937f952?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1542744173-8e7e53415bb0?auto=format&fit=crop&w=900&q=80',
  ],
} as const;

function hashText(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function getContextualProgramCoverUrl(program: ProgramCoverContext = {}): string {
  const title = (program.title ?? '').toLowerCase();
  const division = (program.division ?? '').toLowerCase();
  const seed = `${program.title ?? ''}|${program.division ?? ''}|${program.id ?? ''}`.trim() || 'pilar';

  let pool: readonly string[];

  if (/(riset|kajian|jurnal|penelitian|ilmiah|observasi|publikasi)/.test(title)) {
    pool = COVER_POOLS.riset;
  } else if (/(desa|bakti|baksos|pengabdian|masyarakat|umkm|pesisir|lingkungan|sosial)/.test(title)) {
    pool = COVER_POOLS.pengabdian;
  } else if (/(diklat|pelatihan|workshop|sharing|seminar|upgrading|kader|orientasi)/.test(title)) {
    pool = COVER_POOLS.pelatihan;
  } else if (/(arsip|surat|digital|website|media|dokumentasi|scan|backup|data)/.test(title)) {
    pool = COVER_POOLS.arsipDigital;
  } else if (/(lomba|kompetisi|gebyar|hut|edukatif|fest|turnamen)/.test(title)) {
    pool = COVER_POOLS.lomba;
  } else if (/(rapat|silaturahmi|koordinasi|evaluasi|pleno|panitia|musyawarah)/.test(title)) {
    pool = COVER_POOLS.koordinasi;
  } else if (division.includes('riset')) {
    pool = COVER_POOLS.riset;
  } else if (division.includes('pengabdian') || division.includes('advokasi')) {
    pool = COVER_POOLS.pengabdian;
  } else if (division.includes('penalaran') || division.includes('kompetisi')) {
    pool = COVER_POOLS.lomba;
  } else if (division.includes('humas')) {
    pool = COVER_POOLS.arsipDigital;
  } else {
    pool = COVER_POOLS.pelatihan;
  }

  return pool[hashText(seed) % pool.length];
}
