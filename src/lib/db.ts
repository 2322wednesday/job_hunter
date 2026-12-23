// idb-keyval keeps one connection per store and waits for the "close" event to replace it. iOS now and then closes
// it without that event: from then on every read and write fails until the app is started again.
import { createStore, type UseStore } from 'idb-keyval';

/** Like createStore, but a dead connection is replaced and the request made once more (all of ours may run twice). */
export function openStore(dbName: string, storeName: string): UseStore {
  let use: UseStore | undefined;
  return async (mode, callback) => {
    const mine = (use ??= createStore(dbName, storeName));
    try {
      return await mine(mode, callback);
    } catch (e) {
      const name = (e as { name?: string } | null)?.name;
      if (name !== 'InvalidStateError' && name !== 'UnknownError') throw e;
      if (use === mine) use = createStore(dbName, storeName);
      return use(mode, callback);
    }
  };
}

/** The store idb-keyval uses by default: the app state, and small records that are not part of it. */
export const smallStore = openStore('keyval-store', 'keyval');
