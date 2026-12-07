import { NextResponse } from 'next/server';
import { localStorageService } from '@/lib/storage/local-storage';
import { addFileAttachment, getWorkspaceSnapshot } from '@/lib/data/repository';

export async function POST(request: Request) {
  try {
    const snapshot = await getWorkspaceSnapshot();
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

    const saved = await localStorageService.saveFile({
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
      storage_provider: 'local',
      uploaded_by: snapshot.currentUser.id,
    });

    return NextResponse.json(attachment, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to upload file';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
