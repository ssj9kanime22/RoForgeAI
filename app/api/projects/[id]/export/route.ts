import { assertProject, exportProjectZip } from '@/lib/projects';
import { handleError } from '@/lib/http';
import { requireUser } from '@/lib/auth';

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    const project = assertProject(user.id, id);
    const { fileName, data } = await exportProjectZip(project);
    return new Response(new Uint8Array(data), {
      headers: {
        'content-type': 'application/zip',
        'content-disposition': `attachment; filename="${fileName}"`,
        'content-length': String(data.length),
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
