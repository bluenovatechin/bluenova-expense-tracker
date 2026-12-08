import { NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/auth-guard';
import { checkRateLimit } from '@/lib/rate-limit';
import { addFileAttachment } from '@/lib/data/repository';
import {
  getActiveStorageProviderName,
  getStorageService,
} from '@/lib/storage/storage-factory';

export async function POST(request: Request) {
  try {
    const auth = await requireApiAuth();
    if (!auth.ok) return auth.response;

    const rl = checkRateLimit(`upload:${auth.snapshot.currentUser.id}`, 30, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Too many uploads. Please wait a minute.' },
        { status: 429 }
      );
    }

    const formData = await request.formData();
    const file = formData.get('file');
    const ledgerEntryId = formData.get('ledgerEntryId')?.toString() || null;
    const projectId = formData.get('projectId')?.toString() || null;
    const folderHint = formData.get('folderHint')?.toString() || 'receipts';

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'No file provided.' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const provider = getActiveStorageProviderName();
    const storage = getStorageService(provider);

    const saved = await storage.saveFile({
      buffer,
      originalName: file.name,
      mimeType: file.type || 'application/octet-stream',
      folderHint,
    });

    const attachment = await addFileAttachment({
      ledger_entry_id: ledgerEntryId,
      project_id: projectId,
      original_name: file.name,
      stored_name: saved.storedName,
      local_path: saved.relativePath,
      mime_type: saved.mimeType,
      size_bytes: saved.sizeBytes,
      storage_provider: provider,
      uploaded_by: auth.snapshot.currentUser.id,
    });

    return NextResponse.json(attachment, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to upload file';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
