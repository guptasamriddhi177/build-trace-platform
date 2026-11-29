import { and, desc, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { getAuthenticatedUser } from '@/lib/auth/user'
import { db } from '@/lib/db'
import { evidence, investigations } from '@/lib/db/schema'

type Context = { params: Promise<{ id: string }> }

export async function GET(_request: Request, { params }: Context) {
  const user = await getAuthenticatedUser()
  if (!user) return NextResponse.json({ error: 'Sign in to access this investigation.' }, { status: 401 })
  const { id } = await params

  const [investigation] = await db
    .select()
    .from(investigations)
    .where(and(eq(investigations.id, id), eq(investigations.userId, user.id)))
    .limit(1)
  if (!investigation) return NextResponse.json({ error: 'Investigation not found.' }, { status: 404 })

  const sources = await db
    .select()
    .from(evidence)
    .where(and(eq(evidence.investigationId, id), eq(evidence.userId, user.id)))
    .orderBy(desc(evidence.createdAt))
    .limit(100)

  return NextResponse.json({ investigation, evidence: sources })
}

export async function PATCH(request: Request, { params }: Context) {
  const user = await getAuthenticatedUser()
  if (!user) return NextResponse.json({ error: 'Sign in to update this investigation.' }, { status: 401 })
  const { id } = await params

  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Send a valid JSON request.' }, { status: 400 })
  }

  const updates: Partial<typeof investigations.$inferInsert> = { updatedAt: new Date() }
  if (typeof body.name === 'string') {
    const name = body.name.trim().slice(0, 120)
    if (!name) return NextResponse.json({ error: 'The name cannot be empty.' }, { status: 400 })
    updates.name = name
  }
  if (typeof body.status === 'string' && ['active', 'review', 'archived'].includes(body.status)) {
    updates.status = body.status
  }
  if (body.payload && typeof body.payload === 'object' && !Array.isArray(body.payload)) {
    updates.payload = body.payload as typeof updates.payload
  }

  const [saved] = await db
    .update(investigations)
    .set(updates)
    .where(and(eq(investigations.id, id), eq(investigations.userId, user.id)))
    .returning()
  if (!saved) return NextResponse.json({ error: 'Investigation not found.' }, { status: 404 })

  return NextResponse.json({ investigation: saved })
}

export async function DELETE(_request: Request, { params }: Context) {
  const user = await getAuthenticatedUser()
  if (!user) return NextResponse.json({ error: 'Sign in to delete this investigation.' }, { status: 401 })
  const { id } = await params

  await db.delete(evidence)
    .where(and(eq(evidence.investigationId, id), eq(evidence.userId, user.id)))
  const deleted = await db.delete(investigations)
    .where(and(eq(investigations.id, id), eq(investigations.userId, user.id)))
    .returning({ id: investigations.id })
  if (!deleted.length) return NextResponse.json({ error: 'Investigation not found.' }, { status: 404 })

  return NextResponse.json({ deleted: true })
}
