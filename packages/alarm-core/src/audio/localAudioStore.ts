import type { LocalAudioTrackMeta } from '../types/alarm.types';
import { createUid, sanitizeText } from '../utils/sanitize';

const DB_NAME = 'vera_alarm_audio_db';
const DB_VERSION = 1;
const STORE_NAME = 'tracks';
const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10MB

const ALLOWED_MIME_TYPES = new Set<string>([
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/ogg',
  'audio/mp4',
  'audio/aac',
  'audio/webm',
  'audio/flac',
]);

interface StoredAudioRecord {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  createdAtMs: number;
  data: ArrayBuffer;
}

function openAudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('브라우저가 로컬 음원 저장소(IndexedDB)를 지원하지 않습니다.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('로컬 음원 저장소를 열지 못했습니다.'));
  });
}

export async function saveLocalAudioTrack(file: File): Promise<LocalAudioTrackMeta> {
  const mimeLower = (file.type || '').toLowerCase();
  const extMatch = /\.(mp3|wav|ogg|m4a|aac|webm|flac)$/i.test(file.name || '');
  if (!ALLOWED_MIME_TYPES.has(mimeLower) && !extMatch) {
    throw new Error('MP3, WAV, OGG, M4A, AAC 오디오 파일만 업로드할 수 있습니다.');
  }
  if (file.size <= 0 || file.size > MAX_FILE_BYTES) {
    throw new Error('음원 파일 크기는 10MB 이하만 허용됩니다.');
  }

  const buffer = await file.arrayBuffer();
  const db = await openAudioDb();

  const record: StoredAudioRecord = {
    id: createUid(),
    name: sanitizeText(file.name || '내 알람음', 80) || '내 알람음',
    mimeType: mimeLower || 'audio/mpeg',
    sizeBytes: file.size,
    createdAtMs: Date.now(),
    data: buffer,
  };

  return new Promise<LocalAudioTrackMeta>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(record);
    req.onsuccess = () => {
      resolve({
        id: record.id,
        name: record.name,
        mimeType: record.mimeType,
        sizeBytes: record.sizeBytes,
        createdAtMs: record.createdAtMs,
      });
    };
    req.onerror = () => reject(req.error || new Error('음원 저장에 실패했습니다.'));
    tx.oncomplete = () => db.close();
  });
}

export async function listLocalAudioTracks(): Promise<LocalAudioTrackMeta[]> {
  if (typeof indexedDB === 'undefined') return [];
  try {
    const db = await openAudioDb();
    return await new Promise<LocalAudioTrackMeta[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (Array.isArray(req.result) ? req.result : []) as StoredAudioRecord[];
        resolve(
          rows
            .map((r) => ({
              id: r.id,
              name: r.name,
              mimeType: r.mimeType,
              sizeBytes: r.sizeBytes,
              createdAtMs: r.createdAtMs,
            }))
            .sort((a, b) => b.createdAtMs - a.createdAtMs)
        );
      };
      req.onerror = () => reject(req.error || new Error('목록 조회 실패'));
      tx.oncomplete = () => db.close();
    });
  } catch {
    return [];
  }
}

export async function getLocalAudioArrayBuffer(id: string): Promise<ArrayBuffer | null> {
  if (!id || typeof indexedDB === 'undefined') return null;
  try {
    const db = await openAudioDb();
    return await new Promise<ArrayBuffer | null>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(id);
      req.onsuccess = () => {
        const row = req.result as StoredAudioRecord | undefined;
        resolve(row?.data ? row.data.slice(0) : null);
      };
      req.onerror = () => resolve(null);
      tx.oncomplete = () => db.close();
    });
  } catch {
    return null;
  }
}

export async function deleteLocalAudioTrack(id: string): Promise<void> {
  if (!id || typeof indexedDB === 'undefined') return;
  const db = await openAudioDb();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error || new Error('음원 삭제 실패'));
    tx.oncomplete = () => db.close();
  });
}
