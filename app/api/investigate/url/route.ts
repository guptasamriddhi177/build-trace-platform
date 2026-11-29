import { NextResponse } from 'next/server'
import { getAuthenticatedUser } from '@/lib/auth/user'
import { extractPageMetadata, fetchPublicPage, getUrlSignals } from '@/lib/security/public-url'

export const runtime = 'nodejs'

export async function POST(request: Request) {
  const user = await getAuthenticatedUser()
  if (!user) return NextResponse.json({ error: 'Sign in to run an investigation.' }, { status: 401 })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Send a valid JSON request.' }, { status: 400 })
  }

  const url = typeof body === 'object' && body !== null && 'url' in body
    ? String((body as { url: unknown }).url).trim()
    : ''
  if (!url || url.length > 2_048) {
    return NextResponse.json({ error: 'Enter a URL under 2,048 characters.' }, { status: 400 })
  }

  try {
    const page = await fetchPublicPage(url)
    const isHtml = String(page.contentType).toLowerCase().includes('html')
    const metadata = isHtml
      ? extractPageMetadata(page.body, page.finalUrl)
      : { title: null, description: null, links: [] }
    const origin = new URL(page.finalUrl).hostname
    const urlAnalysis = getUrlSignals(url, page.finalUrl)
    const links = metadata.links.map((link) => ({
      ...link,
      external: link.host.toLowerCase() !== origin.toLowerCase(),
    }))
    const tlsDate = page.certificate?.validTo ? new Date(page.certificate.validTo) : null

    return NextResponse.json({
      requestedUrl: page.requestedUrl,
      finalUrl: page.finalUrl,
      redirectChain: page.redirectChain,
      status: page.status,
      contentType: String(page.contentType).split(';')[0],
      lastModified: page.lastModified,
      title: metadata.title,
      description: metadata.description,
      links,
      externalDomains: [...new Set(links.filter((link) => link.external).map((link) => link.host))].slice(0, 30),
      resolvedAddresses: page.resolvedAddresses,
      tls: page.certificate
        ? {
            secure: page.finalUrl.startsWith('https:'),
            validUntil: tlsDate?.toISOString() ?? null,
            issuer: page.certificate.issuer?.O ?? null,
          }
        : null,
      signals: urlAnalysis.signals,
      riskAssessment: urlAnalysis.assessment,
      collectedAt: new Date().toISOString(),
      scopeNote: 'This is a technical snapshot of a public page, not a malware verdict or attribution. Signals are heuristic and require human review.',
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : ''
    const safeMessages = [
      'Enter a valid public URL.',
      'Only HTTP and HTTPS URLs are supported.',
      'URLs containing credentials are not supported.',
      'Local and private network addresses are not supported.',
      'Private network addresses are not supported.',
      'This hostname does not resolve exclusively to public addresses.',
      'Only standard web ports 80 and 443 are supported.',
      'The page redirected too many times.',
      'Insecure HTTPS-to-HTTP redirects are not followed.',
      'The page redirected to an unsupported URL scheme.',
      'Redirects containing credentials are not followed.',
      'Redirects to non-standard ports are not followed.',
      'The public page is larger than the analysis limit.',
      'The public page timed out.',
    ]
    const errorMessage = safeMessages.includes(message)
      ? message
      : 'The public page could not be safely retrieved. Check the URL and try again.'
    return NextResponse.json({ error: errorMessage }, { status: 422 })
  }
}
