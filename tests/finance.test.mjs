import test from 'node:test';
import assert from 'node:assert/strict';

import {
  calculateUnpaidMembersCount,
  formatDuesStartLabel,
  formatMatrixData,
  isMonthRequiredForMember,
  parseDuesStartMonthInput,
} from '../src/utils/finance.ts';
import { matchMemberNamesForDuesStart } from '../src/lib/members/duesStart.ts';

test('isMonthRequiredForMember, formatDuesStartLabel, and parseDuesStartMonthInput handle new-member start month accurately', () => {
  assert.equal(formatDuesStartLabel(11, 2026), 'Mulai Nov 2026');
  assert.equal(formatDuesStartLabel(null, null), null);
  assert.deepEqual(parseDuesStartMonthInput('2026-11'), { month: 11, year: 2026 });
  assert.deepEqual(parseDuesStartMonthInput(''), { month: null, year: null });

  const newMember = { dues_start_month: 11, dues_start_year: 2026 };
  assert.equal(isMonthRequiredForMember(7, 2026, newMember), false);
  assert.equal(isMonthRequiredForMember(10, 2026, newMember), false);
  assert.equal(isMonthRequiredForMember(11, 2026, newMember), true);
  assert.equal(isMonthRequiredForMember(12, 2026, newMember), true);
  assert.equal(isMonthRequiredForMember(1, 2027, newMember), true);

  assert.equal(isMonthRequiredForMember(7, 2026, {}), true);
});

test('formatMatrixData charges new members only from November and marks Jul-Oct as Belum Wajib', () => {
  const members = [
    { id: 'senior', name: 'Anggota Lama', status: 'Aktif', dues_start_month: null, dues_start_year: null },
    { id: 'new-unpaid', name: 'Mujiati', status: 'Aktif', dues_start_month: 11, dues_start_year: 2026 },
    { id: 'new-paid', name: 'Hesti Novisyah', status: 'Aktif', dues_start_month: 11, dues_start_year: 2026 },
  ];

  const dues = [
    { member_id: 'new-paid', month: 11, year: 2026, amount: 5000, status: 'Lunas', payment_date: '2026-11-10' },
    { member_id: 'new-paid', month: 12, year: 2026, amount: 5000, status: 'Lunas', payment_date: '2026-12-01' },
  ];

  const dec3 = new Date('2026-12-03T07:30:00+07:00');
  const matrix = formatMatrixData(dues, members, 2026, dec3);

  const senior = matrix.find((r) => r.member_id === 'senior');
  const newUnpaid = matrix.find((r) => r.member_id === 'new-unpaid');
  const newPaid = matrix.find((r) => r.member_id === 'new-paid');

  // Jul..Dec = 6 months elapsed for senior
  assert.equal(senior?.tunggakan, 6);
  assert.equal(senior?.period_2026_7.status, 'Belum Lunas');

  // New unpaid starting Nov 2026: Jul-Oct = Belum Wajib, only Nov & Dec = 2 months arrears
  assert.equal(newUnpaid?.tunggakan, 2);
  assert.equal(newUnpaid?.period_2026_7.status, 'Belum Wajib');
  assert.equal(newUnpaid?.period_2026_10.status, 'Belum Wajib');
  assert.equal(newUnpaid?.period_2026_11.status, 'Belum Lunas');
  assert.equal(newUnpaid?.duesStartLabel, 'Mulai Nov 2026');

  // New member who paid Nov & Dec has 0 arrears
  assert.equal(newPaid?.tunggakan, 0);
  assert.equal(newPaid?.totalTerkumpul, 10000);

  // Total unpaid members excludes Hesti Novisyah
  assert.equal(calculateUnpaidMembersCount(members, dues, 2026, dec3), 2);
});

test('matchMemberNamesForDuesStart matches pasted name lists accurately and flags unregistered names', () => {
  const members = [
    { id: '1', name: 'Mujiati' },
    { id: '2', name: 'Intan Maulidiya Nafa Saputri' },
    { id: '3', name: 'Artalia Puspa Hidayani Salsabilla' },
  ];

  const result = matchMemberNamesForDuesStart(
    '1. mujiati\n2. Intan Maulidiya Nafa Saputri\n- Nama Tidak Terdaftar',
    members
  );

  assert.deepEqual(result.matchedIds, ['1', '2']);
  assert.deepEqual(result.unmatchedNames, ['Nama Tidak Terdaftar']);
});
