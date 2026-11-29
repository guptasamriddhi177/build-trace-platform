'use client'

import {
  Activity,
  AlertTriangle,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  CircleHelp,
  ExternalLink,
  FileCheck2,
  FileSearch,
  Fingerprint,
  Globe2,
  Link2,
  LoaderCircle,
  Network,
  Plus,
  Radio,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Timer,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import type { FormEvent, PointerEvent as ReactPointerEvent, ReactNode } from 'react'
import useSWR from 'swr'
import type { DocumentWork, EvidenceRecord, Investigation, UrlReport } from './types'

type ViewChange = (view: string) => void
type SaveInvestigation = (input: {
  name: string
  category: string
  target: string
  payload?: Record<string, unknown>
}) => Promise<Investigation | null>
type SaveEvidence = (input: {
  title: string
  sourceUrl: string
  sourceType: string
  excerpt?: string | null
  investigationId?: string | null
  metadata?: Record<string, unknown>
}) => Promise<boolean>

const fetchJson = async (url: string) => {
  const response = await fetch(url)
  const data = await response.json()
  if (!response.ok) throw new Error(data.error ?? 'Unable to load this information.')
  return data
}

export function OverviewScreen({
  investigations,
  evidence,
  onChangeView,
  onOpenInvestigation,
}: {
  investigations: Investigation[]
  evidence: EvidenceRecord[]
  onChangeView: ViewChange
  onOpenInvestigation: (id: string) => void
}) {
  const counts = [
    { label: 'Active investigations', value: investigations.filter((item) => item.status !== 'archived').length, icon: Fingerprint, note: 'Saved to your workspace' },
    { label: 'Evidence items', value: evidence.length, icon: FileCheck2, note: 'Source-linked records' },
    { label: 'Public records tracked', value: investigations.filter((item) => item.category === 'records').length, icon: Building2, note: 'Queries and agency leads' },
    { label: 'Research leads', value: investigations.filter((item) => item.status === 'review').length, icon: Activity, note: 'Awaiting analyst review' },
  ]

  return (
    <>
      <PageHeading
        eyebrow="YOUR RESEARCH DESK"
        title="Good morning. Let’s follow the signal."
        description="A private workspace for careful, source-first investigations. Start with a URL, a document, or a question."
        actions={<button className="button button-primary" onClick={() => onChangeView('url')}><Plus size={15} /> New investigation</button>}
      />
      <section className="workspace-hero">
        <div className="workspace-hero-copy">
          <p className="eyebrow"><span className="status-dot" /> A BETTER TRAIL STARTS HERE</p>
          <h2>Every lead gets a source.<br />Every conclusion gets a second look.</h2>
          <p>Build a defensible trail from public pages, publication records, and notes you can revisit. TRACE keeps observations separate from interpretation.</p>
        </div>
        <button className="button button-lime" onClick={() => onChangeView('url')}>Inspect a public URL <ArrowRight size={15} /></button>
      </section>

      <section aria-label="Workspace metrics" className="metrics-grid">
        {counts.map((item) => {
          const Icon = item.icon
          return <article className="metric-card" key={item.label}>
            <div className="metric-card-top"><span>{item.label}</span><span className="metric-icon"><Icon size={14} /></span></div>
            <div className="metric-value">{item.value.toLocaleString()}</div>
            <div className="metric-note">{item.note}</div>
          </article>
        })}
      </section>

      <div className="content-grid">
        <section className="panel" aria-labelledby="recent-title">
          <div className="panel-header"><div><h2 id="recent-title">Recent investigations</h2><p>Your latest saved work, in one place.</p></div><button className="text-button" onClick={() => onChangeView('history')}>View history <ArrowRight size={13} /></button></div>
          {investigations.length ? <div className="activity-list">
            {investigations.slice(0, 5).map((item) => <button className="activity-row activity-row-button" key={item.id} onClick={() => onOpenInvestigation(item.id)}>
              <span className="activity-icon"><FileSearch size={14} /></span>
              <span className="activity-copy"><strong>{item.name}</strong><span>{item.category} · {item.target}</span></span>
              <span className="activity-date">{formatDate(item.updatedAt)}</span>
            </button>)}
          </div> : <EmptyState icon={<Fingerprint size={16} />} title="Your first investigation starts here" copy="Inspect a public URL or search a research index. Saved work will appear in this activity trail." />}
        </section>
        <section className="panel" aria-labelledby="tools-title">
          <div className="panel-header"><div><h2 id="tools-title">Research tools</h2><p>Choose a first step.</p></div></div>
          <div className="quick-tools">
            <QuickTool icon={<Globe2 size={15} />} title="URL investigator" copy="Inspect a public page and redirects" onClick={() => onChangeView('url')} />
            <QuickTool icon={<Link2 size={15} />} title="Link analysis" copy="Review outbound domains and signals" onClick={() => onChangeView('link-analysis')} />
            <QuickTool icon={<BookOpen size={15} />} title="Document vault" copy="Search publication metadata" onClick={() => onChangeView('documents')} />
            <QuickTool icon={<Sparkles size={15} />} title="Claim review" copy="Find leads, then assess evidence" onClick={() => onChangeView('claims')} />
          </div>
        </section>
      </div>
    </>
  )
}

export function UrlInvestigationScreen({
  mode,
  onSave,
  onSaveEvidence,
}: {
  mode: 'url' | 'links'
  onSave: SaveInvestigation
  onSaveEvidence: SaveEvidence
}) {
  const [url, setUrl] = useState('')
  const [report, setReport] = useState<UrlReport | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const entered = url.trim()
    const normalized = entered.includes('://') ? entered : `https://${entered}`
    setLoading(true)
    setError('')
    setReport(null)
    setSaved(false)
    try {
      const response = await fetch('/api/investigate/url', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ url: normalized }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error ?? 'Unable to inspect this URL.')
      setReport(data as UrlReport)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to inspect this URL.')
    } finally {
      setLoading(false)
    }
  }

  async function saveReport() {
    if (!report || saved) return
    setSaving(true)
    const title = report.title || new URL(report.finalUrl).hostname
    const savedInvestigation = await onSave({
      name: title.slice(0, 120),
      category: mode === 'links' ? 'link-analysis' : 'url',
      target: report.requestedUrl,
      payload: { analysis: report, findings: [report.scopeNote] },
    })
    if (savedInvestigation) {
      await onSaveEvidence({
        title,
        sourceUrl: report.finalUrl,
        sourceType: 'Public page snapshot',
        excerpt: report.description,
        investigationId: savedInvestigation.id,
        metadata: { status: report.status, contentType: report.contentType },
      })
      setSaved(true)
    }
    setSaving(false)
  }

  const linkCount = report?.links.length ?? 0
  const externalLinks = report?.links.filter((item) => item.external) ?? []

  return <>
    <PageHeading
      eyebrow={mode === 'links' ? 'SOURCE RELATIONSHIPS' : 'WEB RESEARCH'}
      title={mode === 'links' ? 'Link analysis' : 'URL investigator'}
      description={mode === 'links'
        ? 'Map outbound domains and technical signals from a public page. Relationship patterns are leads, not attribution.'
        : 'Capture a bounded snapshot of a public page, its redirects, security details, and visible outbound links.'}
    />
    <section className="form-panel">
      <div className="form-panel-head"><span className="form-panel-icon">{mode === 'links' ? <Network size={17} /> : <Globe2 size={17} />}</span><div><h2>Inspect a public page</h2><p>Only standard public web ports are followed. Private and local network destinations are blocked.</p></div></div>
      <form onSubmit={submit}>
        <div className="form-row"><label className="field-label">Public URL<input autoComplete="url" className="input-control" inputMode="url" onChange={(event) => setUrl(event.target.value)} placeholder="https://example.org/page" required value={url} /></label><button className="button button-primary" disabled={loading || !url.trim()} type="submit">{loading ? <LoaderCircle className="spin" size={15} /> : <Search size={15} />}{loading ? 'Inspecting…' : 'Inspect source'}</button></div>
        <p className="form-help">TRACE sends a single, bounded GET request and follows at most four public redirects. It does not crawl, submit forms, or execute page scripts.</p>
      </form>
      {loading && <div className="form-status"><LoaderCircle className="spin" size={14} /> Retrieving public page details…</div>}
      {error && <p className="inline-error" role="alert">{error}</p>}
    </section>

    {report && <section className="result-panel" aria-live="polite">
      <div className="result-panel-head"><div><h2>{mode === 'links' ? 'Link and source profile' : 'Page snapshot'}</h2><p>{report.finalUrl}</p></div><button className="button button-outline button-small" disabled={saving || saved} onClick={saveReport} type="button">{saved ? <Check size={13} /> : saving ? <LoaderCircle className="spin" size={13} /> : <Plus size={13} />}{saved ? 'Saved' : saving ? 'Saving…' : 'Save investigation'}</button></div>
      <div className="result-panel-body">
        <div className="result-meta-grid">
          <ResultMeta label="HTTP response" value={String(report.status)} />
          <ResultMeta label="Hostname" value={new URL(report.finalUrl).hostname} />
          <ResultMeta label="Content type" value={report.contentType || 'Not reported'} />
          <ResultMeta label="External domains" value={String(report.externalDomains.length)} />
          <ResultMeta label="Visible links" value={String(linkCount)} />
          <ResultMeta label="TLS issuer" value={report.tls?.issuer ?? 'Not available'} />
          <ResultMeta label="Resolved address" value={report.resolvedAddresses[0] ?? 'Not available'} />
          <ResultMeta label="Registration data" value="Not queried" />
          <ResultMeta label="Checked at" value={new Date(report.collectedAt).toLocaleString()} />
        </div>
        {mode === 'links' && <div className={`risk-banner${report.riskAssessment.level === 'UNKNOWN' ? ' risk-unknown' : ''}`}><span className="risk-label">{report.riskAssessment.level}</span><div><strong>Technical indicators only</strong><p>{report.riskAssessment.reasons.length ? report.riskAssessment.reasons.join(' · ') : 'No listed heuristic flags were detected. This is not a safety verdict.'} {report.riskAssessment.note}</p></div></div>}
        <h3 className="result-title">{report.title || 'Page title not found'}</h3>
        <p className="result-description">{report.description || 'No public description metadata was found. Page content is not retained by TRACE.'}</p>
        <div className="result-subheading"><span>{mode === 'links' ? 'OBSERVED RELATIONSHIPS' : 'TECHNICAL SIGNALS'}</span><span>{report.signals.length} signals</span></div>
        <div className="signal-list">{report.signals.map((signal) => <div className="signal-item" key={signal.label}><span>{signal.label}</span><span className={`signal-value ${signal.level}`}>{signal.value}</span></div>)}</div>
        {report.redirectChain.length > 1 && <><div className="result-subheading"><span>REDIRECT PATH</span></div><div className="domain-pills">{report.redirectChain.map((item) => <span className="domain-pill" key={item}>{item}</span>)}</div></>}
        {externalLinks.length > 0 && <><div className="result-subheading"><span>OUTBOUND DOMAINS</span><span>{externalLinks.length} observed</span></div><div className="domain-pills">{report.externalDomains.map((domain) => <span className="domain-pill" key={domain}>{domain}</span>)}</div></>}
        <div className="result-subheading"><span>ASSESSMENT SCOPE</span></div>
        <div className="claim-callout"><ShieldAlert size={14} /><span>{report.scopeNote} DNS and HTTP observations can change; they are not a safety verdict, attribution, or proof of ownership.</span></div>
      </div>
    </section>}
  </>
}

export function DocumentsScreen({ onSaveEvidence }: { onSaveEvidence: SaveEvidence }) {
  const [query, setQuery] = useState('')
  const [submittedQuery, setSubmittedQuery] = useState('')
  const [saveState, setSaveState] = useState<Record<string, boolean>>({})
  const key = submittedQuery ? `/api/documents?q=${encodeURIComponent(submittedQuery)}` : null
  const { data, error, isLoading } = useSWR<{ works: DocumentWork[]; provider: string }>(key, fetchJson, { revalidateOnFocus: false })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmittedQuery(query.trim())
  }

  async function saveWork(work: DocumentWork) {
    const saved = await onSaveEvidence({
      title: work.title,
      sourceUrl: work.sourceUrl,
      sourceType: work.sourceType,
      excerpt: [work.authors.join(', '), work.journal, work.year].filter(Boolean).join(' · '),
      metadata: { doi: work.doi, publisher: work.publisher, citations: work.citations, subjects: work.subjects },
    })
    if (saved) setSaveState((current) => ({ ...current, [work.doi]: true }))
  }

  return <>
    <PageHeading eyebrow="DOCUMENT VAULT" title="Find the record" description="Search Crossref's public scholarly metadata registry. A registry hit points to a record; it does not confirm the full text or validate a claim." />
    <section className="form-panel">
      <div className="form-panel-head"><span className="form-panel-icon"><BookOpen size={17} /></span><div><h2>Search published works</h2><p>Search titles, authors, publishers, and publication metadata.</p></div></div>
      <form onSubmit={submit}><div className="form-row"><label className="field-label">Search the research index<input className="input-control" onChange={(event) => setQuery(event.target.value)} placeholder="A topic, paper title, author, or DOI" required value={query} /></label><button className="button button-primary" disabled={query.trim().length < 3 || isLoading} type="submit">{isLoading ? <LoaderCircle className="spin" size={15} /> : <Search size={15} />}{isLoading ? 'Searching…' : 'Search records'}</button></div><p className="form-help">Powered by Crossref public metadata. Open source links in a new tab to review the original record.</p></form>
      {error && <p className="inline-error" role="alert">The public index could not be reached. Try again shortly.</p>}
    </section>
    {submittedQuery && <section className="result-panel" aria-live="polite"><div className="result-panel-head"><div><h2>Research records</h2><p>{data?.works.length ?? 0} results for “{submittedQuery}” · Crossref metadata</p></div><span className="source-tag"><CircleHelp size={12} /> Registry records</span></div><div className="result-panel-body">
      {isLoading ? <div className="form-status"><LoaderCircle className="spin" size={14} /> Searching publication metadata…</div> : data?.works.length ? <div className="list-cards">{data.works.map((work) => <article className="source-card" key={work.doi || work.sourceUrl}><div><h3>{work.title}</h3><p>{work.authors.join(', ') || 'Author metadata unavailable'}{work.journal ? ` · ${work.journal}` : ''}{work.year ? ` · ${work.year}` : ''}</p><div className="source-card-meta"><span>{work.publisher ?? 'Publisher not listed'}</span>{work.doi && <span>DOI {work.doi}</span>}{work.citations !== null && <span>{work.citations} Crossref references</span>}</div></div><div className="source-card-actions"><a className="button button-outline button-small" href={work.sourceUrl} rel="noreferrer" target="_blank">Open record <ExternalLink size={12} /></a><button className="button button-outline button-small" disabled={saveState[work.doi]} onClick={() => saveWork(work)} type="button">{saveState[work.doi] ? <Check size={12} /> : <Plus size={12} />}{saveState[work.doi] ? 'Saved' : 'Save'}</button></div></article>)}</div> : <EmptyState icon={<FileSearch size={16} />} title="No matching records found" copy="Try a shorter phrase, an author surname, or a DOI." />}
    </div></section>}
  </>
}

const publicRegistries = [
  { name: 'CourtListener', category: 'US court opinions & dockets', url: 'https://www.courtlistener.com', ownership: 'Free Law Project · US nonprofit' },
  { name: 'SEC EDGAR', category: 'US public company filings', url: 'https://www.sec.gov/edgar/search/', ownership: 'U.S. Securities and Exchange Commission' },
  { name: 'Federal Register', category: 'US rules, notices & presidential documents', url: 'https://www.federalregister.gov', ownership: 'U.S. Government Publishing Office' },
  { name: 'FOIA.gov', category: 'Federal records request portal', url: 'https://www.foia.gov', ownership: 'U.S. Department of Justice' },
]

export function PublicRecordsScreen({ onSave }: { onSave: SaveInvestigation }) {
  const [query, setQuery] = useState('')
  const [saved, setSaved] = useState(false)
  const [pending, setPending] = useState(false)

  async function trackSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    const investigation = await onSave({
      name: `Public records: ${query.trim()}`.slice(0, 120),
      category: 'records',
      target: query.trim(),
      payload: { notes: 'Lead only. Verify each result with the issuing registry and record date.', registries: publicRegistries.map(({ name, url }) => ({ name, url })) },
    })
    setSaved(Boolean(investigation))
    setPending(false)
  }

  return <>
    <PageHeading eyebrow="PUBLIC RECORDS TRACKER" title="Track a records lead" description="Keep a search question and its source registries together. TRACE does not scrape restricted court, government, or identity databases." />
    <section className="form-panel"><div className="form-panel-head"><span className="form-panel-icon"><Building2 size={17} /></span><div><h2>Start a public-records trail</h2><p>Save a subject, organization, or question to revisit across official and nonprofit public indexes.</p></div></div><form onSubmit={trackSearch}><div className="form-row"><label className="field-label">Search lead<input className="input-control" onChange={(event) => { setQuery(event.target.value); setSaved(false) }} placeholder="Organization, docket, filing, or topic" required value={query} /></label><button className="button button-primary" disabled={!query.trim() || pending} type="submit">{pending ? <LoaderCircle className="spin" size={14} /> : saved ? <Check size={14} /> : <Plus size={14} />}{saved ? 'Lead saved' : pending ? 'Saving…' : 'Track this lead'}</button></div><p className="form-help">A saved lead is not a finding. Review the registry, source date, and record context before drawing conclusions.</p></form></section>
    <div className="section-heading-inline"><h2>Public source directory</h2><span>OPEN TO REVIEW</span></div>
    <div className="registry-grid">{publicRegistries.map((registry) => <article className="registry-card" key={registry.name}><span className="registry-icon"><Building2 size={15} /></span><div><h3>{registry.name}</h3><p>{registry.category}</p><span>{registry.ownership}</span></div><a href={registry.url} rel="noreferrer" target="_blank" aria-label={`Open ${registry.name}`}><ArrowUpRight size={15} /></a></article>)}</div>
  </>
}

export function ClaimsScreen({ onSave }: { onSave: SaveInvestigation }) {
  const [claim, setClaim] = useState('')
  const [query, setQuery] = useState('')
  const [submitted, setSubmitted] = useState('')
  const [answer, setAnswer] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [saved, setSaved] = useState(false)
  const { data, error: searchError, isLoading: searching } = useSWR<{ works: DocumentWork[] }>(submitted ? `/api/documents?q=${encodeURIComponent(submitted)}` : null, fetchJson, { revalidateOnFocus: false })
  const results = data?.works ?? []

  function findLeads(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitted(query.trim() || claim.trim())
    setAnswer('')
    setError('')
    setSaved(false)
  }

  async function summarizeLeads() {
    if (!results.length || pending) return
    setPending(true)
    setError('')
    try {
      const sources = results.slice(0, 6).map((work) => ({
        title: `${work.title}${work.year ? ` (${work.year})` : ''}`,
        url: work.sourceUrl,
        excerpt: `Crossref catalog metadata only. Authors: ${work.authors.join(', ') || 'not listed'}. Journal: ${work.journal ?? 'not listed'}. This is a bibliographic lead, not the article's full text.`,
      }))
      const response = await fetch('/api/intelligence', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          prompt: `Review this claim as a preliminary research task: ${claim.trim()}\n\nExplain what these bibliographic records can and cannot establish, distinguish research leads from verified evidence, and suggest concrete next steps for checking original sources.`,
          sources,
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error ?? 'The evidence review is unavailable.')
      setAnswer(data.text)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The evidence review is unavailable.')
    } finally {
      setPending(false)
    }
  }

  async function saveReview() {
    if (!answer || saved) return
    const investigation = await onSave({
      name: `Claim review: ${claim.trim()}`.slice(0, 120),
      category: 'claim-review',
      target: claim.trim(),
      payload: { notes: answer, findings: ['Preliminary research leads only; review original sources before reaching a conclusion.'], works: results.slice(0, 6) },
    })
    if (investigation) setSaved(true)
  }

  return <>
    <PageHeading eyebrow="CLAIM REVIEW" title="Keep certainty on a short leash" description="Search for relevant research records, then record what they do—and do not—show. TRACE does not generate fact-check verdicts." />
    <div className="claim-callout"><AlertTriangle size={14} /><span>Bibliographic matches are discovery leads, not proof. Review the full original source, context, date, and methodology before calling a claim true or false.</span></div>
    <section className="form-panel"><div className="form-panel-head"><span className="form-panel-icon"><CheckCircle2 size={17} /></span><div><h2>Frame a claim as a research question</h2><p>Find potentially relevant scholarly records and get a clearly bounded evidence summary.</p></div></div><form onSubmit={findLeads}>
      <label className="field-label">Claim to examine<textarea onChange={(event) => setClaim(event.target.value)} placeholder="What would you like to verify? Add wording and context, not just a topic." required value={claim} /></label>
      <label className="field-label" style={{ marginTop: 13 }}>Optional source-search phrase<input className="input-control" onChange={(event) => setQuery(event.target.value)} placeholder="Use a topic or phrase to find relevant records" value={query} /></label>
      <div className="page-actions" style={{ marginTop: 14 }}><button className="button button-primary" disabled={claim.trim().length < 8 || searching} type="submit">{searching ? <LoaderCircle className="spin" size={14} /> : <Search size={14} />}{searching ? 'Searching public metadata…' : 'Find research leads'}</button></div>
    </form></section>
    {submitted && <section className="result-panel" aria-live="polite"><div className="result-panel-head"><div><h2>Preliminary evidence review</h2><p>Search phrase: “{submitted}”</p></div><span className="source-tag"><CircleHelp size={12} /> Analyst review required</span></div><div className="result-panel-body">
      {searching && <div className="form-status"><LoaderCircle className="spin" size={14} /> Searching the scholarly metadata registry…</div>}
      {searchError && <p className="inline-error" role="alert">The public index could not be reached. Try again shortly.</p>}
      {error && <p className="inline-error" role="alert">{error}</p>}
      {!searching && !searchError && results.length === 0 && <EmptyState icon={<Search size={15} />} title="No catalog matches" copy="Try a broader phrase or add a source directly to your evidence vault." />}
      {results.length > 0 && <><div className="result-subheading"><span>RESEARCH LEADS</span><span>{results.length} catalog records</span></div><div className="list-cards">{results.slice(0, 6).map((work) => <article className="source-card" key={work.doi || work.sourceUrl}><div><h3>{work.title}</h3><p>{work.authors.join(', ')}{work.year ? ` · ${work.year}` : ''}</p><div className="source-card-meta"><span>Crossref registry record, not full text</span></div></div><a className="button button-outline button-small" href={work.sourceUrl} rel="noreferrer" target="_blank">Open record <ExternalLink size={12} /></a></article>)}</div><div className="claim-callout" style={{ marginTop: 13 }}><CircleHelp size={14} /><span>Records above are discovery leads. TRACE has not reviewed the full papers or determined whether they support this claim.</span></div><div className="page-actions" style={{ marginTop: 13 }}><button className="button button-outline button-small" disabled={pending || saved} onClick={summarizeLeads} type="button">{pending ? <LoaderCircle className="spin" size={12} /> : <Sparkles size={12} />}{pending ? 'Preparing summary…' : 'Summarize these records cautiously'}</button></div></>}
      {answer && <><div className="result-subheading"><span>AI-ASSISTED, PRELIMINARY SUMMARY</span></div><div className="claim-answer">{answer}</div><div className="page-actions" style={{ marginTop: 13 }}><button className="button button-outline button-small" disabled={saved} onClick={saveReview} type="button">{saved ? <Check size={12} /> : <Plus size={12} />}{saved ? 'Review saved' : 'Save review to workspace'}</button></div></>}
    </div></section>}
  </>
}

const graphPositions = [
  [50, 50], [19, 24], [79, 23], [18, 78], [81, 76], [50, 14], [51, 87], [33, 34], [69, 67], [31, 68], [68, 35],
]

export function GraphScreen({ investigations }: { investigations: Investigation[] }) {
  const nodes = useMemo(() => {
    const result: Array<{ id: string; label: string; kind: 'root' | 'domain'; sources: string[]; parentIds: string[] }> = []
    const domainNodes = new Map<string, (typeof result)[number]>()
    for (const investigation of investigations) {
      const analysis = investigation.payload.analysis as UrlReport | undefined
      if (!analysis || !Array.isArray(analysis.externalDomains)) continue
      let root = investigation.target
      try { root = new URL(analysis.finalUrl).hostname } catch { /* Keep the recorded target as the label. */ }
      const rootId = `${investigation.id}:root`
      result.push({ id: rootId, label: root, kind: 'root', sources: [investigation.name], parentIds: [] })
      for (const domain of analysis.externalDomains.slice(0, 8)) {
        const id = `domain:${domain.toLowerCase()}`
        const existing = domainNodes.get(id)
        if (existing) {
          if (!existing.parentIds.includes(rootId)) existing.parentIds.push(rootId)
          if (!existing.sources.includes(investigation.name)) existing.sources.push(investigation.name)
        } else {
          const node = { id, label: domain, kind: 'domain' as const, sources: [investigation.name], parentIds: [rootId] }
          domainNodes.set(id, node)
          result.push(node)
        }
      }
    }
    return result.slice(0, 11)
  }, [investigations])
  const [selected, setSelected] = useState('')
  const [search, setSearch] = useState('')
  const [zoom, setZoom] = useState(1)
  const [positions, setPositions] = useState<Record<string, { x: number; y: number }>>({})
  const graphCanvas = useRef<HTMLDivElement>(null)
  const dragging = useRef<string | null>(null)
  const selectedNode = nodes.find((node) => node.id === selected)
  const matchedNodes = nodes.filter((node) => node.label.toLowerCase().includes(search.toLowerCase()))
  const visibleIds = new Set(matchedNodes.flatMap((node) => [node.id, ...node.parentIds]))
  const visibleNodes = search ? nodes.filter((node) => visibleIds.has(node.id)) : nodes
  const visibleSet = new Set(visibleNodes.map((node) => node.id))
  const plotted = visibleNodes.map((node, index) => ({
    node,
    point: positions[node.id] ?? {
      x: graphPositions[index % graphPositions.length][0],
      y: graphPositions[index % graphPositions.length][1],
    },
  }))
  const plottedById = new Map(plotted.map((item) => [item.node.id, item.point]))

  function moveNode(event: ReactPointerEvent<HTMLButtonElement>) {
    const nodeId = dragging.current
    const bounds = graphCanvas.current?.getBoundingClientRect()
    if (!nodeId || !bounds) return
    const x = Math.max(7, Math.min(93, ((event.clientX - bounds.left) / bounds.width) * 100))
    const y = Math.max(9, Math.min(91, ((event.clientY - bounds.top) / bounds.height) * 100))
    setPositions((current) => ({ ...current, [nodeId]: { x, y } }))
  }

  return <>
    <PageHeading eyebrow="RELATIONSHIP MAP" title="A graph that starts with sources" description="Connections are built only from saved URL snapshots. A shared domain suggests a path to investigate; it does not prove common ownership or intent." />
    <section className="panel graph-panel"><div className="panel-header"><div><h2>Observed source relationships</h2><p>{nodes.length ? `${nodes.length} nodes from saved URL investigations` : 'No URL relationship data saved yet'}</p></div><span className="source-tag"><Network size={12} /> PUBLIC LINKS ONLY</span></div>
      <div className="graph-workspace"><div className="graph-grid" />
        <div className="graph-controls"><label className="graph-search"><Search size={12} /><input aria-label="Search graph nodes" onChange={(event) => setSearch(event.target.value)} placeholder="Find a domain" value={search} /></label><span className="graph-zoom-controls"><button aria-label="Zoom out" disabled={zoom <= 0.7} onClick={() => setZoom((value) => Math.max(0.7, value - 0.1))} type="button">−</button><span>{Math.round(zoom * 100)}%</span><button aria-label="Zoom in" disabled={zoom >= 1.4} onClick={() => setZoom((value) => Math.min(1.4, value + 0.1))} type="button">+</button></span></div>
        <div className="graph-canvas" ref={graphCanvas} style={{ transform: `scale(${zoom})` }}>
          {plotted.length > 1 && <svg className="graph-lines" viewBox="0 0 800 420" preserveAspectRatio="none" aria-label="Observed public link relationships"><title>Observed outbound links between saved public page snapshots</title>{plotted.flatMap(({ node, point }) => node.parentIds.filter((parentId) => visibleSet.has(parentId)).map((parentId) => { const parentPoint = plottedById.get(parentId); return parentPoint ? <line key={`${parentId}-${node.id}`} x1={parentPoint.x * 8} y1={parentPoint.y * 4.2} x2={point.x * 8} y2={point.y * 4.2} /> : null }))}</svg>}
          {plotted.length ? plotted.map(({ node, point }) => <button aria-label={`${node.kind === 'root' ? 'Source page' : 'Linked domain'}: ${node.label}`} aria-pressed={selected === node.id} className={`graph-node${node.kind === 'root' ? ' graph-node-core' : ''}${selected === node.id ? ' selected' : ''}`} key={node.id} onClick={() => setSelected(node.id)} onPointerDown={(event) => { dragging.current = node.id; event.currentTarget.setPointerCapture(event.pointerId) }} onPointerMove={moveNode} onPointerUp={() => { dragging.current = null }} style={{ left: `${point.x}%`, top: `${point.y}%`, touchAction: 'none' }} title={`${node.label} · ${node.sources.join(', ')}`}><span className="graph-node-dot" />{node.label}</button>) : <div className="graph-empty"><span className="empty-state-icon"><Network size={16} /></span><h3>{search ? 'No matching graph nodes' : 'Your map begins with a saved URL investigation'}</h3><p>{search ? 'Try another hostname or clear the filter.' : 'Inspect a public page and save the result. TRACE will map the external domains it observed.'}</p></div>}
        </div>
      </div>
      <div className="graph-footer"><span>Edges show visible outbound links only. Drag nodes to arrange the view.</span>{selectedNode && <strong><span className="graph-node-dot" /> {selectedNode.label} · {selectedNode.sources.join(', ')}</strong>}</div>
    </section>
  </>
}

export function WorkspaceScreen({
  investigations,
  initialId,
  onUpdate,
  onOpenHistory,
}: {
  investigations: Investigation[]
  initialId: string
  onUpdate: (investigation: Investigation, payload: Record<string, unknown>) => Promise<boolean>
  onOpenHistory: ViewChange
}) {
  const [selectedId, setSelectedId] = useState(initialId)
  const active = investigations.find((item) => item.id === selectedId) ?? investigations[0]
  const [draft, setDraft] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  async function saveNotes() {
    if (!active) return
    setSaving(true)
    const didSave = await onUpdate(active, { ...active.payload, notes: draft })
    setSaved(didSave)
    setSaving(false)
  }

  return <>
    <PageHeading eyebrow="RESEARCH WORKSPACE" title="Your working notebook" description="Keep analyst notes attached to the source investigation they explain. Notes remain private to your signed-in account." actions={<button className="button button-outline" onClick={() => onOpenHistory('history')}><Activity size={14} /> Browse all cases</button>} />
    {active ? <div className="workspace-columns"><section className="panel"><div className="panel-header"><div><h2>Saved investigations</h2><p>{investigations.length} private records</p></div></div><div className="workspace-case-list">{investigations.map((item) => <button className={`workspace-case${active.id === item.id ? ' selected' : ''}`} key={item.id} onClick={() => { setSelectedId(item.id); setDraft(String(item.payload.notes ?? '')); setSaved(false) }}><span className="case-type-icon"><FileSearch size={14} /></span><span className="case-copy"><strong>{item.name}</strong><span>{item.category} · {formatDate(item.updatedAt)}</span></span><ArrowRight size={13} /></button>)}</div></section><section className="panel"><div className="panel-header"><div><h2>{active.name}</h2><p>{active.target}</p></div><span className="source-tag">{active.status}</span></div><div className="result-subheading"><span>ANALYST NOTES</span><span>PRIVATE TO YOUR ACCOUNT</span></div><label className="sr-only" htmlFor="case-notes">Research notes</label><textarea className="note-editor" id="case-notes" onChange={(event) => { setDraft(event.target.value); setSaved(false) }} placeholder="Record what you observed, what remains uncertain, and the next source to check." value={draft} /><div className="workspace-note-actions"><button className="button button-primary button-small" disabled={saving} onClick={saveNotes}>{saving ? <LoaderCircle className="spin" size={13} /> : saved ? <Check size={13} /> : null}{saved ? 'Notes saved' : saving ? 'Saving…' : 'Save notes'}</button><span>Saved notes are attached to this investigation.</span></div></section></div> : <EmptyState icon={<FileSearch size={16} />} title="No saved investigations" copy="Inspect a public URL or track a records lead to start your research notebook." />}
  </>
}

export function EvidenceScreen({ evidence }: { evidence: EvidenceRecord[] }) {
  const [query, setQuery] = useState('')
  const filtered = evidence.filter((item) => `${item.title} ${item.sourceUrl} ${item.sourceType} ${item.excerpt ?? ''}`.toLowerCase().includes(query.toLowerCase()))
  return <>
    <PageHeading eyebrow="EVIDENCE VAULT" title="Sources worth keeping" description="Evidence records are scoped to your account and retain the source URL, source type, and a concise excerpt or metadata note." />
    <section className="panel"><div className="panel-header"><div><h2>Saved evidence</h2><p>{evidence.length} source{evidence.length === 1 ? '' : 's'} in your vault</p></div><label className="global-search evidence-search"><Search size={13} /><input aria-label="Filter saved evidence" onChange={(event) => setQuery(event.target.value)} placeholder="Filter evidence" value={query} /></label></div>
      {filtered.length ? <div className="list-cards">{filtered.map((item) => <article className="source-card" key={item.id}><div><span className="source-tag">{item.sourceType}</span><h3 style={{ marginTop: 9 }}>{item.title}</h3>{item.excerpt && <p>{item.excerpt}</p>}<div className="source-card-meta"><span>Saved {formatDate(item.createdAt)}</span><span>Private to your workspace</span></div></div><a className="button button-outline button-small" href={item.sourceUrl} rel="noreferrer" target="_blank">Open source <ExternalLink size={12} /></a></article>)}</div> : <EmptyState icon={<FileCheck2 size={16} />} title={query ? 'No sources match that filter' : 'Your evidence vault is ready'} copy={query ? 'Try another title, source type, or domain.' : 'Save a page snapshot or a publication record to create a traceable evidence trail.'} />}
    </section>
  </>
}

export function HistoryScreen({
  investigations,
  globalSearch,
  onOpen,
  onStatus,
  onDelete,
}: {
  investigations: Investigation[]
  globalSearch: string
  onOpen: (id: string) => void
  onStatus: (item: Investigation, status: string) => Promise<boolean>
  onDelete: (item: Investigation) => Promise<boolean>
}) {
  const [pendingId, setPendingId] = useState('')
  const [query, setQuery] = useState(globalSearch)
  const filtered = investigations.filter((item) => `${item.name} ${item.category} ${item.target}`.toLowerCase().includes(query.toLowerCase()))

  async function toggleStatus(item: Investigation) {
    setPendingId(item.id)
    await onStatus(item, item.status === 'archived' ? 'active' : 'archived')
    setPendingId('')
  }

  async function remove(item: Investigation) {
    if (!window.confirm(`Delete “${item.name}” and its saved evidence? This cannot be undone.`)) return
    setPendingId(item.id)
    await onDelete(item)
    setPendingId('')
  }

  return <>
    <PageHeading eyebrow="INVESTIGATION LOG" title="A clear record of the work" description="Search your cases, reopen a lead, or archive work you have finished reviewing." actions={<label className="global-search history-search"><Search size={13} /><input aria-label="Search investigations" onChange={(event) => setQuery(event.target.value)} placeholder="Search cases" value={query} /></label>} />
    <section className="panel"><div className="panel-header"><div><h2>Investigation history</h2><p>{filtered.length} of {investigations.length} saved cases</p></div><span className="source-tag"><Fingerprint size={12} /> ACCOUNT-SCOPED</span></div>
      {filtered.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>INVESTIGATION</th><th>CATEGORY</th><th>STATUS</th><th>UPDATED</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>{filtered.map((item) => <tr key={item.id}><td><button className="table-title-button" onClick={() => onOpen(item.id)}><strong>{item.name}</strong><span>{item.target}</span></button></td><td>{item.category}</td><td><span className={`status-tag status-${item.status}`}>{item.status}</span></td><td>{formatDate(item.updatedAt)}</td><td><div className="table-actions"><button className="text-button" disabled={pendingId === item.id} onClick={() => toggleStatus(item)}>{item.status === 'archived' ? 'Restore' : 'Archive'}</button><button className="text-button danger-text" disabled={pendingId === item.id} onClick={() => remove(item)}>Delete</button></div></td></tr>)}</tbody></table></div> : <EmptyState icon={<Timer size={16} />} title={query ? 'No matching investigations' : 'Nothing in your log yet'} copy={query ? 'Try another title, target, or category.' : 'Saved research will show up here as you work.'} />}
    </section>
  </>
}

export function ReportsScreen({ investigations, evidence }: { investigations: Investigation[]; evidence: EvidenceRecord[] }) {
  const [selectedId, setSelectedId] = useState('')
  const active = investigations.find((item) => item.id === selectedId) ?? investigations[0]
  const related = active ? evidence.filter((item) => item.investigationId === active.id) : []
  const analysis = active?.payload.analysis as UrlReport | undefined

  function downloadJson() {
    if (!active) return
    const data = JSON.stringify({ investigation: active, evidence: related, generatedAt: new Date().toISOString(), note: 'This research record is preliminary and does not represent a verified factual conclusion.' }, null, 2)
    const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `trace-report-${active.id.slice(0, 8)}.json`
    link.click()
    URL.revokeObjectURL(url)
  }

  return <>
    <PageHeading eyebrow="REPORT BUILDER" title="Turn the trail into a report" description="Generate a print-ready summary from your saved case and evidence. Reports preserve source limits and avoid implying a verified verdict." actions={active ? <div className="page-actions report-controls"><button className="button button-outline" onClick={downloadJson}><ArrowDownToLine size={14} /> Export JSON</button><button className="button button-primary" onClick={() => window.print()}>Print report <ArrowUpRight size={14} /></button></div> : undefined} />
    {active ? <><label className="report-select-label">Choose investigation<select className="input-control" onChange={(event) => setSelectedId(event.target.value)} value={active.id}>{investigations.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><article className="report-paper"><p className="page-eyebrow">TRACE · RESEARCH SUMMARY</p><h2>{active.name}</h2><div className="report-meta"><span>Category: {active.category}</span><span>Status: {active.status}</span><span>Updated: {formatDate(active.updatedAt)}</span></div><h3>Research question or target</h3><p>{active.target}</p>{analysis && <><h3>Observed page details</h3><ul><li>Requested source: {analysis.requestedUrl}</li><li>Final URL: {analysis.finalUrl}</li><li>Response code: {analysis.status}; content type: {analysis.contentType}</li><li>Visible outbound domains: {analysis.externalDomains.length ? analysis.externalDomains.join(', ') : 'None recorded'}</li></ul></>}{typeof active.payload.notes === 'string' && active.payload.notes && <><h3>Analyst notes</h3><p>{active.payload.notes}</p></>}<h3>Saved source records ({related.length})</h3>{related.length ? <ul>{related.map((item) => <li key={item.id}><a href={item.sourceUrl} rel="noreferrer" target="_blank">{item.title}</a> — {item.sourceType}</li>)}</ul> : <p>No evidence items are linked to this investigation yet.</p>}<div className="report-disclaimer"><ShieldCheck size={14} /><span>Scope note: a technical snapshot and registry metadata are research aids, not proof, a safety verdict, or attribution. Review original sources and preserve context before drawing conclusions.</span></div></article></> : <EmptyState icon={<FileCheck2 size={16} />} title="No report to build yet" copy="Save an investigation to prepare a source-linked summary." />}
  </>
}

export function IntelligenceScreen({ evidence }: { evidence: EvidenceRecord[] }) {
  const [prompt, setPrompt] = useState('')
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant'; text: string }>>([])
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function ask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const question = prompt.trim()
    if (!question || pending) return
    setPrompt('')
    setError('')
    setMessages((items) => [...items, { role: 'user', text: question }])
    setPending(true)
    try {
      const response = await fetch('/api/intelligence', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          prompt: question,
          sources: evidence.slice(0, 8).map((item) => ({ title: item.title, url: item.sourceUrl, excerpt: item.excerpt ?? '' })),
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error ?? 'TRACE Intelligence is unavailable.')
      setMessages((items) => [...items, { role: 'assistant', text: data.text }])
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'TRACE Intelligence is unavailable.')
    } finally {
      setPending(false)
    }
  }

  return <>
    <PageHeading eyebrow="TRACE INTELLIGENCE" title="Ask a better research question" description="A cautious assistant that can reference your saved evidence. It distinguishes source text from inference and does not create a fact-check verdict." />
    <section className="panel intelligence-panel"><div className="panel-header"><div><h2>Research assistant</h2><p>{evidence.length} saved sources available as context · citations refer only to supplied sources</p></div><span className="source-tag"><Sparkles size={12} /> PRELIMINARY</span></div>
      <div aria-live="polite" className="chat-thread">{messages.length ? messages.map((message, index) => <div className={`chat-message ${message.role}`} key={`${index}-${message.role}`}>{message.text}</div>) : <div className="empty-state"><span className="empty-state-icon"><Sparkles size={16} /></span><h3>Start with what you know</h3><p>Ask for a source comparison, research plan, or a careful summary of the evidence you have saved.</p></div>}{pending && <div className="form-status"><LoaderCircle className="spin" size={14} /> Reviewing the available context…</div>}{error && <p className="inline-error" role="alert">{error}</p>}</div>
      <form className="chat-compose" onSubmit={ask}><label className="sr-only" htmlFor="assistant-prompt">Your research question</label><textarea id="assistant-prompt" onChange={(event) => setPrompt(event.target.value)} placeholder="What does the evidence support—and what is still uncertain?" value={prompt} /><button aria-label="Send question" className="button button-primary button-small" disabled={pending || prompt.trim().length < 3}><ArrowRight size={14} /></button></form>
      <p className="form-help">AI summaries can be incomplete. Verify every citation and conclusion against the linked original source.</p>
    </section>
  </>
}

export function SettingsScreen({ user }: { user: { name: string; email: string } }) {
  return <>
    <PageHeading eyebrow="WORKSPACE SETTINGS" title="Private by default" description="Your account and research are tied to your authenticated user session. Every saved query is scoped to your user in the database." />
    <div className="settings-grid"><section className="panel"><div className="panel-header"><div><h2>Account</h2><p>Managed Neon Auth · email and password</p></div><span className="source-tag"><ShieldCheck size={12} /> SESSION PROTECTED</span></div><div className="account-detail"><span className="account-avatar">{(user.name || user.email || 'T').slice(0, 1).toUpperCase()}</span><div><strong>{user.name || 'TRACE researcher'}</strong><span>{user.email}</span></div></div><div className="settings-divider" /><div className="setting-row"><span><strong>Session security</strong><small>HttpOnly-managed session with signed cache cookie.</small></span><span className="setting-value"><CheckCircle2 size={13} /> Active</span></div></section><section className="panel"><div className="panel-header"><div><h2>Research boundaries</h2><p>What TRACE does by design.</p></div></div><div className="setting-row"><span><strong>Public web only</strong><small>Private, local, and nonstandard network destinations are blocked.</small></span><Globe2 size={15} /></div><div className="setting-row"><span><strong>Source-first storage</strong><small>Evidence keeps its reference URL and a bounded metadata excerpt.</small></span><FileCheck2 size={15} /></div><div className="setting-row"><span><strong>No attribution verdicts</strong><small>Heuristics and AI summaries are explicitly preliminary.</small></span><ShieldAlert size={15} /></div></section></div>
  </>
}

function PageHeading({ eyebrow, title, description, actions }: { eyebrow: string; title: string; description: string; actions?: ReactNode }) {
  return <div className="page-heading"><div><div className="page-eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{actions && <div className="page-actions">{actions}</div>}</div>
}

function QuickTool({ icon, title, copy, onClick }: { icon: ReactNode; title: string; copy: string; onClick: () => void }) {
  return <button className="quick-tool" onClick={onClick}><span className="quick-tool-icon">{icon}</span><span className="quick-tool-copy"><strong>{title}</strong><span>{copy}</span></span><ArrowRight size={13} /></button>
}

function EmptyState({ icon, title, copy }: { icon: ReactNode; title: string; copy: string }) {
  return <div className="empty-state"><span className="empty-state-icon">{icon}</span><h3>{title}</h3><p>{copy}</p></div>
}

function ResultMeta({ label, value }: { label: string; value: string }) {
  return <div className="result-meta-card"><span>{label}</span><strong title={value}>{value}</strong></div>
}

function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Date unavailable'
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(date)
}
