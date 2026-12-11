-- =========================================================================
-- TAHAP 23: SINKRONISASI AGENDA SEKRETARIS KE TRANSAKSI BENDAHARA
-- Jalankan script ini di Supabase SQL Editor secara berurutan (idempoten).
-- =========================================================================

-- 1. Tambahkan kolom agenda_id pada tabel finance_transactions
ALTER TABLE public.finance_transactions
  ADD COLUMN IF NOT EXISTS agenda_id UUID REFERENCES public.agendas(id) ON DELETE SET NULL;

-- 2. Indeks untuk mempercepat query transaksi per agenda
CREATE INDEX IF NOT EXISTS idx_finance_transactions_agenda_id
  ON public.finance_transactions(agenda_id);

-- 3. Segarkan cache skema PostgREST agar relasi agendas langsung terbaca
NOTIFY pgrst, 'reload schema';
