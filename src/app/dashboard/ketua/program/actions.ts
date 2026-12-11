'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/utils/supabase/server'
import { requireAuthUser } from '@/utils/auth-guard'
import { requireWritablePeriod } from '@/lib/periods/server'
import { formatPeriodErrorMessage } from '@/lib/periods/utils'
import { invalidateKnowledgeCache } from '@/lib/ai/knowledge'
import {
  type DuplicateProgramMode,
  isProgramAgendaColumnMissingError,
  normalizeProgramStatus,
  normalizeProgramTitleKey,
  parseFlexibleProgramDate,
  planProgramBatchImport,
  stripProgramMetadataFromDescription,
  validateProgramCompletionDates,
} from '@/lib/programs/bulkImport'

type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>

async function syncProgramAgendaFallback(
  supabase: ServerSupabaseClient,
  program: {
    id: string
    title: string
    description?: string | null
    start_date?: string | null
    period_id?: string | null
  },
  periodId: string | null,
  schemaReady: boolean
): Promise<void> {
  const effectivePeriodId = program.period_id ?? (schemaReady ? periodId : null)
  const cleanDesc = stripProgramMetadataFromDescription(program.description)

  const { data: linkedAgenda, error: linkedError } = await supabase
    .from('agendas')
    .select('id, description, date')
    .eq('program_id', program.id)
    .maybeSingle()

  if (linkedError) {
    if (isProgramAgendaColumnMissingError(linkedError)) {
      return
    }
    return
  }

  if (linkedAgenda) {
    await supabase
      .from('agendas')
      .update({
        title: program.title,
        description: cleanDesc ?? linkedAgenda.description ?? null,
        date: program.start_date ?? null,
        category: 'Proker',
        ...(effectivePeriodId ? { period_id: effectivePeriodId } : {}),
      })
      .eq('id', linkedAgenda.id)
    return
  }

  let qUnlinked = supabase
    .from('agendas')
    .select('id, title, description, date')
    .is('program_id', null)
    .order('created_at', { ascending: true })

  if (effectivePeriodId) {
    qUnlinked = qUnlinked.eq('period_id', effectivePeriodId)
  }

  const { data: unlinkedAgendas } = await qUnlinked
  const normalizedTarget = normalizeProgramTitleKey(program.title)
  const matched = (unlinkedAgendas || []).find(
    (agenda) => normalizeProgramTitleKey(agenda.title) === normalizedTarget
  )

  if (matched) {
    await supabase
      .from('agendas')
      .update({
        program_id: program.id,
        category: 'Proker',
        date: program.start_date ?? matched.date ?? null,
        description: cleanDesc ?? matched.description ?? null,
      })
      .eq('id', matched.id)
    return
  }

  await supabase.from('agendas').insert({
    title: program.title,
    description: cleanDesc,
    date: program.start_date ?? null,
    category: 'Proker',
    program_id: program.id,
    ...(effectivePeriodId ? { period_id: effectivePeriodId } : {}),
  })
}

async function fetchExistingProgramsInPeriod(
  supabase: ServerSupabaseClient,
  periodId: string | null,
  schemaReady: boolean
): Promise<Array<{ id: string; title: string }>> {
  let query = supabase.from('programs').select('id, title')
  if (schemaReady && periodId) {
    query = query.eq('period_id', periodId)
  }
  const { data } = await query
  return (data || []) as Array<{ id: string; title: string }>
}

export async function tambahProgram(formData: FormData) {
  const { periodId, schemaReady } = await requireWritablePeriod()
  const supabase = await createClient()

  const title = String(formData.get('title') || '').trim()
  if (!title) {
    throw new Error('Judul Program Kerja wajib diisi.')
  }

  const status = normalizeProgramStatus(formData.get('status'))
  const startDate = parseFlexibleProgramDate(formData.get('start_date'))
  const endDate = parseFlexibleProgramDate(formData.get('end_date'))

  const dateValidationError = validateProgramCompletionDates(status, startDate, endDate)
  if (dateValidationError) {
    throw new Error(dateValidationError)
  }

  const existingPrograms = await fetchExistingProgramsInPeriod(supabase, periodId, schemaReady)
  const targetKey = normalizeProgramTitleKey(title)
  if (existingPrograms.some((p) => normalizeProgramTitleKey(p.title) === targetKey)) {
    throw new Error(`Program Kerja "${title}" sudah terdaftar pada periode ini.`)
  }

  const payload: Record<string, unknown> = {
    title,
    description: String(formData.get('description') || '').trim() || null,
    division: String(formData.get('division') || '').trim() || null,
    person_in_charge: String(formData.get('person_in_charge') || '').trim() || null,
    status,
    start_date: startDate,
    end_date: endDate,
  }
  if (schemaReady && periodId) {
    payload.period_id = periodId
  }

  const { data: inserted, error } = await supabase
    .from('programs')
    .insert(payload)
    .select('id, title, description, start_date, period_id')
    .single()

  if (error) throw new Error(formatPeriodErrorMessage(error, error.message))
  if (inserted) {
    await syncProgramAgendaFallback(supabase, inserted, periodId, schemaReady)
  }

  invalidateKnowledgeCache()
  revalidatePath('/dashboard', 'layout')
  revalidatePath('/program-kerja')
}

export async function editProgram(id: string, formData: FormData) {
  const { periodId, schemaReady } = await requireWritablePeriod()
  const supabase = await createClient()

  const title = String(formData.get('title') || '').trim()
  if (!title) {
    throw new Error('Judul Program Kerja wajib diisi.')
  }

  const status = normalizeProgramStatus(formData.get('status'))
  const startDate = parseFlexibleProgramDate(formData.get('start_date'))
  const endDate = parseFlexibleProgramDate(formData.get('end_date'))

  const dateValidationError = validateProgramCompletionDates(status, startDate, endDate)
  if (dateValidationError) {
    throw new Error(dateValidationError)
  }

  const existingPrograms = await fetchExistingProgramsInPeriod(supabase, periodId, schemaReady)
  const targetKey = normalizeProgramTitleKey(title)
  if (
    existingPrograms.some(
      (p) => p.id !== id && normalizeProgramTitleKey(p.title) === targetKey
    )
  ) {
    throw new Error(`Program Kerja "${title}" sudah ada pada periode ini.`)
  }

  let query = supabase
    .from('programs')
    .update({
      title,
      description: String(formData.get('description') || '').trim() || null,
      division: String(formData.get('division') || '').trim() || null,
      person_in_charge: String(formData.get('person_in_charge') || '').trim() || null,
      status,
      start_date: startDate,
      end_date: endDate,
    })
    .eq('id', id)

  if (schemaReady && periodId) {
    query = query.eq('period_id', periodId)
  }

  const { data: updated, error } = await query
    .select('id, title, description, start_date, period_id')
    .single()

  if (error) throw new Error(formatPeriodErrorMessage(error, error.message))
  if (updated) {
    await syncProgramAgendaFallback(supabase, updated, periodId, schemaReady)
  }

  invalidateKnowledgeCache()
  revalidatePath('/dashboard', 'layout')
  revalidatePath('/program-kerja')
}

export async function hapusProgram(id: string) {
  const { periodId, schemaReady } = await requireWritablePeriod()
  const supabase = await createClient()

  // Jika agenda terkait belum memiliki catatan presensi, hapus agar tidak menjadi yatim
  const { data: linkedAgenda, error: agendaProbeErr } = await supabase
    .from('agendas')
    .select('id')
    .eq('program_id', id)
    .maybeSingle()

  if (!agendaProbeErr && linkedAgenda) {
    const { count } = await supabase
      .from('attendance')
      .select('id', { count: 'exact', head: true })
      .eq('agenda_id', linkedAgenda.id)

    if ((count ?? 0) === 0) {
      await supabase.from('agendas').delete().eq('id', linkedAgenda.id)
    }
  }

  let query = supabase.from('programs').delete().eq('id', id)
  if (schemaReady && periodId) {
    query = query.eq('period_id', periodId)
  }

  const { error } = await query

  if (error) throw new Error(formatPeriodErrorMessage(error, error.message))
  invalidateKnowledgeCache()
  revalidatePath('/dashboard', 'layout')
  revalidatePath('/program-kerja')
}

export interface ImportProgramBatchResult {
  inserted: number
  updated: number
  skippedExisting: number
  skippedInFile: number
  invalidCount: number
  skippedTitles: string[]
}

export async function importProgramBatch(
  data: Record<string, unknown>[],
  options?: { duplicateMode?: DuplicateProgramMode }
): Promise<ImportProgramBatchResult> {
  const { periodId, schemaReady } = await requireWritablePeriod()
  const supabase = await createClient()
  const duplicateMode: DuplicateProgramMode = options?.duplicateMode ?? 'skip'

  const existingPrograms = await fetchExistingProgramsInPeriod(supabase, periodId, schemaReady)
  const plan = planProgramBatchImport(data, existingPrograms, duplicateMode)

  const blockingInvalid = plan.invalidRows.filter((row) => Boolean(row.title.trim()))
  if (blockingInvalid.length > 0) {
    const sample = blockingInvalid
      .slice(0, 3)
      .map((row) => `Baris #${row.rowIndex} (${row.title}): ${row.reason}`)
      .join('; ')
    throw new Error(sample)
  }

  let insertedCount = 0
  if (plan.toInsert.length > 0) {
    const insertPayload = plan.toInsert.map((row) => ({
      title: row.title,
      description: row.description,
      division: row.division,
      person_in_charge: row.person_in_charge,
      status: row.status,
      start_date: row.start_date,
      end_date: row.end_date,
      ...(schemaReady && periodId ? { period_id: periodId } : {}),
    }))

    const { data: insertedRows, error } = await supabase
      .from('programs')
      .insert(insertPayload)
      .select('id, title, description, start_date, period_id')

    if (error) throw new Error(formatPeriodErrorMessage(error, error.message))

    insertedCount = (insertedRows || []).length
    if (insertedRows && insertedRows.length > 0) {
      await Promise.all(
        insertedRows.map((program) =>
          syncProgramAgendaFallback(supabase, program, periodId, schemaReady)
        )
      )
    }
  }

  let updatedCount = 0
  if (plan.toUpdate.length > 0) {
    for (const row of plan.toUpdate) {
      if (!row.existingProgramId) continue
      const updatePatch: Record<string, unknown> = {
        title: row.title,
        status: row.status,
        start_date: row.start_date,
        end_date: row.end_date,
      }
      if (row.description !== null) updatePatch.description = row.description
      if (row.division !== null) updatePatch.division = row.division
      if (row.person_in_charge !== null) updatePatch.person_in_charge = row.person_in_charge

      let updateQuery = supabase
        .from('programs')
        .update(updatePatch)
        .eq('id', row.existingProgramId)

      if (schemaReady && periodId) {
        updateQuery = updateQuery.eq('period_id', periodId)
      }

      const { data: updatedRow, error } = await updateQuery
        .select('id, title, description, start_date, period_id')
        .single()

      if (error) throw new Error(formatPeriodErrorMessage(error, error.message))
      updatedCount += 1
      if (updatedRow) {
        await syncProgramAgendaFallback(supabase, updatedRow, periodId, schemaReady)
      }
    }
  }

  if (insertedCount > 0 || updatedCount > 0) {
    invalidateKnowledgeCache()
    revalidatePath('/dashboard', 'layout')
    revalidatePath('/program-kerja')
  }

  return {
    inserted: insertedCount,
    updated: updatedCount,
    skippedExisting: plan.skippedExisting.length,
    skippedInFile: plan.skippedInFile.length,
    invalidCount: plan.invalidRows.length,
    skippedTitles: plan.skippedExisting.map((r) => r.title),
  }
}

export async function parseProgramKerja(ideText: string) {
  await requireAuthUser()
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    throw new Error('Kunci API Gemini tidak ditemukan.')
  }

  const prompt = `Anda adalah asisten Ketua Organisasi. Ekstrak teks ide / brainstorming program kerja berikut ke dalam JSON.
Format JSON yang DIWAJIBKAN:
{
  "title": "string (Judul program yang formal dan representatif)",
  "description": "string (Deskripsi / tujuan rinci program)",
  "division": "string (Nama divisi yang paling cocok, misal: Humas, Pendidikan, Sosial. Jika tidak tahu, kosongkan)",
  "person_in_charge": "string (Nama penanggung jawab jika disebutkan, jika tidak ada kosongkan)"
}

Teks Ide Program:
"""
${ideText}
"""`

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      }
    )

    if (!response.ok) throw new Error(response.statusText)
    const result = await response.json()
    const responseText = result.candidates?.[0]?.content?.parts?.[0]?.text
    if (!responseText) throw new Error('Respons AI kosong.')

    const parsed = JSON.parse(responseText.trim())
    return parsed
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Gagal memproses dengan AI.'
    throw new Error(message || 'Gagal memproses dengan AI.')
  }
}
