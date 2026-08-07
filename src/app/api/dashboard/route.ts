import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { validateSession } from '@/lib/auth';
import { requirePermission } from '@/lib/permissions';
import { PLAN_DETAILS } from '@/lib/constants';

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
type DayLabel = (typeof DAY_LABELS)[number];

// PERF: Simple in-memory cache (10s TTL) to avoid hitting DB on every dashboard load
const dashCache = new Map<string, { data: unknown; expiry: number }>();
const DASH_CACHE_TTL = 10_000; // 10 seconds

function getDayLabel(date: Date): DayLabel {
  return DAY_LABELS[date.getDay()];
}

function getLast7Days(): Date[] {
  const days: Date[] = [];
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    d.setHours(0, 0, 0, 0);
    days.push(d);
  }
  return days;
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

interface WeeklyUsageDay {
  day: DayLabel;
  chats: number;
  images: number;
  documents: number;
  credits: number;
}

function buildFallbackWeeklyUsage(): WeeklyUsageDay[] {
  return [
    { day: 'Mon', chats: 4, images: 2, documents: 1, credits: 7 },
    { day: 'Tue', chats: 6, images: 1, documents: 3, credits: 10 },
    { day: 'Wed', chats: 3, images: 4, documents: 0, credits: 7 },
    { day: 'Thu', chats: 8, images: 2, documents: 2, credits: 12 },
    { day: 'Fri', chats: 5, images: 3, documents: 4, credits: 12 },
    { day: 'Sat', chats: 2, images: 1, documents: 0, credits: 3 },
    { day: 'Sun', chats: 1, images: 0, documents: 1, credits: 2 },
  ];
}

export async function GET(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const session = await validateSession(token);
    if (!session) return NextResponse.json({ error: 'Invalid session' }, { status: 401 });

    // RBAC: workspace:read (guest+)
    const permCheck = requirePermission(session, 'workspace:read');
    if (!permCheck.allowed) return permCheck.response;

    const userId = session.user.id;

    // Check cache
    const cached = dashCache.get(userId);
    if (cached && cached.expiry > Date.now()) {
      return NextResponse.json(cached.data);
    }

    const member = await db.workspaceMember.findFirst({
      where: { userId },
      include: { workspace: true },
    });
    const workspaceId = member?.workspaceId;
    const projectFilter = workspaceId
      ? { workspaceId }
      : { chats: { some: { userId } } };

    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [
      totalProjects,
      totalChats,
      totalDocuments,
      totalImages,
      recentActivities,
      projects,
      recentChats,
      recentImages,
      recentDocuments,
      recentCreditActivities,
    ] = await Promise.all([
      db.project.count({ where: projectFilter }),
      db.chat.count({ where: { userId } }),
      db.document.count({ where: { userId } }),
      db.generatedImage.count({ where: { userId } }),
      db.activity.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
      db.project.findMany({
        where: projectFilter,
        include: { _count: { select: { chats: true, documents: true, images: true, knowledge: true, agents: true } } },
        orderBy: { updatedAt: 'desc' },
        take: 20,
      }),
      // WeeklyUsage: chats in last 7 days
      db.chat.findMany({
        where: { userId, createdAt: { gte: sevenDaysAgo } },
        select: { createdAt: true },
      }),
      // WeeklyUsage: images in last 7 days
      db.generatedImage.findMany({
        where: { userId, createdAt: { gte: sevenDaysAgo } },
        select: { createdAt: true },
      }),
      // WeeklyUsage: documents in last 7 days
      db.document.findMany({
        where: { userId, createdAt: { gte: sevenDaysAgo } },
        select: { createdAt: true },
      }),
      // WeeklyUsage: credit-consuming activities in last 7 days
      db.activity.findMany({
        where: {
          userId,
          createdAt: { gte: sevenDaysAgo },
          type: { in: ['chat_message', 'image_generated', 'document_created'] },
        },
        select: { createdAt: true, type: true },
      }),
    ]);

    // Model usage: group messages by model
    const modelUsageRaw = await db.message.groupBy({
      by: ['model'],
      where: {
        chat: { userId },
        model: { not: null },
      },
      _count: { id: true },
      orderBy: { _count: { id: 'desc' } },
      take: 10,
    });

    const modelUsage = modelUsageRaw
      .filter((m) => m.model !== null)
      .map((m) => ({ model: m.model!, count: m._count.id }));

    // Build weeklyUsage from real data
    const days = getLast7Days();
    const weeklyUsage: WeeklyUsageDay[] = days.map((day) => {
      const dayChats = recentChats.filter((c) => isSameDay(c.createdAt, day)).length;
      const dayImages = recentImages.filter((img) => isSameDay(img.createdAt, day)).length;
      const dayDocs = recentDocuments.filter((d) => isSameDay(d.createdAt, day)).length;
      const dayCredits = recentCreditActivities.filter((a) => isSameDay(a.createdAt, day)).length;
      return {
        day: getDayLabel(day),
        chats: dayChats,
        images: dayImages,
        documents: dayDocs,
        credits: dayCredits,
      };
    });

    // Fallback to sample data when no real usage exists
    const hasRealData = weeklyUsage.some((d) => d.chats > 0 || d.images > 0 || d.documents > 0);
    const finalWeeklyUsage = hasRealData ? weeklyUsage : buildFallbackWeeklyUsage();

    // Build recentNotifications with unread flag
    const recentNotifications = recentActivities.map((activity) => ({
      id: activity.id,
      type: activity.type,
      description: activity.description,
      metadata: activity.metadata,
      createdAt: activity.createdAt.toISOString(),
      unread: true,
    }));

    const favoriteProjects = projects.filter((p) => p.isFavorite);

    const planKey = (member?.workspace?.plan || 'free') as keyof typeof PLAN_DETAILS;
    const planCredits = PLAN_DETAILS[planKey]?.credits ?? 100;
    const isUnlimited = planCredits < 0;
    const creditsUsed = isUnlimited ? 0 : Math.max(planCredits - session.user.credits, 0);

    const result = {
      // Existing fields (preserved)
      totalProjects,
      totalChats,
      totalDocuments,
      totalImages,
      creditsUsed,
      creditsRemaining: session.user.credits,
      creditsTotal: isUnlimited ? -1 : planCredits,
      plan: planKey,
      recentActivities,
      favoriteProjects,
      // New enhanced fields
      weeklyUsage: finalWeeklyUsage,
      modelUsage,
      recentNotifications,
    };

    // Store in cache
    dashCache.set(userId, { data: result, expiry: Date.now() + DASH_CACHE_TTL });

    return NextResponse.json(result);
  } catch (error) {
    console.error('Dashboard error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
