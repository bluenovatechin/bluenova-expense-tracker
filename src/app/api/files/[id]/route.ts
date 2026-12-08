import { NextResponse } from 'next/server';
import { requireApiAuth } from '@/lib/auth-guard';
import { getFileAttachmentById } from '@/lib/data/repository';
import { getStorageService } from '@/lib/storage/storage-factory';

function safeHeaderFilename(name: string): string {
  return name.replace(/["\r\n\\]/g, '_').slice(0, 180) || 'receipt';
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireApiAuth();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const attachment = await getFileAttachmentById(id);
    if (!attachment) {
      return NextResponse.json({ error: 'File not found.' }, { status: 404 });
    }

    const storage = getStorageService(attachment.storage_provider);
    const buffer = await storage.readFile(attachment.local_path);
    const safeName = safeHeaderFilename(attachment.original_name);

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        'Content-Type': attachment.mime_type || 'application/octet-stream',
        'Content-Disposition': `inline; filename="${safeName}"`,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, max-age=3600',
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to read file';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
