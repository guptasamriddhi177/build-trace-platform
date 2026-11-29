import { desc, eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { getAuthenticatedUser } from '@/lib/auth/user'
import { db } from '@/lib/db'
import { investigations } from '@/lib/db/schema'

export const runtime = 'nodejs'

export async function GET() {
  const user = await getAuthenticatedUser()
  if (!user) return NextResponse.json({ error: 'Sign in to access your workspace.' }, { status: 401 })

  const rows = await db
    .select()
    .from(investigations)
    .where(eq(investigations.userId, user.id))
    .orderBy(desc(investigations.updatedAt))
    .limit(100)

  return NextResponse.json({ investigations: rows })
}

export async function POST(request: Request) {
  const user = await getAuthenticatedUser()
  if (!user) return NextResponse.json({ error: 'Sign in to save an investigation.' }, { status: 401 })

  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Send a valid JSON request.' }, { status: 400 })
  }

  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 120) : ''
  const category = typeof body.category === 'string' ? body.category.trim().slice(0, 40) : ''
  const target = typeof body.target === 'string' ? body.target.trim().slice(0, 2_048) : ''
  const payload = body.payload && typeof body.payload === 'object' && !Array.isArray(body.payload)
    ? body.payload as Record<string, unknown>
    : {}

  if (!name || !category || !target) {
    return NextResponse.json({ error: 'Name, category, and target are required.' }, { status: 400 })
  }

  const [saved] = await db.insert(investigations).values({
    id: crypto.randomUUID(),
    userId: user.id,
    name,
    category,
    target,
    payload,
  }).returning()

  return NextResponse.json({ investigation: saved }, { status: 201 })
}
