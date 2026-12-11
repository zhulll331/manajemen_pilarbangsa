'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/utils/supabase/server'
import { requireAuthUser } from '@/utils/auth-guard'
import {
  decodeActivityLinkValue,
  isAgendaSchemaMissingError,
} from '@/lib/finance/activityLink'
import { requireWritablePeriod } from '@/lib/periods/server'
import { formatPeriodErrorMessage } from '@/lib/periods/utils'

const AGENDA_SCHEMA_MISSING_MSG =
  'Kolom agenda_id belum tersedia di database. Jalankan file supabase_tahap23_transaksi_agenda.sql di Supabase SQL Editor terlebih dahulu.'

function resolveLinkIds(
  programIdRaw: unknown,
  agendaIdRaw: unknown,
  activityLinkRaw?: unknown
): { program_id: string | null; agenda_id: string | null } {
  if (typeof activityLinkRaw === 'string') {
    return decodeActivityLinkValue(activityLinkRaw)
  }

  const cleanAgenda =
    typeof agendaIdRaw === 'string' && agendaIdRaw.trim()
      ? agendaIdRaw.trim()
      : null
  if (cleanAgenda) {
    return { program_id: null, agenda_id: cleanAgenda }
  }

  const cleanProgram =
    typeof programIdRaw === 'string' && programIdRaw.trim()
      ? programIdRaw.trim()
      : null
  return { program_id: cleanProgram, agenda_id: null }
}

function omitKeys<T extends Record<string, unknown>>(
  obj: T,
  keys: ReadonlyArray<string>
): Record<string, unknown> {
  const copy: Record<string, unknown> = { ...obj }
  for (const key of keys) {
    delete copy[key]
  }
  return copy
}

export async function tambahTransaksi(formData: FormData) {
  const { periodId, schemaReady } = await requireWritablePeriod();
  const supabase = await createClient()
  const folder_id = formData.get('folder_id') as string || null;
  const { program_id, agenda_id } = resolveLinkIds(
    formData.get('program_id'),
    formData.get('agenda_id'),
    formData.get('activity_link')
  );

  const amount = Number(formData.get('amount'));
  if (amount <= 0) throw new Error("Nominal transaksi harus lebih dari 0");

  const payloadAll: Record<string, unknown> = {
    transaction_date: formData.get('transaction_date'),
    type: formData.get('type'),
    category: formData.get('category'),
    amount,
    description: formData.get('description'),
    responsible_person: formData.get('responsible_person'),
    proof_url: formData.get('proof_url'),
    folder_id,
    program_id,
    agenda_id,
  };

  if (schemaReady && periodId) {
    payloadAll.period_id = periodId;
  }

  let { data, error } = await supabase.from('finance_transactions').insert(payloadAll).select('id').single()
  const keysToOmit: string[] = [];

  if (error && error.message.includes('folder_id')) {
    keysToOmit.push('folder_id');
    const retry1 = await supabase
      .from('finance_transactions')
      .insert(omitKeys(payloadAll, keysToOmit))
      .select('id')
      .single();
    error = retry1.error;
    data = retry1.data;
  }

  if (error && isAgendaSchemaMissingError(error)) {
    if (agenda_id) {
      throw new Error(AGENDA_SCHEMA_MISSING_MSG);
    }
    keysToOmit.push('agenda_id');
    const retry2 = await supabase
      .from('finance_transactions')
      .insert(omitKeys(payloadAll, keysToOmit))
      .select('id')
      .single();
    error = retry2.error;
    data = retry2.data;
  }

  if (error) throw new Error(formatPeriodErrorMessage(error, error.message))
  revalidatePath('/dashboard', 'layout')
  return { id: data?.id }
}

export async function tambahTransaksiMassal(transactionsData: any[]) {
  const { periodId, schemaReady } = await requireWritablePeriod();
  const supabase = await createClient()
  const periodPatch = schemaReady && periodId ? { period_id: periodId } : {};

  // Format data for insertion
  const payload: Record<string, unknown>[] = transactionsData.map((data) => {
    const { program_id, agenda_id } = resolveLinkIds(
      data.program_id,
      data.agenda_id,
      data.activity_link
    );
    return {
      transaction_date: data.transaction_date,
      type: data.type,
      category: data.category,
      amount: Number(data.amount),
      description: data.description,
      responsible_person: data.responsible_person,
      proof_url: data.proof_url,
      folder_id: data.folder_id || null,
      program_id,
      agenda_id,
      ...periodPatch,
    };
  });

  const hasLinkedAgenda = payload.some((row) => Boolean(row.agenda_id));

  // Coba insert langsung dengan folder_id dan agenda_id.
  let { data, error } = await supabase.from('finance_transactions').insert(payload).select('id')
  const keysToOmit: string[] = [];

  if (error && error.message.includes('folder_id')) {
    keysToOmit.push('folder_id');
    const retry1 = await supabase
      .from('finance_transactions')
      .insert(payload.map((p) => omitKeys(p, keysToOmit)))
      .select('id');
    error = retry1.error;
    data = retry1.data;
  }

  if (error && isAgendaSchemaMissingError(error)) {
    if (hasLinkedAgenda) {
      throw new Error(AGENDA_SCHEMA_MISSING_MSG);
    }
    keysToOmit.push('agenda_id');
    const retry2 = await supabase
      .from('finance_transactions')
      .insert(payload.map((p) => omitKeys(p, keysToOmit)))
      .select('id');
    error = retry2.error;
    data = retry2.data;
  }

  if (error) throw new Error(formatPeriodErrorMessage(error, error.message))
  revalidatePath('/dashboard', 'layout')
  return { data }
}

export async function editTransaksi(id: string, formData: FormData) {
  const { periodId, schemaReady } = await requireWritablePeriod();
  const supabase = await createClient()
  const folder_id = formData.get('folder_id') as string || null;
  const { program_id, agenda_id } = resolveLinkIds(
    formData.get('program_id'),
    formData.get('agenda_id'),
    formData.get('activity_link')
  );

  const amount = Number(formData.get('amount'));
  if (amount <= 0) throw new Error("Nominal transaksi harus lebih dari 0");

  const payloadAll: Record<string, unknown> = {
    transaction_date: formData.get('transaction_date'),
    type: formData.get('type'),
    category: formData.get('category'),
    amount,
    description: formData.get('description'),
    responsible_person: formData.get('responsible_person'),
    proof_url: formData.get('proof_url'),
    folder_id,
    program_id,
    agenda_id,
  };

  let q1 = supabase.from('finance_transactions').update(payloadAll).eq('id', id);
  if (schemaReady && periodId) q1 = q1.eq('period_id', periodId);
  let { error } = await q1;
  const keysToOmit: string[] = [];

  if (error && error.message.includes('folder_id')) {
    keysToOmit.push('folder_id');
    let q2 = supabase
      .from('finance_transactions')
      .update(omitKeys(payloadAll, keysToOmit))
      .eq('id', id);
    if (schemaReady && periodId) q2 = q2.eq('period_id', periodId);
    const retry1 = await q2;
    error = retry1.error;
  }

  if (error && isAgendaSchemaMissingError(error)) {
    if (agenda_id) {
      throw new Error(AGENDA_SCHEMA_MISSING_MSG);
    }
    keysToOmit.push('agenda_id');
    let q3 = supabase
      .from('finance_transactions')
      .update(omitKeys(payloadAll, keysToOmit))
      .eq('id', id);
    if (schemaReady && periodId) q3 = q3.eq('period_id', periodId);
    const retry2 = await q3;
    error = retry2.error;
  }

  if (error) throw new Error(formatPeriodErrorMessage(error, error.message))
  revalidatePath('/dashboard', 'layout')
}

export async function hapusTransaksi(id: string) {
  const { periodId, schemaReady } = await requireWritablePeriod();
  const supabase = await createClient()
  
  let query = supabase.from('finance_transactions').delete().eq('id', id);
  if (schemaReady && periodId) query = query.eq('period_id', periodId);
  const { error } = await query;

  if (error) throw new Error(formatPeriodErrorMessage(error, error.message))
  revalidatePath('/dashboard', 'layout')
}

export async function parseTransaksiHarian(transaksiText: string) {
  await requireAuthUser();
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("Kunci API Gemini tidak ditemukan.");
  }

  const prompt = `Anda adalah asisten Bendahara profesional. Ekstrak teks laporan transaksi berikut ke dalam JSON.
Format JSON yang DIWAJIBKAN:
{
  "type": "string (Hanya 'Pemasukan' atau 'Pengeluaran')",
  "category": "string (Kategori singkat, misal: 'Konsumsi', 'Transportasi', 'Iuran', 'Donasi', 'Perlengkapan')",
  "amount": "number (Hanya angka nominalnya, misal: 50000. Tanpa titik atau koma)",
  "description": "string (Keterangan singkat, misal: 'Beli aqua kardus untuk rapat')",
  "responsible_person": "string (Nama pihak terkait jika disebutkan, jika tidak ada kosongkan)"
}

Teks Laporan Transaksi:
"""
${transaksiText}
"""`;

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json" }
        })
      }
    );

    if (!response.ok) throw new Error(response.statusText);
    const result = await response.json();
    const responseText = result.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!responseText) throw new Error("Respons AI kosong.");

    const parsed = JSON.parse(responseText.trim());
    return parsed;
  } catch (error: any) {
    throw new Error(error.message || "Gagal memproses dengan AI.");
  }
}

export async function parseBatchTransaksiNemotron(transaksiText: string) {
  await requireAuthUser();
  const apiKey = process.env.NEMOTRON_API_KEY || process.env.NVIDIA_API_KEY || process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error("Kunci API (NEMOTRON_API_KEY / NVIDIA_API_KEY) tidak ditemukan di .env.local");
  }

  const isNvidia = apiKey.startsWith('nvapi-');
  const apiUrl = isNvidia 
    ? 'https://integrate.api.nvidia.com/v1/chat/completions'
    : 'https://openrouter.ai/api/v1/chat/completions';
  
  // Model name can be different based on provider
  const model = isNvidia
    ? 'nvidia/llama-3.1-nemotron-70b-instruct'
    : 'nvidia/nemotron-3-ultra-550b-a55b:free';

  const prompt = `Anda adalah asisten Bendahara profesional. Ekstrak teks laporan transaksi/RAB berikut ke dalam array JSON berisi daftar transaksi.
Format JSON yang DIWAJIBKAN:
[
  {
    "type": "string (Hanya 'Pemasukan' atau 'Pengeluaran')",
    "category": "string (Kategori singkat, misal: 'Konsumsi', 'Transportasi', 'Honor', 'ATK')",
    "amount": "number (Hanya angka nominal total biayanya, misal: 50000. Tanpa titik atau koma)",
    "description": "string (Keterangan singkat, misal: 'Beli aqua kardus untuk rapat')",
    "responsible_person": "string (Nama pihak terkait jika disebutkan, jika tidak ada kosongkan)"
  }
]

Hanya kembalikan array JSON valid tanpa markdown block (\`\`\`json) dan tanpa teks apapun selain JSON. Jika ada field yang tidak diketahui, biarkan kosong.

Teks Laporan Transaksi:
"""
${transaksiText}
"""`;

  try {
    const response = await fetch(apiUrl, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model,
          messages: [{ role: "user", content: prompt }],
          temperature: 0.1
        })
      });

    if (!response.ok) {
        const errText = await response.text();
        throw new Error(errText);
    }
    const result = await response.json();
    let responseText = result.choices?.[0]?.message?.content;
    if (!responseText) throw new Error("Respons AI kosong.");

    // Clean up markdown block if present
    responseText = responseText.replace(/```json/gi, "").replace(/```/g, "").trim();

    const parsed = JSON.parse(responseText);
    if (!Array.isArray(parsed)) throw new Error("Format respons tidak sesuai (bukan array).");
    return parsed;
  } catch (error: any) {
    throw new Error(error.message || "Gagal memproses dengan AI Nemotron.");
  }
}

