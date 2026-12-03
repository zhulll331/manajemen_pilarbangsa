-- =========================================================================
-- TAHAP 22: PENGATURAN BULAN MULAI WAJIB KAS ANGGOTA BARU
-- Jalankan script ini di Supabase SQL Editor secara berurutan (idempoten).
-- =========================================================================

-- 1. Tambah kolom bulan & tahun mulai wajib kas pada tabel members
ALTER TABLE public.members
  ADD COLUMN IF NOT EXISTS dues_start_month INTEGER
    CHECK (dues_start_month IS NULL OR (dues_start_month >= 1 AND dues_start_month <= 12)),
  ADD COLUMN IF NOT EXISTS dues_start_year INTEGER
    CHECK (dues_start_year IS NULL OR (dues_start_year >= 2020 AND dues_start_year <= 2100));

CREATE INDEX IF NOT EXISTS idx_members_period_dues_start
  ON public.members(period_id, dues_start_year, dues_start_month);

-- 2. Tetapkan mulai wajib kas = November (bulan 11) periode aktif untuk 24 anggota baru
DO $$
DECLARE
  v_active_period_id UUID;
  v_start_year INT := 2026;
  v_new_member_names TEXT[] := ARRAY[
    'mujiati',
    'hesti novisyah',
    'jihan al meydina',
    'reza maysayu',
    'lintang andharu pusparini',
    'marissa berlian sari',
    'nur imamah',
    'dextra ananda dosi septena',
    'tiara cahya surya ramadhani',
    'khaila putri nariswari',
    'kirani aulia',
    'putri naila zahira',
    'gita ayu ambarwati',
    'intan maulidiya nafa saputri',
    'farah miftakhul fajriah',
    'firdiana putri',
    'haudia salwa',
    'husnul khotimah',
    'mohamad reva aldi rivanto',
    'artalia puspa hidayani salsabilla',
    'nova aura nafisa',
    'putri kartika',
    'kadek ariani',
    'ajeng anggun puspita'
  ];
BEGIN
  IF to_regclass('public.periods') IS NOT NULL THEN
    SELECT id, start_year
    INTO v_active_period_id, v_start_year
    FROM public.periods
    WHERE status = 'active'
    LIMIT 1;
  END IF;

  IF v_start_year IS NULL THEN
    v_start_year := CASE
      WHEN EXTRACT(MONTH FROM CURRENT_DATE) >= 7 THEN EXTRACT(YEAR FROM CURRENT_DATE)::INT
      ELSE EXTRACT(YEAR FROM CURRENT_DATE)::INT - 1
    END;
  END IF;

  IF v_active_period_id IS NOT NULL THEN
    UPDATE public.members
    SET
      dues_start_month = 11,
      dues_start_year = v_start_year
    WHERE period_id = v_active_period_id
      AND lower(regexp_replace(trim(name), '\s+', ' ', 'g')) = ANY(v_new_member_names);
  ELSE
    UPDATE public.members
    SET
      dues_start_month = 11,
      dues_start_year = v_start_year
    WHERE lower(regexp_replace(trim(name), '\s+', ' ', 'g')) = ANY(v_new_member_names);
  END IF;
END $$;
