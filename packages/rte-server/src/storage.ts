// Where uploads are kept. The server names every file itself (a random key and an extension from the bytes), so a name a client
// sends never becomes a path. A storage still checks every key it is given, in case a host calls it with one of its own.
import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { RASTER_TYPES } from "./sniff.ts";

/** A stored file. */
export interface StoredFile {
  readonly bytes: Uint8Array;
  /** The media type it was stored as. */
  readonly type: string;
}

/** Where uploads go. Keys are always in the form `isUploadKey` accepts; a storage refuses any other. */
export interface UploadStorage {
  /** Stores the bytes under the key. Must not replace a file that is already there. */
  put(key: string, file: StoredFile): Promise<void>;
  /** The file under the key, or undefined when there is none. */
  get(key: string): Promise<StoredFile | undefined>;
}

// The two tables are made on first use, so importing this file runs nothing and a bundler can drop it when nothing is stored.
let tables: { readonly extensions: Readonly<Record<string, string>>; readonly types: Readonly<Record<string, string>> } | undefined;
function tablesOf(): NonNullable<typeof tables> {
  if (tables) return tables;
  const extensions: Readonly<Record<string, string>> = { ...RASTER_TYPES, "image/svg+xml": "svg" };
  return (tables = { extensions, types: Object.fromEntries(Object.entries(extensions).map(([type, ext]) => [ext, type])) });
}
const KEY = /^[0-9a-f]{32}\.(png|jpg|gif|webp|bmp|svg)$/;

/** True for a key the server could have made: 32 lowercase hex digits, a dot and a known extension. Nothing else names a file. */
export function isUploadKey(key: string): boolean {
  return KEY.test(key);
}

/** A new random key (128 bits) for a file of the media type, or undefined for a type that is not stored. */
export function newUploadKey(type: string): string | undefined {
  const ext = tablesOf().extensions[type];
  return ext ? `${randomBytes(16).toString("hex")}.${ext}` : undefined;
}

/** The media type a key stands for, from its extension. */
export function uploadKeyType(key: string): string | undefined {
  return isUploadKey(key) ? tablesOf().types[key.slice(key.lastIndexOf(".") + 1)] : undefined;
}

const checkKey = (key: string): void => {
  if (!isUploadKey(key)) throw new Error(`Not an upload key: ${JSON.stringify(key.slice(0, 80))}`);
};

/**
 * Keeps uploads as files in one folder, made when the first file is stored. Files are written once (an existing file is never
 * replaced) and the media type is read back from the extension.
 */
export function fileStorage(folder: string): UploadStorage {
  const root = resolve(folder);
  const pathOf = (key: string): string => {
    checkKey(key);
    const path = resolve(root, key);
    if (!path.startsWith(root + sep)) throw new Error("The key points outside the upload folder.");
    return path;
  };
  return {
    async put(key, file) {
      const path = pathOf(key);
      if (uploadKeyType(key) !== file.type) throw new Error(`The key ${key} does not match the type ${file.type}.`);
      await mkdir(root, { recursive: true });
      await writeFile(path, file.bytes, { flag: "wx", mode: 0o644 });
    },
    async get(key) {
      if (!isUploadKey(key)) return undefined;
      try {
        const bytes = await readFile(pathOf(key));
        return { bytes, type: uploadKeyType(key) as string };
      } catch (error) {
        if ((error as { code?: string }).code === "ENOENT") return undefined;
        throw error;
      }
    },
  };
}

/** Keeps uploads in memory, for tests and trials. Everything is lost when the process ends. */
export function memoryStorage(): UploadStorage {
  const files = new Map<string, StoredFile>();
  return {
    async put(key, file) {
      checkKey(key);
      if (files.has(key)) throw new Error(`${key} is already stored.`);
      files.set(key, { bytes: new Uint8Array(file.bytes), type: file.type });
    },
    async get(key) {
      return isUploadKey(key) ? files.get(key) : undefined;
    },
  };
}

/** The text without the slashes at its end. A loop, so that many slashes cost no more than their number. */
export function withoutEndSlashes(text: string): string {
  let end = text.length;
  while (end > 0 && text.charCodeAt(end - 1) === 47) end--;
  return text.slice(0, end);
}

/** Joins a base address and a key: `/uploads` and `ab.png` give `/uploads/ab.png`. */
export const joinUrl = (base: string, key: string): string => `${withoutEndSlashes(base)}/${key}`;
