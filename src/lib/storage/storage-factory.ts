import crypto from 'node:crypto';
import path from 'node:path';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import {
  LocalDiskStorage,
  localStorageService,
  type StorageService,
  type StoredFileResult,
} from './local-storage';

const BUCKET_NAME = process.env.SUPABASE_STORAGE_BUCKET || 'receipts';

class SupabaseBucketStorage implements StorageService {
  async saveFile(params: {
    buffer: Buffer;
    originalName: string;
    mimeType: string;
    folderHint?: string;
  }): Promise<StoredFileResult> {
    if (params.buffer.byteLength > 15 * 1024 * 1024) {
      throw new Error('File exceeds maximum allowed size of 15 MB.');
    }
    const blocked = new Set(['image/svg+xml', 'text/html', 'application/xhtml+xml']);
    if (blocked.has(params.mimeType.toLowerCase())) {
      throw new Error(`Blocked potentially unsafe file type: ${params.mimeType}`);
    }

    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error('Supabase client unavailable');

    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const safeHint = (params.folderHint || 'general')
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .slice(0, 48);
    const safeName = path
      .basename(params.originalName)
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, '-')
      .slice(0, 64);
    const storedName = `${crypto.randomUUID().slice(0, 8)}_${safeName}`;
    const objectPath = `${ym}/${safeHint}/${storedName}`;

    const { error } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(objectPath, params.buffer, {
        contentType: params.mimeType,
        upsert: false,
      });

    if (error) {
      throw new Error(`Supabase Storage upload failed: ${error.message}`);
    }

    return {
      storedName,
      relativePath: objectPath,
      sizeBytes: params.buffer.byteLength,
      mimeType: params.mimeType,
    };
  }

  async readFile(relativePath: string): Promise<Buffer> {
    const supabase = await createSupabaseServerClient();
    if (!supabase) throw new Error('Supabase client unavailable');

    const { data, error } = await supabase.storage
      .from(BUCKET_NAME)
      .download(relativePath);

    if (error || !data) {
      throw new Error(error?.message || 'File not found in Supabase Storage.');
    }

    return Buffer.from(await data.arrayBuffer());
  }

  async deleteFile(relativePath: string): Promise<void> {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return;
    await supabase.storage.from(BUCKET_NAME).remove([relativePath]);
  }
}

const supabaseBucketStorage = new SupabaseBucketStorage();

export function getActiveStorageProviderName(): 'local' | 'supabase' {
  const explicit = process.env.STORAGE_PROVIDER?.toLowerCase();
  if (explicit === 'supabase') return 'supabase';
  if (explicit === 'local') return 'local';
  if (process.env.VERCEL === '1' && isSupabaseConfigured()) {
    return 'supabase';
  }
  return 'local';
}

export function getStorageService(
  provider?: 'local' | 'supabase'
): StorageService {
  const target = provider || getActiveStorageProviderName();
  if (target === 'supabase') return supabaseBucketStorage;
  return localStorageService || new LocalDiskStorage();
}
