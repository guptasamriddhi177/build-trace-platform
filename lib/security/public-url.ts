import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'
import http from 'node:http'
import https from 'node:https'
import type { TLSSocket } from 'node:tls'

const MAX_BYTES = 900_000
const MAX_REDIRECTS = 4
const REQUEST_TIMEOUT_MS = 8_000

function isPublicAddress(address: string): boolean {
  const version = isIP(address)
  if (version === 4) {
    const octets = address.split('.').map(Number)
    const [a, b, c] = octets
    return !(
      a === 0 ||
      a === 10 ||
      a === 127 ||
      a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 0 && c === 0) ||
      (a === 192 && b === 0 && c === 2) ||
      (a === 192 && b === 168) ||
      (a === 198 && (b === 18 || b === 19)) ||
      (a === 198 && b === 51 && c === 100) ||
      (a === 203 && b === 0 && c === 113)
    )
  }

  if (version === 6) {
    const normalized = address.toLowerCase()
    if (normalized.startsWith('::ffff:')) {
      const mapped = normalized.slice('::ffff:'.length)
      return isIP(mapped) === 4 && isPublicAddress(mapped)
    }
    return !(
      normalized === '::' ||
      normalized === '::1' ||
      normalized.startsWith('fc') ||
      normalized.startsWith('fd') ||
      /^fe[89ab]/.test(normalized) ||
      normalized.startsWith('ff') ||
      normalized.startsWith('2001:db8:')
    )
  }

  return false
}

function cleanHostname(hostname: string) {
  return hostname.replace(/^\[|\]$/g, '').toLowerCase()
}

async function resolvePublicAddress(hostname: string) {
  const host = cleanHostname(hostname)
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('Local and private network addresses are not supported.')
  }

  if (isIP(host)) {
    if (!isPublicAddress(host)) throw new Error('Private network addresses are not supported.')
    return [host]
  }

  const records = await lookup(host, { all: true, verbatim: true })
  if (!records.length || records.some((record) => !isPublicAddress(record.address))) {
    throw new Error('This hostname does not resolve exclusively to public addresses.')
  }
  return records.map((record) => record.address)
}

function requestPinned(url: URL, address: string) {
  return new Promise<{
    status: number
    headers: http.IncomingHttpHeaders
    body: string
    certificate?: { validTo?: string; issuer?: { O?: string } }
  }>((resolve, reject) => {
    const secure = url.protocol === 'https:'
    const transport = secure ? https : http
    const hostname = cleanHostname(url.hostname)
    const request = transport.request(
      {
        hostname: address,
        port: url.port ? Number(url.port) : secure ? 443 : 80,
        path: `${url.pathname}${url.search}`,
        method: 'GET',
        headers: {
          host: url.host,
          accept: 'text/html,application/xhtml+xml,text/plain;q=0.8,*/*;q=0.2',
          'user-agent': 'TRACE-Research/1.0 (+public-source metadata request)',
          'accept-encoding': 'identity',
        },
        ...(secure && !isIP(hostname) ? { servername: hostname } : {}),
        timeout: REQUEST_TIMEOUT_MS,
        maxHeaderSize: 16_384,
      },
      (response) => {
        const status = response.statusCode ?? 0
        if ([301, 302, 303, 307, 308].includes(status)) {
          response.resume()
          resolve({ status, headers: response.headers, body: '' })
          return
        }

        let size = 0
        const chunks: Buffer[] = []
        response.on('data', (chunk: Buffer | string) => {
          const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
          size += buffer.byteLength
          if (size > MAX_BYTES) {
            request.destroy(new Error('The public page is larger than the analysis limit.'))
            return
          }
          chunks.push(buffer)
        })
        response.on('end', () => {
          const certificate = secure
            ? (response.socket as TLSSocket | null)?.getPeerCertificate()
            : undefined
          resolve({
            status,
            headers: response.headers,
            body: Buffer.concat(chunks).toString('utf8'),
            certificate: certificate?.valid_to
              ? { validTo: certificate.valid_to, issuer: certificate.issuer }
              : undefined,
          })
        })
        response.on('error', reject)
      },
    )

    request.on('timeout', () => request.destroy(new Error('The public page timed out.')))
    request.on('error', reject)
    request.end()
  })
}

export async function fetchPublicPage(input: string) {
  let current: URL
  try {
    current = new URL(input)
  } catch {
    throw new Error('Enter a valid public URL.')
  }

  if (!['http:', 'https:'].includes(current.protocol)) {
    throw new Error('Only HTTP and HTTPS URLs are supported.')
  }
  if (current.username || current.password) {
    throw new Error('URLs containing credentials are not supported.')
  }
  if (current.port && current.port !== '80' && current.port !== '443') {
    throw new Error('Only standard web ports 80 and 443 are supported.')
  }

  let response: Awaited<ReturnType<typeof requestPinned>> | undefined
  const redirectChain: string[] = [current.href]

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const addresses = await resolvePublicAddress(current.hostname)
    response = await requestPinned(current, addresses[0])
    const location = response.headers.location
    if (![301, 302, 303, 307, 308].includes(response.status) || !location) break
    if (hop === MAX_REDIRECTS) throw new Error('The page redirected too many times.')

    const next = new URL(location, current)
    if (current.protocol === 'https:' && next.protocol !== 'https:') {
      throw new Error('Insecure HTTPS-to-HTTP redirects are not followed.')
    }
    if (!['http:', 'https:'].includes(next.protocol)) {
      throw new Error('The page redirected to an unsupported URL scheme.')
    }
    if (next.username || next.password) throw new Error('Redirects containing credentials are not followed.')
    if (next.port && next.port !== '80' && next.port !== '443') {
      throw new Error('Redirects to non-standard ports are not followed.')
    }
    current = next
    redirectChain.push(current.href)
  }

  if (!response) throw new Error('The public page could not be reached.')

  return {
    requestedUrl: redirectChain[0],
    finalUrl: current.href,
    redirectChain,
    status: response.status,
    contentType: response.headers['content-type'] ?? 'unknown',
    lastModified: response.headers['last-modified'] ?? null,
    serverHeader: response.headers.server ?? null,
    body: response.body,
    certificate: response.certificate ?? null,
    resolvedAddresses: await resolvePublicAddress(current.hostname),
  }
}

export function extractPageMetadata(html: string, pageUrl: string) {
  const decode = (value: string) =>
    value
      .replace(/&amp;/gi, '&')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
      .trim()

  const plain = (value: string) => decode(value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' '))
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]
  const description =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i)?.[1] ??
    html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i)?.[1]

  const base = new URL(pageUrl)
  const links = new Map<string, { url: string; host: string; label: string }>()
  for (const match of html.matchAll(/<a\b([^>]*?)href=["']([^"']+)["']([^>]*)>([\s\S]*?)<\/a>/gi)) {
    try {
      const url = new URL(decode(match[2]), base)
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) continue
      url.hash = ''
      const normalized = url.href.slice(0, 500)
      if (links.has(normalized)) continue
      links.set(normalized, {
        url: normalized,
        host: url.hostname,
        label: plain(match[4]).slice(0, 140),
      })
    } catch {
      continue
    }
    if (links.size >= 60) break
  }

  return {
    title: title ? plain(title).slice(0, 240) : null,
    description: description ? plain(description).slice(0, 500) : null,
    links: [...links.values()],
  }
}

export function getUrlSignals(input: string, finalUrl = input) {
  const original = new URL(input)
  const final = new URL(finalUrl)
  const host = cleanHostname(final.hostname)
  const labels = host.split('.')
  const shorteners = new Set(['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'is.gd', 'ow.ly', 'buff.ly', 'rebrand.ly'])
  const isShortener = shorteners.has(host)
  const punycode = host.startsWith('xn--') || host.includes('.xn--')
  const ipAddress = isIP(host) !== 0
  const manySubdomains = labels.length > 5
  const longHostname = host.length > 70
  const crossHostRedirect = original.hostname.toLowerCase() !== final.hostname.toLowerCase()
  const httpOnly = final.protocol !== 'https:'
  const signals = [
    {
      label: 'Transport security',
      value: httpOnly ? 'HTTP only' : 'HTTPS used',
      level: httpOnly ? 'caution' : 'neutral',
    },
    {
      label: 'Redirects',
      value: crossHostRedirect ? 'Hostname changed' : 'Same hostname',
      level: crossHostRedirect ? 'review' : 'neutral',
    },
    {
      label: 'Hostname format',
      value: punycode ? 'Internationalized hostname' : longHostname ? 'Long hostname' : 'Standard hostname',
      level: punycode || longHostname ? 'review' : 'neutral',
    },
    {
      label: 'Address type',
      value: ipAddress ? 'IP address, not a named domain' : 'Named domain',
      level: ipAddress ? 'review' : 'neutral',
    },
    {
      label: 'Domain structure',
      value: manySubdomains ? `${labels.length - 2} subdomain labels` : 'No unusual subdomain depth',
      level: manySubdomains ? 'review' : 'neutral',
    },
    {
      label: 'Shortener',
      value: isShortener ? 'Known URL-shortening domain' : 'No listed shortener detected',
      level: isShortener ? 'review' : 'neutral',
    },
  ]
  const reasons = signals.filter((signal) => signal.level !== 'neutral').map((signal) => `${signal.label}: ${signal.value}`)
  return {
    signals,
    assessment: {
      level: reasons.length ? 'MEDIUM RISK' : 'UNKNOWN',
      reasons,
      note: 'Heuristic checks only. No threat-intelligence feed is connected, so TRACE cannot confirm a link is safe or malicious.',
    },
  }
}
