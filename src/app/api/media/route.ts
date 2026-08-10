import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requirePermission } from '@/lib/permissions';
import { validateRequest, validateProjectOwnership } from '@/lib/validate-request';

export async function GET(request: NextRequest) {
  try {
    const v = await validateRequest(request);
    if (!v.session) return v.response;

    const permCheck = requirePermission(v.session, 'image:read');
    if (!permCheck.allowed) return permCheck.response;

    const images = await db.generatedImage.findMany({
      where: {
        userId: v.session.user.id,
        project: { workspaceId: v.session.workspaceId },
      },
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json(images);
  } catch (error) {
    console.error('Images GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const v = await validateRequest(request);
    if (!v.session) return v.response;

    const permCheck = requirePermission(v.session, 'image:create');
    if (!permCheck.allowed) return permCheck.response;

    const { prompt, style, width, height, projectId } = await request.json();
    if (!prompt) return NextResponse.json({ error: 'Prompt required' }, { status: 400 });

    // IDOR fix: validate projectId belongs to this workspace
    const err = await validateProjectOwnership(projectId || null, v.session.workspaceId);
    if (err) return err;

    // Atomic credit check + deduct (prevent race condition)
    const updatedUser = await db.user.updateMany({
      where: { id: v.session.user.id, credits: { gte: 5 } },
      data: { credits: { decrement: 5 } },
    });
    if (updatedUser.count === 0) {
      return NextResponse.json({ error: 'Insufficient credits (5 required)' }, { status: 402 });
    }

    const ZAI = (await import('z-ai-web-dev-sdk')).default;
    const zai = await ZAI.create();
    const response = await zai.images.generations.create({
      prompt: `${prompt}, ${style || 'realistic'} style, high quality`,
      size: '1024x1024',
    });

    const base64 = response?.data?.[0]?.base64;
    if (!base64) return NextResponse.json({ error: 'No image data returned' }, { status: 502 });

    const imageUrl = `data:image/png;base64,${base64}`;

    const image = await db.generatedImage.create({
      data: { userId: v.session.user.id, prompt, url: imageUrl, style: style || 'realistic', width: width || 1024, height: height || 1024, projectId: projectId || null },
    });

    await db.activity.create({ data: { userId: v.session.user.id, type: 'image_generated', description: `Generated image: "${prompt.slice(0, 50)}"` } });

    return NextResponse.json(image, { status: 201 });
  } catch (error) {
    console.error('Images POST error:', error);
    return NextResponse.json({ error: 'Failed to generate image' }, { status: 500 });
  }
}
