import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { pushToast, markLeaving, removeToast, type ToastItem } from '../../src/lib/kinozal/toast.ts';

const item = (id: number): ToastItem => ({ id, message: `m${id}`, type: 'ok' });

describe('toast queue', () => {
  it('keeps only the last three toasts', () => {
    let list: ToastItem[] = [];
    for (const id of [1, 2, 3, 4]) list = pushToast(list, item(id), 3);
    assert.deepEqual(list.map((t) => t.id), [2, 3, 4]);
  });

  it('marks only the given toast as leaving without mutating the list', () => {
    const list = [item(2), item(3), item(4)];
    const next = markLeaving(list, 3);
    assert.deepEqual(next.map((t) => !!t.leaving), [false, true, false]);
    assert.equal(list[1].leaving, undefined);
    assert.notEqual(next, list);
  });

  it('removes only the given toast', () => {
    const list = [item(2), item(3), item(4)];
    assert.deepEqual(removeToast(list, 2).map((t) => t.id), [3, 4]);
  });
});
