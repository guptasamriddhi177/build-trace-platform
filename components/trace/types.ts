export type Investigation = {
  id: string
  name: string
  category: string
  target: string
  status: string
  payload: Record<string, unknown>
  createdAt: string
  updatedAt: string
}

export type EvidenceRecord = {
  id: string
  investigationId: string | null
  title: string
  sourceUrl: string
  sourceType: string
  excerpt: string | null
  metadata: Record<string, unknown>
  createdAt: string
}

export type UrlReport = {
  requestedUrl: string
  finalUrl: string
  redirectChain: string[]
  status: number
  contentType: string
  lastModified: string | null
  title: string | null
  description: string | null
  links: Array<{ url: string; host: string; label: string; external: boolean }>
  externalDomains: string[]
  resolvedAddresses: string[]
  tls: { secure: boolean; validUntil: string | null; issuer: string | null } | null
  signals: Array<{ label: string; value: string; level: string }>
  riskAssessment: { level: 'MEDIUM RISK' | 'UNKNOWN'; reasons: string[]; note: string }
  collectedAt: string
  scopeNote: string
}

export type DocumentWork = {
  doi: string
  title: string
  authors: string[]
  year: number | null
  journal: string | null
  publisher: string | null
  citations: number | null
  type: string
  subjects: string[]
  sourceUrl: string
  sourceType: string
}
