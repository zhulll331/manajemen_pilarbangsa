import test from 'node:test';
import assert from 'node:assert/strict';

import {
  isCompletedProgramStatus,
  isProgramAgendaColumnMissingError,
  normalizeProgramStatus,
  normalizeProgramTitleKey,
  parseFlexibleProgramDate,
  partitionAgendasByProgram,
  planProgramBatchImport,
  stripProgramMetadataFromDescription,
  validateProgramCompletionDates,
} from '../src/lib/programs/bulkImport.ts';

test('normalizeProgramTitleKey and normalizeProgramStatus handle whitespace, casing, and variants', () => {
  assert.equal(normalizeProgramTitleKey('  Diklat   UKM   2026  '), 'diklat ukm 2026');
  assert.equal(normalizeProgramTitleKey('\u200BDiklat UKM'), 'diklat ukm');

  assert.equal(normalizeProgramStatus(''), 'Belum Dimulai');
  assert.equal(normalizeProgramStatus('selesai'), 'Selesai');
  assert.equal(normalizeProgramStatus('Sedang Berjalan'), 'Sedang Berjalan');
  assert.equal(normalizeProgramStatus('berjalan'), 'Berjalan');
  assert.equal(normalizeProgramStatus('tertunda'), 'Tertunda');

  assert.equal(isCompletedProgramStatus('Selesai'), true);
  assert.equal(isCompletedProgramStatus('Berjalan'), false);
});

test('parseFlexibleProgramDate parses serials, ISO, DD/MM/YYYY, and treats tentative text as null', () => {
  assert.equal(parseFlexibleProgramDate(''), null);
  assert.equal(parseFlexibleProgramDate('-'), null);
  assert.equal(parseFlexibleProgramDate('Tentatif'), null);
  assert.equal(parseFlexibleProgramDate('Menyesuaikan'), null);
  assert.equal(parseFlexibleProgramDate('2026-11-29'), '2026-11-29');
  assert.equal(parseFlexibleProgramDate('29/11/2026'), '2026-11-29');
  assert.equal(parseFlexibleProgramDate('29-11-2026'), '2026-11-29');
  assert.equal(parseFlexibleProgramDate('2026/11/29'), '2026-11-29');
  assert.equal(parseFlexibleProgramDate('2026-02-31'), null);

  // Excel serial 46355 -> 2026-11-29
  const serial = Math.round(Date.UTC(2026, 10, 29) / 86400000) + 25569;
  assert.equal(parseFlexibleProgramDate(serial), '2026-11-29');
  assert.equal(parseFlexibleProgramDate(String(serial)), '2026-11-29');
});

test('validateProgramCompletionDates allows missing date unless status is Selesai and guards end < start', () => {
  assert.equal(validateProgramCompletionDates('Belum Dimulai', null, null), null);
  assert.equal(validateProgramCompletionDates('Berjalan', null, null), null);
  assert.equal(validateProgramCompletionDates('Tertunda', null, null), null);

  assert.ok(validateProgramCompletionDates('Selesai', null, null));
  assert.equal(validateProgramCompletionDates('Selesai', '2026-11-29', null), null);
  assert.equal(
    validateProgramCompletionDates('Selesai', '2026-11-29', '2026-11-30'),
    null
  );
  assert.ok(validateProgramCompletionDates('Berjalan', '2026-11-30', '2026-11-29'));
});

test('planProgramBatchImport prevents existing and in-file duplicates and enforces completion dates', () => {
  const existing = [
    { id: 'prog-1', title: 'Diklat UKM Pilar Bangsa 2026' },
    { id: 'prog-2', title: 'Gebyar Lomba Edukatif HUT RI ke-81' },
  ];

  const incoming = [
    {
      Judul: '  diklat ukm pilar bangsa 2026 ',
      Divisi: 'Penalaran',
      Status: 'Selesai',
      TanggalMulai: '2026-11-01',
    },
    {
      Judul: 'Bakti Sosial Desa',
      Divisi: 'Sosial',
      PenanggungJawab: 'Divisi Sosial',
      Status: 'Belum Dimulai',
      TanggalMulai: 'Tentatif',
      TanggalSelesai: '',
    },
    {
      Judul: 'Bakti Sosial Desa',
      Divisi: 'Sosial',
      Status: 'Belum Dimulai',
    },
    {
      Judul: 'Pelatihan Desain Grafis',
      Divisi: 'Humas',
      Status: 'Selesai',
      TanggalMulai: '',
    },
    {
      Judul: 'Lomba Debat Mahasiswa',
      Divisi: 'Penalaran',
      Status: 'Selesai',
      TanggalMulai: '15/12/2026',
    },
  ];

  const skipPlan = planProgramBatchImport(incoming, existing, 'skip');
  assert.equal(skipPlan.toInsert.length, 2);
  assert.equal(skipPlan.toInsert[0].title, 'Bakti Sosial Desa');
  assert.equal(skipPlan.toInsert[0].start_date, null);
  assert.equal(skipPlan.toInsert[1].title, 'Lomba Debat Mahasiswa');
  assert.equal(skipPlan.toInsert[1].start_date, '2026-12-15');
  assert.equal(skipPlan.skippedExisting.length, 1);
  assert.equal(skipPlan.skippedInFile.length, 1);
  assert.equal(skipPlan.invalidRows.length, 1);
  assert.equal(skipPlan.invalidRows[0].title, 'Pelatihan Desain Grafis');

  const updatePlan = planProgramBatchImport(incoming, existing, 'update');
  assert.equal(updatePlan.toUpdate.length, 1);
  assert.equal(updatePlan.toUpdate[0].existingProgramId, 'prog-1');
  assert.equal(updatePlan.skippedExisting.length, 0);
});

test('partitionAgendasByProgram separates synced Proker agendas from non-Proker meetings/activities', () => {
  const agendas = [
    { id: 'ag-1', title: 'Diklat UKM 2026', program_id: 'p-1', category: 'Proker' },
    { id: 'ag-2', title: 'Sharing Session', program_id: null, category: 'Acara' },
    { id: 'ag-3', title: 'Rapat Evaluasi Bulanan', program_id: null, category: 'Rapat' },
    { id: 'ag-4', title: 'Legacy Proker', program_id: null, category: 'Proker' },
  ];

  const { prokerAgendas, nonProkerAgendas } = partitionAgendasByProgram(agendas);
  assert.deepEqual(
    prokerAgendas.map((a) => a.id),
    ['ag-1', 'ag-4']
  );
  assert.deepEqual(
    nonProkerAgendas.map((a) => a.id),
    ['ag-2', 'ag-3']
  );
});

test('stripProgramMetadataFromDescription and isProgramAgendaColumnMissingError work safely', () => {
  const desc = 'Deskripsi utama.\n\n---\n[COVER_URL]: https://example.com/a\n[SK_URL]: https://example.com/b';
  assert.equal(stripProgramMetadataFromDescription(desc), 'Deskripsi utama.');
  assert.equal(
    isProgramAgendaColumnMissingError({
      code: '42703',
      message: 'column agendas.program_id does not exist',
    }),
    true
  );
  assert.equal(
    isProgramAgendaColumnMissingError({ code: '23505', message: 'unique violation' }),
    false
  );
});
