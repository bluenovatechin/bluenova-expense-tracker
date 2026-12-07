import { NextResponse } from 'next/server';
import { getFileAttachmentById } from '@/lib/data/repository';
import { localStorageService } from '@/lib/storage/local-storage';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const attachment = await getFileAttachmentById(id);
    if (!attachment) {
      return NextResponse.json({ error: 'File not found.' }, { status: 404 });
    }

    const buffer = await localStorageService.readFile(attachment.local_path);
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        'Content-Type': attachment.mime_type || 'application/octet-stream',
        'Content-Disposition': `inline; filename="${attachment.original_name}"`,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to read file';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
