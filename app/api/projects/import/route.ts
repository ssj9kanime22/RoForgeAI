import { importProjectZip } from '@/lib/projects';
import { fail, handleError, ok } from '@/lib/http';
import { requireUser } from '@/lib/auth';

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File)) return fail('Attach a .roforge.zip file', 422);
    if (file.size > 64 * 1024 * 1024) return fail('Imports are limited to 64 MB', 413);
    const buffer = Buffer.from(await file.arrayBuffer());
    const project = await importProjectZip(user.id, buffer, file.name);
    return ok({ project }, 201);
  } catch (error) {
    return handleError(error);
  }
}
