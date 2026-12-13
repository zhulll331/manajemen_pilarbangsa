import test from 'node:test';
import assert from 'node:assert/strict';

import {
  applyOptimisticInsert,
  applyOptimisticRemove,
  createOptimisticId,
  isOptimisticId,
  mergeServerWithOptimistic,
  reconcileOptimisticItem,
  restoreOptimisticItem,
} from '../src/lib/ui/optimistic.ts';
import { getContextualProgramCoverUrl } from '../src/lib/programs/contextualCover.ts';
import { getDashboardMenu } from '../src/components/dashboard-navigation.ts';

test('optimistic remove & restore preserves exact original index and avoids duplicates', () => {
  const initial = [
    { id: '1', name: 'Alpha' },
    { id: '2', name: 'Beta' },
    { id: '3', name: 'Gamma' },
  ];

  const { nextItems, removedItem, removedIndex } = applyOptimisticRemove(
    initial,
    (x) => x.id,
    '2'
  );
  assert.deepEqual(
    nextItems.map((x) => x.id),
    ['1', '3']
  );
  assert.equal(removedIndex, 1);
  assert.deepEqual(removedItem, { id: '2', name: 'Beta' });

  const restored = restoreOptimisticItem(nextItems, removedItem, removedIndex, (x) => x.id);
  assert.deepEqual(restored, initial);

  const duplicateSafe = restoreOptimisticItem(initial, removedItem, 1, (x) => x.id);
  assert.deepEqual(duplicateSafe, initial);
});

test('optimistic insert, reconcile, and mergeServerWithOptimistic work cleanly', () => {
  const tempId = createOptimisticId('doc');
  assert.equal(isOptimisticId(tempId), true);
  assert.equal(isOptimisticId('real-123'), false);

  const inserted = applyOptimisticInsert(
    [{ id: 'srv-1', title: 'Old' }],
    { id: tempId, title: 'New Draft' }
  );
  assert.equal(inserted[0].id, tempId);

  const reconciled = reconcileOptimisticItem(
    inserted,
    tempId,
    { id: 'srv-2', title: 'Saved Draft' },
    (x) => x.id
  );
  assert.deepEqual(
    reconciled.map((x) => x.id),
    ['srv-2', 'srv-1']
  );

  const merged = mergeServerWithOptimistic(
    [
      { id: 'srv-1', title: 'Keep' },
      { id: 'srv-2', title: 'Deleted Locally' },
    ],
    [
      { id: 'srv-1', title: 'Duplicate Optimistic' },
      { id: tempId, title: 'Pending Upload' },
    ],
    new Set(['srv-2']),
    (x) => x.id
  );

  assert.deepEqual(
    merged.map((x) => x.id),
    [tempId, 'srv-1']
  );
});

test('getContextualProgramCoverUrl selects topic-appropriate deterministic Unsplash URLs', () => {
  const risetUrl = getContextualProgramCoverUrl({
    id: 'p1',
    title: 'Kajian Sederhana Isu Permasalahan UMKM',
    division: 'Riset & Penelitian',
  });
  const pengabdianUrl = getContextualProgramCoverUrl({
    id: 'p2',
    title: 'Pengabdian Masyarakat Berbasis Desa Binaan',
    division: 'Pengabdian & Advokasi',
  });
  const diklatUrl = getContextualProgramCoverUrl({
    id: 'p3',
    title: 'Diklat UKM Pilar Bangsa 2026',
    division: 'Penalaran & Program Kompetisi',
  });
  const arsipUrl = getContextualProgramCoverUrl({
    id: 'p4',
    title: 'Digitalisasi dan Pengelolaan Arsip UKM',
    division: 'Humas & Kerjasama',
  });

  for (const url of [risetUrl, pengabdianUrl, diklatUrl, arsipUrl]) {
    assert.match(url, /^https:\/\/images\.unsplash\.com\/photo-/);
  }

  assert.notEqual(risetUrl, pengabdianUrl);
  assert.notEqual(arsipUrl, diklatUrl);
  assert.equal(
    getContextualProgramCoverUrl({
      id: 'p1',
      title: 'Kajian Sederhana Isu Permasalahan UMKM',
      division: 'Riset & Penelitian',
    }),
    risetUrl
  );
});

test('Humas menu excludes Kelola Proker while Ketua menu retains Program Kerja', () => {
  const humasMenu = getDashboardMenu('humas');
  const ketuaMenu = getDashboardMenu('ketua');

  assert.equal(
    humasMenu.some((item) => item.href === '/dashboard/humas/proker'),
    false
  );
  assert.equal(
    ketuaMenu.some((item) => item.href === '/dashboard/ketua/program'),
    true
  );
});
