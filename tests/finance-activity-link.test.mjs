import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildActivityExpenseSummary,
  decodeActivityLinkValue,
  encodeActivityLinkValue,
  formatAgendaOptionLabel,
  groupTransactionsByActivity,
  isAgendaSchemaMissingError,
  makeUniqueExcelSheetName,
  resolveTransactionActivity,
} from '../src/lib/finance/activityLink.ts';

test('encodeActivityLinkValue and decodeActivityLinkValue handle programs, agendas, empty, and legacy IDs', () => {
  assert.equal(encodeActivityLinkValue('prog-1', null), 'program:prog-1');
  assert.equal(encodeActivityLinkValue(null, 'ag-1'), 'agenda:ag-1');
  assert.equal(encodeActivityLinkValue('prog-1', 'ag-1'), 'agenda:ag-1');
  assert.equal(encodeActivityLinkValue('', ''), '');

  assert.deepEqual(decodeActivityLinkValue('program:prog-1'), {
    program_id: 'prog-1',
    agenda_id: null,
  });
  assert.deepEqual(decodeActivityLinkValue('agenda:ag-1'), {
    program_id: null,
    agenda_id: 'ag-1',
  });
  assert.deepEqual(decodeActivityLinkValue(''), {
    program_id: null,
    agenda_id: null,
  });
  assert.deepEqual(decodeActivityLinkValue('raw-uuid-legacy'), {
    program_id: 'raw-uuid-legacy',
    agenda_id: null,
  });
});

test('formatAgendaOptionLabel formats date and category cleanly', () => {
  assert.equal(
    formatAgendaOptionLabel({
      title: 'Sharing Session',
      date: '2026-11-29',
      category: 'Acara',
    }),
    'Sharing Session (2026-11-29 · Acara)'
  );
  assert.equal(
    formatAgendaOptionLabel({ title: 'Rapat Koordinasi', date: '2026-12-01', category: null }),
    'Rapat Koordinasi (2026-12-01)'
  );
  assert.equal(
    formatAgendaOptionLabel({ title: 'Pelatihan', date: null, category: 'Pelatihan' }),
    'Pelatihan (Pelatihan)'
  );
  assert.equal(
    formatAgendaOptionLabel({ title: 'Tanpa Metadata', date: null, category: null }),
    'Tanpa Metadata'
  );
});

test('resolveTransactionActivity and isAgendaSchemaMissingError classify activity links accurately', () => {
  assert.deepEqual(
    resolveTransactionActivity({
      program_id: 'p1',
      programs: { title: 'Diklat UKM' },
    }),
    {
      kind: 'program',
      id: 'p1',
      title: 'Diklat UKM',
      shortLabel: 'Proker',
      exportLabel: 'Diklat UKM',
      category: null,
    }
  );

  assert.deepEqual(
    resolveTransactionActivity({
      agenda_id: 'a1',
      agendas: { title: 'Sharing Session', category: 'Acara' },
    }),
    {
      kind: 'agenda',
      id: 'a1',
      title: 'Sharing Session',
      shortLabel: 'Agenda',
      exportLabel: '[Agenda] Sharing Session',
      category: 'Acara',
    }
  );

  assert.equal(resolveTransactionActivity({ program_id: null, agenda_id: null }), null);

  assert.equal(isAgendaSchemaMissingError({ code: 'PGRST200', message: 'relationship not found' }), true);
  assert.equal(isAgendaSchemaMissingError({ code: '42703', message: 'column agenda_id does not exist' }), true);
  assert.equal(
    isAgendaSchemaMissingError({
      code: 'PGRST204',
      message: "Could not find the 'agenda_id' column of 'finance_transactions' in the schema cache",
    }),
    true
  );
  assert.equal(isAgendaSchemaMissingError({ code: '23505', message: 'duplicate key value' }), false);
});

test('groupTransactionsByActivity groups Proker and Agenda rows separately by type and deduplicates proof URLs', () => {
  const rows = [
    {
      id: 'tx-1',
      transaction_date: '2026-11-29',
      type: 'Pengeluaran',
      category: 'Konsumsi',
      amount: 50000,
      running_balance: 950000,
      responsible_person: 'Sekre',
      proof_url: 'https://drive.google.com/a,https://drive.google.com/b',
      agenda_id: 'ag-1',
      agendas: { title: 'Sharing Session', category: 'Acara' },
    },
    {
      id: 'tx-2',
      transaction_date: '2026-11-30',
      type: 'Pengeluaran',
      category: 'Banner',
      amount: 75000,
      running_balance: 875000,
      responsible_person: 'Humas',
      proof_url: 'https://drive.google.com/b,https://drive.google.com/c',
      agenda_id: 'ag-1',
      agendas: { title: 'Sharing Session', category: 'Acara' },
    },
    {
      id: 'tx-3',
      transaction_date: '2026-11-29',
      type: 'Pemasukan',
      category: 'Sponsor',
      amount: 100000,
      running_balance: 1000000,
      responsible_person: 'Bendahara',
      proof_url: '',
      agenda_id: 'ag-1',
      agendas: { title: 'Sharing Session', category: 'Acara' },
    },
    {
      id: 'tx-4',
      transaction_date: '2026-11-28',
      type: 'Pengeluaran',
      category: 'Perlengkapan',
      amount: 120000,
      running_balance: 900000,
      responsible_person: 'Panitia',
      proof_url: '',
      program_id: 'pr-1',
      programs: { title: 'Diklat UKM' },
    },
    {
      id: 'tx-5',
      transaction_date: '2026-11-27',
      type: 'Pengeluaran',
      category: 'ATK',
      amount: 20000,
      running_balance: 1020000,
      responsible_person: 'Bendahara',
      proof_url: '',
    },
  ];

  const grouped = groupTransactionsByActivity(rows);
  assert.equal(grouped.length, 4);

  const agendaOut = grouped.find((r) => r.id === 'grouped-agenda:ag-1:Pengeluaran');
  assert.ok(agendaOut);
  assert.equal(agendaOut.amount, 125000);
  assert.equal(agendaOut.description, 'Total Pengeluaran Agenda: Sharing Session');
  assert.equal(agendaOut._activityShortLabel, 'Agenda');
  assert.equal(agendaOut._originalRows.length, 2);
  assert.equal(agendaOut.responsible_person, 'Humas');
  assert.equal(
    agendaOut.proof_url,
    'https://drive.google.com/a,https://drive.google.com/b,https://drive.google.com/c'
  );

  const agendaIn = grouped.find((r) => r.id === 'grouped-agenda:ag-1:Pemasukan');
  assert.ok(agendaIn);
  assert.equal(agendaIn.amount, 100000);

  const prokerOut = grouped.find((r) => r.id === 'grouped-program:pr-1:Pengeluaran');
  assert.ok(prokerOut);
  assert.equal(prokerOut.description, 'Total Pengeluaran Proker: Diklat UKM');

  const internalRow = grouped.find((r) => r.id === 'tx-5');
  assert.ok(internalRow);
});

test('buildActivityExpenseSummary and makeUniqueExcelSheetName summarize Proker & Agenda expenses and prevent Excel sheet collisions', () => {
  const transactions = [
    {
      type: 'Pengeluaran',
      transaction_date: '2026-11-29',
      amount: 50000,
      agenda_id: 'ag-1',
      agendas: { title: 'Sharing Session' },
    },
    {
      type: 'Pengeluaran',
      transaction_date: '2026-11-30',
      amount: 30000,
      agenda_id: 'ag-1',
      agendas: { title: 'Sharing Session' },
    },
    {
      type: 'Pemasukan',
      transaction_date: '2026-11-30',
      amount: 999999,
      agenda_id: 'ag-1',
      agendas: { title: 'Sharing Session' },
    },
    {
      type: 'Pengeluaran',
      transaction_date: '2026-08-17',
      amount: 200000,
      program_id: 'pr-1',
      programs: { title: 'Diklat UKM' },
    },
    {
      type: 'Pengeluaran',
      transaction_date: '2026-09-01',
      amount: 15000,
    },
    {
      type: 'Pengeluaran',
      transaction_date: '2025-12-01',
      amount: 500000,
      agenda_id: 'ag-old',
      agendas: { title: 'Acara Tahun Lalu' },
    },
  ];

  const summary = buildActivityExpenseSummary(transactions, 2026);
  assert.equal(summary.internalTotal, 15000);
  assert.deepEqual(summary.items, [
    { key: 'program:pr-1', kind: 'program', title: 'Diklat UKM', total: 200000 },
    { key: 'agenda:ag-1', kind: 'agenda', title: 'Sharing Session', total: 80000 },
  ]);

  const used = new Set();
  const s1 = makeUniqueExcelSheetName('Agenda - Kegiatan Sangat Panjang Sekali Namanya [2026]?', used);
  const s2 = makeUniqueExcelSheetName('Agenda - Kegiatan Sangat Panjang Sekali Namanya [2026]*', used);
  assert.ok(s1.length <= 31);
  assert.ok(s2.length <= 31);
  assert.notEqual(s1, s2);
  assert.equal(/[\\/*?:\[\]]/.test(s1), false);
  assert.equal(/[\\/*?:\[\]]/.test(s2), false);
});
