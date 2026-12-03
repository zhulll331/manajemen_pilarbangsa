import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildPaginationItems,
  partitionColumnsForMobile,
} from '../src/lib/table/responsiveColumns.ts';

test('partitionColumnsForMobile places explicit title, subtitle, badge, actions, and remaining detail columns accurately', () => {
  const columns = [
    { key: 'transaction_date', label: 'Tanggal', mobileRole: 'subtitle' },
    { key: 'type', label: 'Tipe' },
    { key: 'category', label: 'Kategori', mobileRole: 'title' },
    { key: 'amount', label: 'Nominal', mobileRole: 'badge' },
    { key: 'responsible_person', label: 'PJ' },
    { key: 'actions', label: 'Aksi', mobileRole: 'actions' },
  ];

  const partitioned = partitionColumnsForMobile(columns);
  assert.equal(partitioned.titleColumn?.key, 'category');
  assert.deepEqual(
    partitioned.subtitleColumns.map((c) => c.key),
    ['transaction_date']
  );
  assert.equal(partitioned.badgeColumn?.key, 'amount');
  assert.deepEqual(
    partitioned.actionColumns.map((c) => c.key),
    ['actions']
  );
  assert.deepEqual(
    partitioned.detailColumns.map((c) => c.key),
    ['type', 'responsible_person']
  );
});

test('partitionColumnsForMobile provides sensible defaults when no mobileRole is set and keeps showInMobileDetail columns', () => {
  const columns = [
    { key: 'name', label: 'Nama' },
    { key: 'nim', label: 'NIM' },
    { key: 'division', label: 'Divisi' },
    { key: 'status', label: 'Status', showInMobileDetail: true },
  ];

  const partitioned = partitionColumnsForMobile(columns);
  assert.equal(partitioned.titleColumn?.key, 'name');
  assert.equal(partitioned.badgeColumn?.key, 'status');
  assert.deepEqual(
    partitioned.detailColumns.map((c) => c.key),
    ['nim', 'division', 'status']
  );
});

test('buildPaginationItems produces numbered ranges with ellipsis cleanly', () => {
  assert.deepEqual(buildPaginationItems(1, 5), [1, 2, 3, 4, 5]);
  assert.deepEqual(buildPaginationItems(1, 10), [1, 2, 3, 4, 'ellipsis', 10]);
  assert.deepEqual(buildPaginationItems(5, 10), [1, 'ellipsis', 4, 5, 6, 'ellipsis', 10]);
  assert.deepEqual(buildPaginationItems(10, 10), [1, 'ellipsis', 7, 8, 9, 10]);
});
