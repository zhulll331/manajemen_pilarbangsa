import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildFinanceActivityOptions,
  buildPresensiAgendaOptions,
  countOptionsByGroup,
  filterSearchableOptions,
} from '../src/lib/ui/searchableSelect.ts';

const SAMPLE_OPTIONS = [
  {
    value: '',
    label: 'Bukan Proker / Kebutuhan Internal',
    group: 'internal',
    subtitle: 'Transaksi operasional rutin non-kegiatan',
    keywords: 'internal operasional',
  },
  {
    value: 'program:p-1',
    label: 'Diklat UKM Pilar Bangsa 2026',
    group: 'program',
    subtitle: 'Penalaran & Program Kompetisi · Selesai',
    keywords: 'proker penalaran',
  },
  {
    value: 'program:p-2',
    label: 'Pengabdian Masyarakat Berbasis Desa Binaan',
    group: 'program',
    subtitle: 'Pengabdian & Advokasi · Berjalan',
    keywords: 'proker pengabdian advokasi',
  },
  {
    value: 'agenda:a-1',
    label: 'Sharing Session',
    group: 'agenda',
    subtitle: '2026-11-29 · Acara',
    keywords: 'agenda acara 2026-11-29',
  },
];

test('filterSearchableOptions filters by multi-word tokens across label, subtitle, and keywords', () => {
  assert.equal(filterSearchableOptions(SAMPLE_OPTIONS, '').length, 4);

  const diklatMatches = filterSearchableOptions(SAMPLE_OPTIONS, 'diklat penalaran');
  assert.deepEqual(
    diklatMatches.map((o) => o.value),
    ['program:p-1']
  );

  const sharingMatches = filterSearchableOptions(SAMPLE_OPTIONS, 'SHARING 2026-11-29');
  assert.deepEqual(
    sharingMatches.map((o) => o.value),
    ['agenda:a-1']
  );

  assert.equal(filterSearchableOptions(SAMPLE_OPTIONS, 'tidakada').length, 0);
});

test('filterSearchableOptions and countOptionsByGroup handle group filters properly', () => {
  assert.deepEqual(countOptionsByGroup(SAMPLE_OPTIONS), {
    total: 3,
    program: 2,
    agenda: 1,
  });

  const onlyPrograms = filterSearchableOptions(SAMPLE_OPTIONS, '', 'program');
  assert.deepEqual(
    onlyPrograms.map((o) => o.value),
    ['program:p-1', 'program:p-2']
  );

  const onlyAgendas = filterSearchableOptions(SAMPLE_OPTIONS, '', 'agenda');
  assert.deepEqual(
    onlyAgendas.map((o) => o.value),
    ['agenda:a-1']
  );
});

test('buildFinanceActivityOptions and buildPresensiAgendaOptions format searchable lists cleanly', () => {
  const financeOpts = buildFinanceActivityOptions(
    [{ id: 'p1', title: 'Diklat UKM', division: 'Penalaran', status: 'Selesai' }],
    [{ id: 'a1', title: 'Sharing Session', date: '2026-11-29', category: 'Acara' }]
  );
  assert.equal(financeOpts.length, 3);
  assert.equal(financeOpts[0].group, 'internal');
  assert.equal(financeOpts[1].value, 'program:p1');
  assert.equal(financeOpts[1].subtitle, 'Penalaran · Selesai');
  assert.equal(financeOpts[2].value, 'agenda:a1');
  assert.equal(financeOpts[2].subtitle, '2026-11-29 · Acara');

  const presensiOpts = buildPresensiAgendaOptions(
    [{ id: 'ag-p', title: 'Diklat UKM', date: null }],
    [{ id: 'ag-r', title: 'Rapat Pleno', date: '2026-12-01', category: 'Rapat' }]
  );
  assert.equal(presensiOpts.length, 2);
  assert.equal(presensiOpts[0].subtitle, 'Jadwal menyusul');
  assert.equal(presensiOpts[1].subtitle, '2026-12-01 · Rapat');
});
