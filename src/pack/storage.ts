// Question packs on the phone: JSON in one IndexedDB store, pictures in another (one record per picture,
// ArrayBuffers: iOS has lost Blobs stored in IndexedDB before), the file of number-changed questions in a third.
// Nothing here ever leaves the device.
// A new version is written next to the old one and switched on by the last write, so an import that is
// cut off (iOS kills the app, storage full) leaves the old pack as it was.
import { del, delMany, entries, get, keys, set, setMany } from 'idb-keyval';
import type { Pack } from '../types/question';
import { openStore } from '../lib/db';
import { decodePack, PackError } from './format';
import { decodeTwins, keepUsed, shelfOf, TWINS_ID, type TwinFile, type TwinForm } from './twins';

const meta = openStore('job-hunter-packs', 'packs');
const assets = openStore('job-hunter-assets', 'assets');
const twins = openStore('job-hunter-twins', 'twins');

export interface InstalledPack {
  pack: Pack;
  installedAt: number;
  bytes: number;
}

export interface InstalledTwins {
  file: TwinFile;
  /** versions of earlier files that answers and reports hang on */
  kept?: Record<string, TwinForm[]>;
  installedAt: number;
  bytes: number;
}

const prefix = (id: string, version: number) => `${id}@${version}/`;
const BATCH = 120;

export async function listPacks(): Promise<InstalledPack[]> {
  const rows = await entries<string, InstalledPack>(meta);
  return rows.map(([, v]) => v).sort((a, b) => a.pack.title.localeCompare(b.pack.title, 'ko'));
}

/** Installs a pack from the bytes of its file. Rejects with PackError (Korean message). `switched` runs while the
 *  pictures of the old version are still there: screens read them until they know the new one. */
export async function installPack(buf: ArrayBuffer, onProgress?: (done: number, total: number) => void, switched?: () => Promise<void>): Promise<InstalledPack> {
  const { pack, asset } = decodePack(buf);
  const ids = Object.keys(pack.assets);
  const pre = prefix(pack.id, pack.version);
  try {
    for (let i = 0; i < ids.length; i += BATCH) {
      const part = ids.slice(i, i + BATCH);
      await setMany(
        part.map((id) => [pre + id, asset(id)] as [string, ArrayBuffer | undefined]),
        assets,
      );
      onProgress?.(Math.min(i + BATCH, ids.length), ids.length);
    }
    const row: InstalledPack = { pack, installedAt: Date.now(), bytes: buf.byteLength };
    await set(pack.id, row, meta); // the switch
    await switched?.();
    await sweep(pack.id, pre);
    return row;
  } catch (e) {
    // give back the space of the unfinished version (a full phone would stay full otherwise)
    const used = await get<InstalledPack>(pack.id, meta).catch(() => undefined);
    await sweep(pack.id, used ? prefix(pack.id, used.pack.version) : null).catch(() => undefined);
    throw saveError(e);
  }
}

function saveError(e: unknown): PackError {
  if (e instanceof PackError) return e;
  const quota = (e as { name?: string })?.name === 'QuotaExceededError';
  return new PackError(quota ? '저장 공간이 부족해요. 휴대폰 공간을 비우고 다시 시도해 주세요.' : '문제팩을 저장하지 못했어요. 앱을 다시 열고 한 번 더 시도해 주세요.');
}

export const loadTwins = () => get<InstalledTwins>(TWINS_ID, twins);
export const removeTwins = () => del(TWINS_ID, twins);

/** Replaces the file of number-changed questions; the versions in `used` stay, whatever the new file has. Rejects with
 *  PackError (Korean message). */
export async function installTwins(buf: ArrayBuffer, used: Iterable<readonly [string, number]>): Promise<InstalledTwins> {
  const file = decodeTwins(buf);
  const kept = keepUsed(used, shelfOf(await loadTwins().catch(() => undefined)), file);
  const row: InstalledTwins = { file, ...(Object.keys(kept).length && { kept }), installedAt: Date.now(), bytes: buf.byteLength };
  await set(TWINS_ID, row, twins).catch((e) => {
    throw saveError(e);
  });
  return row;
}

/** Deletes pictures of a pack that do not belong to the version in use. */
async function sweep(packId: string, keep: string | null): Promise<void> {
  const all = await keys<string>(assets);
  const old = all.filter((k) => k.startsWith(`${packId}@`) && (!keep || !k.startsWith(keep)));
  for (let i = 0; i < old.length; i += 500) await delMany(old.slice(i, i + 500), assets);
}

export async function removePack(id: string): Promise<void> {
  await del(id, meta);
  await sweep(id, null);
}

export async function readAsset(pack: Pick<Pack, 'id' | 'version'>, assetId: string): Promise<ArrayBuffer | undefined> {
  return get<ArrayBuffer>(prefix(pack.id, pack.version) + assetId, assets);
}
