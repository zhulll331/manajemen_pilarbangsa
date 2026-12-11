-- =========================================================================
-- TAHAP 24: SINKRONISASI PROGRAM KERJA <-> SEKRETARIS (AGENDA & PRESENSI)
-- + PENCEGAHAN DUPLIKASI PROKER
-- Jalankan script ini di Supabase SQL Editor secara berurutan (idempoten).
-- =========================================================================

-- 1. Tambah kolom program_id pada public.agendas untuk menautkan 1 Proker = 1 Agenda Utama
ALTER TABLE public.agendas
  ADD COLUMN IF NOT EXISTS program_id UUID REFERENCES public.programs(id) ON DELETE SET NULL;

-- Pastikan setiap Program Kerja maksimal terhubung ke 1 baris agenda utama
CREATE UNIQUE INDEX IF NOT EXISTS uq_agendas_program_id
  ON public.agendas(program_id)
  WHERE program_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_agendas_period_program
  ON public.agendas(period_id, program_id);

-- Indeks bantu untuk pencocokan judul proker ter-normalisasi per periode
CREATE INDEX IF NOT EXISTS idx_programs_period_title_norm
  ON public.programs(period_id, (lower(regexp_replace(trim(title), '\s+', ' ', 'g'))));

-- 2. Backfill aman untuk program kerja yang sudah ada (menjaga riwayat presensi lama)
DO $$
DECLARE
  rec RECORD;
  v_clean_desc TEXT;
  v_matched_agenda_id UUID;
BEGIN
  FOR rec IN
    SELECT p.id, p.title, p.description, p.start_date, p.period_id
    FROM public.programs p
    WHERE NOT EXISTS (
      SELECT 1 FROM public.agendas a WHERE a.program_id = p.id
    )
  LOOP
    v_clean_desc := NULLIF(
      trim(
        regexp_replace(
          regexp_replace(
            COALESCE(rec.description, ''),
            '(\r?\n)*---+(\r?\n)*\[COVER_URL\]:[\s\S]*$',
            '',
            'g'
          ),
          '(\r?\n)*---+(\r?\n)*\[SK_URL\]:[\s\S]*$',
          '',
          'g'
        )
      ),
      ''
    );

    -- Jika sudah ada agenda dengan judul sama di periode yang sama & belum tertaut, tautkan langsung
    SELECT a.id
    INTO v_matched_agenda_id
    FROM public.agendas a
    WHERE a.program_id IS NULL
      AND a.period_id IS NOT DISTINCT FROM rec.period_id
      AND lower(regexp_replace(trim(a.title), '\s+', ' ', 'g')) =
          lower(regexp_replace(trim(rec.title), '\s+', ' ', 'g'))
    ORDER BY a.created_at ASC
    LIMIT 1;

    IF v_matched_agenda_id IS NOT NULL THEN
      UPDATE public.agendas
      SET
        program_id = rec.id,
        category = 'Proker',
        date = COALESCE(date, rec.start_date),
        description = COALESCE(NULLIF(trim(description), ''), v_clean_desc)
      WHERE id = v_matched_agenda_id;
    ELSE
      INSERT INTO public.agendas (
        title,
        description,
        date,
        category,
        period_id,
        program_id
      ) VALUES (
        rec.title,
        v_clean_desc,
        rec.start_date,
        'Proker',
        rec.period_id,
        rec.id
      );
    END IF;
  END LOOP;
END $$;

-- 3. Trigger otomatis saat Program Kerja ditambah atau diperbarui
CREATE OR REPLACE FUNCTION public.sync_program_to_agenda()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean_desc TEXT;
  v_matched_agenda_id UUID;
BEGIN
  v_clean_desc := NULLIF(
    trim(
      regexp_replace(
        regexp_replace(
          COALESCE(NEW.description, ''),
          '(\r?\n)*---+(\r?\n)*\[COVER_URL\]:[\s\S]*$',
          '',
          'g'
        ),
        '(\r?\n)*---+(\r?\n)*\[SK_URL\]:[\s\S]*$',
        '',
        'g'
      )
    ),
    ''
  );

  -- Update agenda yang sudah tertaut ke program ini (pertahankan time/location kustom Sekretaris)
  UPDATE public.agendas
  SET
    title = NEW.title,
    description = COALESCE(v_clean_desc, description),
    date = NEW.start_date,
    period_id = NEW.period_id,
    category = 'Proker'
  WHERE program_id = NEW.id;

  IF FOUND THEN
    RETURN NEW;
  END IF;

  -- Jika belum tertaut, cari agenda tak bertaut dengan judul & periode sama
  SELECT a.id
  INTO v_matched_agenda_id
  FROM public.agendas a
  WHERE a.program_id IS NULL
    AND a.period_id IS NOT DISTINCT FROM NEW.period_id
    AND lower(regexp_replace(trim(a.title), '\s+', ' ', 'g')) =
        lower(regexp_replace(trim(NEW.title), '\s+', ' ', 'g'))
  ORDER BY a.created_at ASC
  LIMIT 1;

  IF v_matched_agenda_id IS NOT NULL THEN
    UPDATE public.agendas
    SET
      program_id = NEW.id,
      category = 'Proker',
      date = COALESCE(NEW.start_date, date),
      description = COALESCE(v_clean_desc, description)
    WHERE id = v_matched_agenda_id;
  ELSE
    INSERT INTO public.agendas (
      title,
      description,
      date,
      category,
      period_id,
      program_id
    ) VALUES (
      NEW.title,
      v_clean_desc,
      NEW.start_date,
      'Proker',
      NEW.period_id,
      NEW.id
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_program_to_agenda ON public.programs;
CREATE TRIGGER trg_sync_program_to_agenda
  AFTER INSERT OR UPDATE OF title, description, start_date, period_id
  ON public.programs
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_program_to_agenda();

-- 4. Segarkan cache skema PostgREST
NOTIFY pgrst, 'reload schema';
