'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/utils/supabase/server'
import { requireAuthUser } from '@/utils/auth-guard'
import { requireWritablePeriod } from '@/lib/periods/server'
import { formatPeriodErrorMessage, isSchemaMissingError } from '@/lib/periods/utils'

export async function tambahIuran(formData: FormData) {
  const { periodId, schemaReady } = await requireWritablePeriod();
  const supabase = await createClient()
  
  const memberId = formData.get('member_id');
  const paymentDate = formData.get('payment_date');
  const month = Number(formData.get('month'));
  const amount = Number(formData.get('amount'));
  
  if (month < 1 || month > 12) throw new Error("Bulan tidak valid");

  const { error } = await supabase.from('dues').insert({
    member_id: memberId === "" ? null : memberId,
    month,
    year: Number(formData.get('year')),
    amount,
    status: formData.get('status'),
    payment_date: paymentDate ? paymentDate : null,
    proof_url: formData.get('proof_url'),
    ...(schemaReady && periodId ? { period_id: periodId } : {}),
  })

  if (error) throw new Error(formatPeriodErrorMessage(error, error.message))
  revalidatePath('/dashboard', 'layout')
}

export async function editIuran(id: string, formData: FormData) {
  const { periodId, schemaReady } = await requireWritablePeriod();
  const supabase = await createClient()
  
  const memberId = formData.get('member_id');
  const paymentDate = formData.get('payment_date');
  const month = Number(formData.get('month'));
  const amount = Number(formData.get('amount'));
  
  if (month < 1 || month > 12) throw new Error("Bulan tidak valid");

  let query = supabase.from('dues')
    .update({
      member_id: memberId === "" ? null : memberId,
      month,
      year: Number(formData.get('year')),
      amount,
      status: formData.get('status'),
      payment_date: paymentDate ? paymentDate : null,
      proof_url: formData.get('proof_url')
    })
    .eq('id', id);

  if (schemaReady && periodId) query = query.eq('period_id', periodId);
  const { error } = await query;

  if (error) throw new Error(formatPeriodErrorMessage(error, error.message))
  revalidatePath('/dashboard', 'layout')
}

export async function hapusIuran(id: string) {
  const { periodId, schemaReady } = await requireWritablePeriod();
  const supabase = await createClient()
  
  let query = supabase.from('dues').delete().eq('id', id);
  if (schemaReady && periodId) query = query.eq('period_id', periodId);
  const { error } = await query;

  if (error) throw new Error(formatPeriodErrorMessage(error, error.message))
  revalidatePath('/dashboard', 'layout')
}

export async function tambahIuranMassal(data: any[]) {
  const { periodId, schemaReady } = await requireWritablePeriod();
  const supabase = await createClient()
  
  const payload = schemaReady && periodId
    ? data.map(row => ({ ...row, period_id: periodId }))
    : data;

  const { error } = await supabase.from('dues').insert(payload)

  if (error) throw new Error(formatPeriodErrorMessage(error, error.message))
  revalidatePath('/dashboard', 'layout')
}

export async function isGeminiConfigured() {
  return !!process.env.GEMINI_API_KEY;
}

export async function parseIuranAI(rawText: string, members: { id: string, name: string }[]) {
  await requireAuthUser();
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("API Key Gemini tidak ditemukan. Hubungi admin.");

  const membersListStr = members.map(m => `- ${m.name} (ID: ${m.id})`).join("\n");

  const prompt = `
Anda adalah sistem pengekstrak data pembayaran iuran kas.
Tugas Anda membaca teks kotor dari catatan HP, dan mencocokkannya dengan daftar anggota resmi berikut:
${membersListStr}

Catatan kotor:
"""
${rawText}
"""

Instruksi:
1. Ekstrak siapa saja yang membayar iuran dan BERAPA TOTAL NOMINAL uang yang mereka bayarkan dari teks kotor.
   (Misal: "Andi 15k" berarti 15000, "Budi bayar 5000" berarti 5000). Nominal HARUS angka.
2. **PENTING**: Jika hanya tertulis nama saja tanpa nominal uang (contoh: "Andi", "Budi"), asumsikan nominal uangnya adalah 5000.
3. Cocokkan nama mereka dengan daftar anggota resmi di atas secara fuzzy.
4. Kumpulkan SEMUA NAMA yang ada di catatan kotor tetapi TIDAK BERHASIL DICOCOKKAN dengan daftar resmi ke dalam array "unmatched_names".
5. Format output HARUS berupa JSON murni dengan format object seperti berikut, tanpa backticks atau teks tambahan apa pun. Contoh:
{
  "matched": [
    { "member_id": "id-dari-daftar", "name": "Nama Resmi", "total_amount": 15000 }
  ],
  "unmatched_names": [
    "Nama Asing 1", "Bukan Anggota 2"
  ]
}
  `;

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

    let cleanText = responseText.trim();
    
    // Hapus code block markdown jika ada (```json atau ```)
    if (cleanText.startsWith("```json")) {
      cleanText = cleanText.replace(/^```json/, "").replace(/```$/, "").trim();
    } else if (cleanText.startsWith("```")) {
      cleanText = cleanText.replace(/^```/, "").replace(/```$/, "").trim();
    }
    
    // Strategi paling tangguh: ekstrak objek JSON pertama yang valid 
    // menggunakan pencocokan kurung kurawal { } secara manual.
    // Ini menangani kasus di mana Gemini menambahkan teks tambahan SETELAH JSON.
    const firstBrace = cleanText.indexOf('{');
    if (firstBrace === -1) throw new Error("Tidak ditemukan objek JSON dalam respons AI.");
    
    let depth = 0;
    let endIndex = -1;
    for (let i = firstBrace; i < cleanText.length; i++) {
      if (cleanText[i] === '{') depth++;
      else if (cleanText[i] === '}') {
        depth--;
        if (depth === 0) {
          endIndex = i;
          break;
        }
      }
    }
    
    if (endIndex === -1) throw new Error("JSON tidak lengkap dalam respons AI.");
    
    const jsonOnly = cleanText.slice(firstBrace, endIndex + 1);
    return JSON.parse(jsonOnly);
  } catch (error: any) {
    throw new Error(error.message || "Gagal memproses dengan AI.");
  }
}

export async function tambahIuranMassalAI(duesData: any[], totalAmount: number, description: string) {
  const { periodId, schemaReady } = await requireWritablePeriod();
  const supabase = await createClient();
  
  // Insert ke tabel dues saja — tabel dues adalah source of truth untuk iuran.
  // Halaman Transaksi akan menampilkan dues sebagai baris virtual agar tidak terjadi double-counting.
  if (duesData.length > 0) {
    const payload = schemaReady && periodId
      ? duesData.map(row => ({ ...row, period_id: periodId }))
      : duesData;
    const { error: duesError } = await supabase.from('dues').insert(payload);
    if (duesError) throw new Error("Gagal menyimpan iuran: " + formatPeriodErrorMessage(duesError, duesError.message));
  }

  revalidatePath('/dashboard', 'layout');
}

export async function aturMulaiKasAnggotaMassal(input: {
  memberIds: string[];
  startMonth: number | null;
  startYear: number | null;
}): Promise<{ success: boolean; updatedCount: number }> {
  const { periodId, schemaReady } = await requireWritablePeriod();
  const uniqueIds = Array.from(
    new Set(
      (input.memberIds || [])
        .filter((id): id is string => typeof id === 'string')
        .map((id) => id.trim())
        .filter(Boolean)
    )
  );

  if (uniqueIds.length === 0) {
    throw new Error('Pilih minimal satu anggota.');
  }
  if (uniqueIds.length > 300) {
    throw new Error('Maksimal 300 anggota dapat diperbarui dalam satu batch.');
  }

  const isReset = input.startMonth === null && input.startYear === null;
  if (!isReset) {
    const m = Number(input.startMonth);
    const y = Number(input.startYear);
    if (!Number.isInteger(m) || m < 1 || m > 12 || !Number.isInteger(y) || y < 2020 || y > 2100) {
      throw new Error('Bulan atau tahun mulai wajib kas tidak valid.');
    }
  }

  const supabase = await createClient();
  let query = supabase
    .from('members')
    .update({
      dues_start_month: isReset ? null : Number(input.startMonth),
      dues_start_year: isReset ? null : Number(input.startYear),
    })
    .in('id', uniqueIds);

  if (schemaReady && periodId) {
    query = query.eq('period_id', periodId);
  }

  const { error } = await query;
  if (error) {
    if (isSchemaMissingError(error)) {
      throw new Error(
        'Migrasi database Tahap 22 (supabase_tahap22_iuran_anggota_baru.sql) belum dijalankan di Supabase SQL Editor.'
      );
    }
    throw new Error(formatPeriodErrorMessage(error, error.message));
  }

  revalidatePath('/dashboard', 'layout');
  return { success: true, updatedCount: uniqueIds.length };
}

