import { and, desc, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { getAuthenticatedUser } from '@/lib/auth/user'
import { db } from '@/lib/db'
import { evidence, investigations } from '@/lib/db/schema'

export const runtime = 'nodejs'

export async function GET(request: Request) {
  const user = await getAuthenticatedUser()
  if (!user) return NextResponse.json({ error: 'Sign in to access your evidence.' }, { status: 401 })

  const params = new URL(request.url).searchParams
  const investigationId = params.get('investigationId')
  const conditions = [eq(evidence.userId, user.id)]
  if (investigationId) conditions.push(eq(evidence.investigationId, investigationId))

  const rows = await db.select().from(evidence)
    .where(and(...conditions))
    .orderBy(desc(evidence.createdAt))
    .limit(100)
  return NextResponse.json({ evidence: rows })
}

export async function POST(request: Request) {
  const user = await getAuthenticatedUser()
  if (!user) return NextResponse.json({ error: 'Sign in to save evidence.' }, { status: 401 })

  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Send a valid JSON request.' }, { status: 400 })
  }

  const title = typeof body.title === 'string' ? body.title.trim().slice(0, 240) : ''
  const sourceUrl = typeof body.sourceUrl === 'string' ? body.sourceUrl.trim().slice(0, 2_048) : ''
  const sourceType = typeof body.sourceType === 'string' ? body.sourceType.trim().slice(0, 60) : ''
  const excerpt = typeof body.excerpt === 'string' ? body.excerpt.trim().slice(0, 3_000) : null
  const investigationId = typeof body.investigationId === 'string' ? body.investigationId.slice(0, 80) : null
  let parsedUrl: URL
  try {
    parsedUrl = new URL(sourceUrl)
  } catch {
    return NextResponse.json({ error: 'Enter a valid source URL.' }, { status: 400 })
  }
  if (!['http:', 'https:'].includes(parsedUrl.protocol) || !title || !sourceType) {
    return NextResponse.json({ error: 'A title, source type, and public HTTP(S) URL are required.' }, { status: 400 })
  }

  if (investigationId) {
    const [owned] = await db.select({ id: investigations.id }).from(investigations)
      .where(and(eq(investigations.id, investigationId), eq(investigations.userId, user.id)))
      .limit(1)
    if (!owned) return NextResponse.json({ error: 'Investigation not found.' }, { status: 404 })
  }

  const metadata = body.metadata && typeof body.metadata === 'object' && !Array.isArray(body.metadata)
    ? body.metadata as Record<string, unknown>
    : {}
  const [saved] = await db.insert(evidence).values({
    id: crypto.randomUUID(),
    userId: user.id,
    investigationId,
    title,
    sourceUrl: parsedUrl.href,
    sourceType,
    excerpt,
    metadata,
  }).returning()

  return NextResponse.json({ evidence: saved }, { status: 201 })
}
