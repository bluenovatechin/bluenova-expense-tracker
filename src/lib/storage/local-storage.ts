import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

export interface StoredFileResult {
  storedName: string;
  relativePath: string;
  sizeBytes: number;
  mimeType: string;
}

export interface StorageService {
  saveFile(params: {
    buffer: Buffer;
    originalName: string;
    mimeType: string;
    folderHint?: string;
  }): Promise<StoredFileResult>;
  readFile(relativePath: string): Promise<Buffer>;
  deleteFile(relativePath: string): Promise<void>;
}

const MAX_FILE_BYTES = 15 * 1024 * 1024; // 15 MB
const BLOCKED_MIMES = new Set(['image/svg+xml', 'text/html', 'application/xhtml+xml']);
const ALLOWED_MIME_PREFIXES = ['image/', 'application/pdf', 'text/csv', 'application/vnd.'];

function sanitizeSegment(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || 'general';
}

function getUploadRoot(): string {
  const configured = process.env.LOCAL_UPLOAD_DIR || './uploads';
  return path.resolve(process.cwd(), configured);
}

/**
 * Stores uploaded receipts and documents on the local filesystem under ./uploads/YYYY-MM/<folderHint>/
 * with path-traversal protection and safe randomized prefixes.
 */
export class LocalDiskStorage implements StorageService {
  private readonly rootDir: string;

  constructor(rootDir = getUploadRoot()) {
    this.rootDir = rootDir;
  }

  async saveFile(params: {
    buffer: Buffer;
    originalName: string;
    mimeType: string;
    folderHint?: string;
  }): Promise<StoredFileResult> {
    if (params.buffer.byteLength > MAX_FILE_BYTES) {
      throw new Error('File exceeds maximum allowed size of 15 MB.');
    }

    if (BLOCKED_MIMES.has(params.mimeType.toLowerCase())) {
      throw new Error(`Blocked potentially unsafe file type: ${params.mimeType}`);
    }

    const mimeAllowed = ALLOWED_MIME_PREFIXES.some((prefix) =>
      params.mimeType.startsWith(prefix)
    );
    if (!mimeAllowed && params.mimeType !== 'application/octet-stream') {
      throw new Error(`Unsupported file type: ${params.mimeType}`);
    }

    const now = new Date();
    const yearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const folder = sanitizeSegment(params.folderHint || 'general');
    const safeName = sanitizeSegment(path.basename(params.originalName));
    const storedName = `${crypto.randomUUID().slice(0, 8)}_${safeName}`;

    const relativePath = path.join(yearMonth, folder, storedName);
    const fullPath = this.resolveSafePath(relativePath);

    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, params.buffer);

    return {
      storedName,
      relativePath: relativePath.replace(/\\/g, '/'),
      sizeBytes: params.buffer.byteLength,
      mimeType: params.mimeType,
    };
  }

  async readFile(relativePath: string): Promise<Buffer> {
    const fullPath = this.resolveSafePath(relativePath);
    return fs.readFile(fullPath);
  }

  async deleteFile(relativePath: string): Promise<void> {
    const fullPath = this.resolveSafePath(relativePath);
    await fs.rm(fullPath, { force: true });
  }

  private resolveSafePath(relativePath: string): string {
    const normalized = path.normalize(relativePath).replace(/^(\.\.(\/|\\|$))+/, '');
    const resolved = path.resolve(this.rootDir, normalized);
    if (!resolved.startsWith(this.rootDir + path.sep) && resolved !== this.rootDir) {
      throw new Error('Invalid storage path.');
    }
    return resolved;
  }
}

export const localStorageService = new LocalDiskStorage();
