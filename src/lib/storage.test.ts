import 'fake-indexeddb/auto';
import { afterEach, expect, it } from 'vitest';
import { set } from 'idb-keyval';
import { smallStore } from './db';
import { clearState, createSaver, lastSave, loadNewer, loadState, saveState } from './storage';
import { initialState } from '../state/store';

const state = (xp: number) => ({ ...initialState(), stats: { ...initialState().stats, totalXp: xp } });
const put = IDBObjectStore.prototype.put;
afterEach(() => {
  IDBObjectStore.prototype.put = put;
  return clearState();
});

it('a write that failed once never brings older records back', async () => {
  await saveState(state(100));
  IDBObjectStore.prototype.put = () => {
    throw new DOMException('gone', 'UnknownError');
  };
  expect(await saveState(state(200))).toBe(true); // kept in localStorage
  expect((await loadState())?.stats.totalXp).toBe(200);
  IDBObjectStore.prototype.put = put;
  await saveState(state(300)); // the database works again and wins
  expect((await loadState())?.stats.totalXp).toBe(300);
  expect(localStorage.length).toBe(0);
});

it('goes on after iOS closed the connection without telling', async () => {
  const open = new Set<IDBDatabase>();
  const { transaction } = IDBDatabase.prototype;
  IDBDatabase.prototype.transaction = function (...a: Parameters<typeof transaction>) {
    open.add(this);
    return transaction.apply(this, a);
  };
  await saveState(state(100));
  IDBDatabase.prototype.transaction = transaction;
  for (const db of open) db.close();
  await saveState(state(200));
  expect(localStorage.length).toBe(0); // in the database, not in the emergency copy
  for (const db of open) db.close();
  expect((await loadState())?.stats.totalXp).toBe(200);
});

it('says where a save went, tries a failed one again, and sees what another window saved', async () => {
  const heard: boolean[] = [];
  const saver = createSaver(400, (ok) => heard.push(ok));
  const { setItem } = Storage.prototype;
  IDBObjectStore.prototype.put = () => {
    throw new DOMException('full', 'QuotaExceededError');
  };
  Storage.prototype.setItem = () => {
    throw new DOMException('full', 'QuotaExceededError');
  };
  saver.schedule(state(100));
  expect(await saver.flush()).toBe(false);
  expect(lastSave()).toBe('none');
  Storage.prototype.setItem = setItem;
  IDBObjectStore.prototype.put = put;
  expect(await saver.flush()).toBe(true); // nothing new was scheduled
  expect(heard).toEqual([false, true]);
  expect(lastSave()).toBe('db');
  expect((await loadState())?.stats.totalXp).toBe(100);

  expect(await loadNewer()).toBeNull();
  await set('job-hunter:state:v1', { ...state(500), savedAt: Date.now() + 5000 }, smallStore);
  expect((await loadNewer())?.stats.totalXp).toBe(500);
  expect(await loadNewer()).toBeNull();
});
