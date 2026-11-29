'use client'

import {
  Activity,
  ArrowDownLeft,
  ArrowRight,
  BookOpen,
  Building2,
  ChevronDown,
  CircleHelp,
  FileCheck2,
  FileSearch,
  Fingerprint,
  Globe2,
  History,
  LayoutDashboard,
  Link2,
  LogOut,
  Menu,
  Network,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import useSWR, { useSWRConfig } from 'swr'
import { authClient } from '@/lib/auth/client'
import { TraceBrand } from './brand'
import {
  ClaimsScreen,
  DocumentsScreen,
  EvidenceScreen,
  GraphScreen,
  HistoryScreen,
  IntelligenceScreen,
  OverviewScreen,
  PublicRecordsScreen,
  ReportsScreen,
  SettingsScreen,
  UrlInvestigationScreen,
  WorkspaceScreen,
} from './trace-screens'
import type { EvidenceRecord, Investigation } from './types'

type ViewKey =
  | 'overview'
  | 'url'
  | 'link-analysis'
  | 'graph'
  | 'workspace'
  | 'claims'
  | 'documents'
  | 'records'
  | 'evidence'
  | 'history'
  | 'reports'
  | 'intelligence'
  | 'settings'

type User = { name: string; email: string }

const groups: Array<{ label: string; items: Array<{ id: ViewKey; label: string; icon: LucideIcon }> }> = [
  { label: 'WORKSPACE', items: [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'workspace', label: 'Research notebook', icon: BookOpen },
  ] },
  { label: 'INVESTIGATE', items: [
    { id: 'url', label: 'URL investigator', icon: Globe2 },
    { id: 'link-analysis', label: 'Link analysis', icon: Link2 },
    { id: 'graph', label: 'Relationship map', icon: Network },
  ] },
  { label: 'DISCOVER', items: [
    { id: 'documents', label: 'Document vault', icon: FileSearch },
    { id: 'records', label: 'Public records', icon: Building2 },
    { id: 'claims', label: 'Claim review', icon: ShieldCheck },
  ] },
  { label: 'ORGANIZE', items: [
    { id: 'evidence', label: 'Evidence vault', icon: FileCheck2 },
    { id: 'history', label: 'Investigation log', icon: History },
    { id: 'reports', label: 'Report builder', icon: Activity },
    { id: 'intelligence', label: 'TRACE Intelligence', icon: Sparkles },
  ] },
]

const pageNames: Record<ViewKey, string> = {
  overview: 'Overview',
  url: 'URL investigator',
  'link-analysis': 'Link analysis',
  graph: 'Relationship map',
  workspace: 'Research notebook',
  claims: 'Claim review',
  documents: 'Document vault',
  records: 'Public records',
  evidence: 'Evidence vault',
  history: 'Investigation log',
  reports: 'Report builder',
  intelligence: 'TRACE Intelligence',
  settings: 'Workspace settings',
}

const fetcher = async (url: string) => {
  const response = await fetch(url)
  const data = await response.json()
  if (!response.ok) throw new Error(data.error ?? 'Unable to load workspace data.')
  return data
}

export function TraceConsole({ user }: { user: User }) {
  const router = useRouter()
  const { mutate } = useSWRConfig()
  const [view, setView] = useState<ViewKey>('overview')
  const [globalSearch, setGlobalSearch] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [toast, setToast] = useState('')
  const [signingOut, setSigningOut] = useState(false)
  const [selectedCaseId, setSelectedCaseId] = useState('')

  const { data: investigationData, error: investigationError, isLoading: loadingInvestigations, mutate: mutateInvestigations } = useSWR<{ investigations: Investigation[] }>('/api/investigations', fetcher, { revalidateOnFocus: false })
  const { data: evidenceData, error: evidenceError, mutate: mutateEvidence } = useSWR<{ evidence: EvidenceRecord[] }>('/api/evidence', fetcher, { revalidateOnFocus: false })
  const investigations = investigationData?.investigations ?? []
  const evidence = evidenceData?.evidence ?? []

  function notify(message: string) {
    setToast(message)
    window.setTimeout(() => setToast(''), 2800)
  }

  async function saveInvestigation(input: { name: string; category: string; target: string; payload?: Record<string, unknown> }) {
    try {
      const response = await fetch('/api/investigations', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(input),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error ?? 'Unable to save this investigation.')
      await mutateInvestigations()
      notify('Investigation saved to your private workspace.')
      return data.investigation as Investigation
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to save this investigation.')
      return null
    }
  }

  async function saveEvidence(input: {
    title: string
    sourceUrl: string
    sourceType: string
    excerpt?: string | null
    investigationId?: string | null
    metadata?: Record<string, unknown>
  }) {
    try {
      const response = await fetch('/api/evidence', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(input),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error ?? 'Unable to save this source.')
      await mutateEvidence()
      notify('Source added to your evidence vault.')
      return true
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Unable to save this source.')
      return false
    }
  }

  async function updateInvestigation(item: Investigation, payload: Record<string, unknown>) {
    try {
      const response = await fetch(`/api/investigations/${encodeURIComponent(item.id)}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ payload }),
      })
      if (!response.ok) throw new Error('Unable to update investigation notes.')
      await mutateInvestigations()
      notify('Your notes were saved.')
      return true
    } catch {
      notify('Unable to update the investigation. Please try again.')
      return false
    }
  }

  async function updateStatus(item: Investigation, status: string) {
    try {
      const response = await fetch(`/api/investigations/${encodeURIComponent(item.id)}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ status }),
      })
      if (!response.ok) throw new Error()
      await mutateInvestigations()
      notify(status === 'archived' ? 'Investigation archived.' : 'Investigation restored.')
      return true
    } catch {
      notify('Unable to update this investigation.')
      return false
    }
  }

  async function deleteInvestigation(item: Investigation) {
    try {
      const response = await fetch(`/api/investigations/${encodeURIComponent(item.id)}`, { method: 'DELETE' })
      if (!response.ok) throw new Error()
      await Promise.all([mutateInvestigations(), mutateEvidence()])
      notify('Investigation and linked evidence deleted.')
      return true
    } catch {
      notify('Unable to delete this investigation.')
      return false
    }
  }

  async function signOut() {
    setSigningOut(true)
    await authClient.signOut()
    router.replace('/')
    router.refresh()
  }

  function openCase(id: string) {
    setSelectedCaseId(id)
    setView('workspace')
  }

  function renderScreen() {
    switch (view) {
      case 'overview':
        return <OverviewScreen investigations={investigations} evidence={evidence} onChangeView={(next) => setView(next as ViewKey)} onOpenInvestigation={openCase} />
      case 'url':
        return <UrlInvestigationScreen mode="url" onSave={saveInvestigation} onSaveEvidence={saveEvidence} />
      case 'link-analysis':
        return <UrlInvestigationScreen mode="links" onSave={saveInvestigation} onSaveEvidence={saveEvidence} />
      case 'graph':
        return <GraphScreen investigations={investigations} />
      case 'workspace':
        return <WorkspaceScreen initialId={selectedCaseId} investigations={investigations} onUpdate={updateInvestigation} onOpenHistory={(next) => setView(next as ViewKey)} />
      case 'claims':
        return <ClaimsScreen onSave={saveInvestigation} />
      case 'documents':
        return <DocumentsScreen onSaveEvidence={saveEvidence} />
      case 'records':
        return <PublicRecordsScreen onSave={saveInvestigation} />
      case 'evidence':
        return <EvidenceScreen evidence={evidence} />
      case 'history':
        return <HistoryScreen key={globalSearch} globalSearch={globalSearch} investigations={investigations} onOpen={openCase} onStatus={updateStatus} onDelete={deleteInvestigation} />
      case 'reports':
        return <ReportsScreen investigations={investigations} evidence={evidence} />
      case 'intelligence':
        return <IntelligenceScreen evidence={evidence} />
      case 'settings':
        return <SettingsScreen user={user} />
      default:
        return null
    }
  }

  const mobileItems: Array<{ id: ViewKey; label: string; icon: LucideIcon }> = [
    { id: 'overview', label: 'Home', icon: LayoutDashboard },
    { id: 'url', label: 'Inspect', icon: Globe2 },
    { id: 'evidence', label: 'Evidence', icon: FileCheck2 },
    { id: 'workspace', label: 'Notebook', icon: BookOpen },
  ]

  return <div className="console-shell">
    <aside className="console-sidebar" aria-label="TRACE workspace navigation">
      <div className="console-brand-row"><TraceBrand /><span className="workspace-switch"><Fingerprint size={12} /> Research desk <ChevronDown size={11} /></span></div>
      <div className="sidebar-scroll">{groups.map((group) => <div className="nav-group" key={group.label}><div className="nav-group-title">{group.label}</div>{group.items.map((item) => { const Icon = item.icon; return <button aria-current={view === item.id ? 'page' : undefined} className={`nav-link${view === item.id ? ' active' : ''}`} key={item.id} onClick={() => setView(item.id)} title={item.label}><Icon size={15} /><span>{item.label}</span>{item.id === 'evidence' && evidence.length > 0 && <span className="nav-count">{evidence.length}</span>}</button> })}</div>)}</div>
      <div className="sidebar-bottom"><div className="privacy-card"><div className="privacy-card-top"><ShieldCheck size={14} /> Private workspace</div><p>Research is scoped to your signed-in account. Verify source context before drawing conclusions.</p></div><div className="sidebar-user"><span className="avatar">{(user.name || user.email || 'T').slice(0, 1).toUpperCase()}</span><span className="user-info"><strong>{user.name || 'TRACE researcher'}</strong><span>{user.email}</span></span><button aria-label="Sign out" className="signout-button" disabled={signingOut} onClick={signOut}><LogOut size={14} /></button></div></div>
    </aside>

    <main className="console-main">
      <header className="console-topbar"><div className="breadcrumbs"><span>TRACE</span><ArrowRight size={11} /><strong>{pageNames[view]}</strong></div><div className="topbar-tools"><form className="global-search" onSubmit={(event) => { event.preventDefault(); setGlobalSearch(searchInput.trim()); setView('history') }}><Search size={13} /><input aria-label="Search investigations" onChange={(event) => setSearchInput(event.target.value)} placeholder="Search investigations" value={searchInput} />{searchInput && <button aria-label="Clear search" className="search-clear" onClick={() => setSearchInput('')} type="button"><X size={11} /></button>}</form><span className="keyboard-hint">⌘ K</span><span className="console-live"><span className="status-dot" /> PRIVATE</span></div></header>
      <div className="console-content">
        {(investigationError || evidenceError) && <p className="inline-error" role="alert">Workspace data could not be loaded. Refresh the page to retry.</p>}
        {loadingInvestigations ? <div className="loading-workspace"><span className="status-dot" /> Loading your private workspace…</div> : renderScreen()}
      </div>
    </main>

    <nav aria-label="Quick navigation" className="mobile-bottom-nav">{mobileItems.map((item) => { const Icon = item.icon; return <button aria-current={view === item.id ? 'page' : undefined} className={`mobile-nav-button${view === item.id ? ' active' : ''}`} key={item.id} onClick={() => setView(item.id)}><Icon size={17} /><span>{item.label}</span></button> })}<button aria-expanded={mobileMenuOpen} aria-label={mobileMenuOpen ? 'Close menu' : 'More navigation options'} className={`mobile-nav-button${mobileMenuOpen ? ' active' : ''}`} onClick={() => setMobileMenuOpen((open) => !open)}><Menu size={17} /><span>More</span></button></nav>
    {mobileMenuOpen && <div className="mobile-menu-sheet"><div className="mobile-sheet-head"><div><span className="page-eyebrow">TRACE WORKSPACE</span><strong>More tools</strong></div><button aria-label="Close menu" className="icon-button" onClick={() => setMobileMenuOpen(false)}><X size={15} /></button></div><div className="mobile-sheet-grid">{groups.flatMap((group) => group.items).filter((item) => !mobileItems.some((mobile) => mobile.id === item.id)).map((item) => { const Icon = item.icon; return <button className={`mobile-sheet-link${view === item.id ? ' active' : ''}`} key={item.id} onClick={() => { setView(item.id); setMobileMenuOpen(false) }}><Icon size={15} /><span>{item.label}</span><ArrowRight size={12} /></button> })}<button className={`mobile-sheet-link${view === 'settings' ? ' active' : ''}`} onClick={() => { setView('settings'); setMobileMenuOpen(false) }}><Settings2 size={15} /><span>Workspace settings</span><ArrowRight size={12} /></button><button className="mobile-sheet-link mobile-signout" disabled={signingOut} onClick={signOut}><LogOut size={15} /><span>{signingOut ? 'Signing out…' : 'Sign out'}</span><ArrowRight size={12} /></button></div></div>}
    {toast && <div aria-live="polite" className="toast-message">{toast}</div>}
  </div>
}
