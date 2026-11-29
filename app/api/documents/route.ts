import { NextResponse } from 'next/server'
import { getAuthenticatedUser } from '@/lib/auth/user'

export const runtime = 'nodejs'

export async function GET(request: Request) {
  const user = await getAuthenticatedUser()
  if (!user) return NextResponse.json({ error: 'Sign in to search sources.' }, { status: 401 })

  const query = new URL(request.url).searchParams.get('q')?.trim() ?? ''
  if (query.length < 3 || query.length > 180) {
    return NextResponse.json({ error: 'Search terms must be between 3 and 180 characters.' }, { status: 400 })
  }

  try {
    const endpoint = new URL('https://api.crossref.org/works')
    endpoint.searchParams.set('query.bibliographic', query)
    endpoint.searchParams.set('rows', '12')
    endpoint.searchParams.set('select', 'DOI,title,author,published,created,URL,publisher,container-title,is-referenced-by-count,type,subject')

    const response = await fetch(endpoint, {
      headers: { 'user-agent': 'TRACE-Research/1.0 (public metadata lookup)' },
      signal: AbortSignal.timeout(12_000),
      cache: 'no-store',
    })
    if (!response.ok) throw new Error('Crossref unavailable')

    const result = (await response.json()) as {
      message?: { items?: Array<Record<string, unknown>> }
    }
    const works = (result.message?.items ?? []).map((work) => {
      const authors = Array.isArray(work.author)
        ? work.author.slice(0, 4).map((author) => {
            const item = author as { given?: string; family?: string }
            return [item.given, item.family].filter(Boolean).join(' ')
          })
        : []
      const dateParts = (work.published as { 'date-parts'?: number[][] } | undefined)?.['date-parts']?.[0]
      const doi = typeof work.DOI === 'string' ? work.DOI : ''
      const title = Array.isArray(work.title) && typeof work.title[0] === 'string' ? work.title[0] : 'Untitled work'
      const journal = Array.isArray(work['container-title']) && typeof work['container-title'][0] === 'string'
        ? work['container-title'][0]
        : null

      return {
        doi,
        title,
        authors,
        year: dateParts?.[0] ?? null,
        journal,
        publisher: typeof work.publisher === 'string' ? work.publisher : null,
        citations: typeof work['is-referenced-by-count'] === 'number' ? work['is-referenced-by-count'] : null,
        type: typeof work.type === 'string' ? work.type : 'work',
        subjects: Array.isArray(work.subject) ? work.subject.slice(0, 4) : [],
        sourceUrl: doi ? `https://doi.org/${encodeURIComponent(doi)}` : typeof work.URL === 'string' ? work.URL : '',
        sourceType: 'Crossref registry record',
      }
    }).filter((work) => work.sourceUrl)

    return NextResponse.json({ works, provider: 'Crossref', query })
  } catch {
    return NextResponse.json({ error: 'The public research index is unavailable right now.' }, { status: 502 })
  }
}
