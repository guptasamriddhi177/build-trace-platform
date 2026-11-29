import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BookOpenCheck,
  CircleDot,
  FileCheck2,
  FileSearch,
  Fingerprint,
  GitBranch,
  Globe2,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { TraceBrand } from './brand'

const capabilities = [
  {
    number: '01',
    icon: Globe2,
    title: 'Trace a source',
    copy: 'Inspect public pages, redirects, TLS details, and outbound domains without losing the context of your investigation.',
    label: 'URL intelligence',
  },
  {
    number: '02',
    icon: GitBranch,
    title: 'Follow the links',
    copy: 'Turn source relationships into a readable graph. Keep the difference between a lead and a verified fact visible.',
    label: 'Link analysis',
  },
  {
    number: '03',
    icon: FileSearch,
    title: 'Find the record',
    copy: 'Search publication metadata and organize records, claims, and citations in one evidence-first workspace.',
    label: 'Document discovery',
  },
  {
    number: '04',
    icon: BookOpenCheck,
    title: 'Review the claim',
    copy: 'Turn a statement into a research question. Separate bibliographic leads from verified support and mark what remains unknown.',
    label: 'Evidence review',
  },
  {
    number: '05',
    icon: FileCheck2,
    title: 'Keep the trail',
    copy: 'Save source URLs, investigation notes, and context together so you can retrace each step later.',
    label: 'Private workspace',
  },
  {
    number: '06',
    icon: ShieldCheck,
    title: 'Share the limits',
    copy: 'Build a print-ready summary that preserves source details and makes uncertainty visible.',
    label: 'Research reports',
  },
]

const signalNodes = [
  { label: 'source domain', x: '50%', y: '49%', kind: 'node-core' },
  { label: 'redirect', x: '20%', y: '26%', kind: '' },
  { label: 'public record', x: '78%', y: '21%', kind: '' },
  { label: 'linked domain', x: '26%', y: '78%', kind: '' },
  { label: 'document', x: '81%', y: '73%', kind: '' },
  { label: 'claim', x: '56%', y: '13%', kind: '' },
]

export function LandingPage() {
  return (
    <main className="landing-page">
      <header className="landing-header">
        <TraceBrand light />
        <nav className="landing-nav" aria-label="Main navigation">
          <a href="#approach">Approach</a>
          <a href="#capabilities">Capabilities</a>
        </nav>
        <div className="landing-actions">
          <a className="landing-signin" href="/auth/sign-in">Sign in</a>
          <a className="button button-lime landing-cta" href="/auth/sign-up">Open a workspace <ArrowUpRight size={15} /></a>
        </div>
      </header>

      <section className="landing-hero" aria-labelledby="hero-title">
        <div className="hero-copy">
          <p className="eyebrow eyebrow-lime"><span className="eyebrow-rule" /> AN OPEN-SOURCE RESEARCH WORKSPACE</p>
          <h1 id="hero-title">Follow the signal.<br /><span>Show your work.</span></h1>
          <p className="hero-description">TRACE turns scattered public information into an investigation you can explain. Map sources, inspect the web, and keep every claim anchored to evidence.</p>
          <div className="hero-actions">
            <a className="button button-lime" href="/auth/sign-up">Start an investigation <ArrowRight size={16} /></a>
            <a className="button button-ghost" href="#approach">See how it works <ArrowDownRight size={16} /></a>
          </div>
          <div className="hero-trustline"><span className="trust-icon"><LockKeyhole size={13} /></span> Private workspace <span className="trust-separator" /> <span className="status-dot" /> Evidence, not assumptions</div>
        </div>

        <div className="hero-visual" aria-label="Illustration of sources connected in a research graph" role="img">
          <div className="visual-topline"><span><CircleDot size={12} /> TRACE / RELATIONSHIP MAP</span><span>CONCEPTUAL VIEW</span></div>
          <div className="graph-stage">
            <svg className="hero-edges" viewBox="0 0 520 360" aria-hidden="true" preserveAspectRatio="none">
              <path d="M260 177 C190 145 130 100 104 93" />
              <path d="M260 177 C335 140 375 95 414 75" />
              <path d="M260 177 C188 226 143 263 120 285" />
              <path d="M260 177 C330 219 385 260 425 270" />
              <path d="M260 177 C276 124 280 89 292 46" />
              <path d="M104 93 C159 67 224 59 292 46" />
              <path d="M120 285 C230 315 336 315 425 270" />
            </svg>
            {signalNodes.map((node, index) => (
              <div className={`signal-node ${node.kind}`} key={node.label} style={{ left: node.x, top: node.y }}>
                <span className="signal-node-dot">{index === 0 ? <Fingerprint size={16} /> : <span />}</span>
                <span>{node.label}</span>
              </div>
            ))}
            <div className="graph-readout"><span>RELATIONSHIPS</span><strong>Evidence in context</strong><span className="readout-line"><i /></span></div>
          </div>
          <div className="visual-footer"><span>01 / SOURCE</span><span>02 / CONTEXT</span><span>03 / CONNECTION</span></div>
        </div>
      </section>

      <div className="hero-bottom-rule"><span>PUBLIC WEB</span><span>TRACEABLE SOURCES</span><span>HUMAN REVIEW</span></div>

      <section className="approach-section" id="approach">
        <div className="section-kicker"><span>THE TRACE METHOD</span><span>01 — 03</span></div>
        <div className="approach-grid">
          <h2>Good research is<br /><em>reproducible.</em></h2>
          <div className="approach-copy">
            <p>Open-source intelligence is only as useful as the trail behind it. TRACE gives researchers a calm place to test leads, preserve their sources, and make uncertainty explicit.</p>
            <div className="method-list">
              <div><span className="method-index">01</span><span>Start from a public source</span><ShieldCheck size={16} /></div>
              <div><span className="method-index">02</span><span>Separate signal from inference</span><Fingerprint size={16} /></div>
              <div><span className="method-index">03</span><span>Keep an auditable evidence trail</span><BookOpenCheck size={16} /></div>
            </div>
          </div>
        </div>
      </section>

      <section className="capabilities-section" id="capabilities">
        <div className="section-kicker"><span>BUILT FOR THE WORK</span><span>RESEARCH TOOLKIT</span></div>
        <div className="capabilities-heading"><h2>One case. Every source.</h2><p>Move from first look to an organized record without losing your chain of reasoning.</p></div>
        <div className="capability-grid">
          {capabilities.map((capability) => {
            const Icon = capability.icon
            return (
              <article className="capability-card" key={capability.number}>
                <div className="capability-top"><span>{capability.number}</span><Icon size={20} strokeWidth={1.7} /></div>
                <span className="capability-label">{capability.label}</span>
                <h3>{capability.title}</h3>
                <p>{capability.copy}</p>
                <a className="capability-link" href="/auth/sign-up" aria-label={`Start ${capability.title.toLowerCase()}`}><ArrowUpRight size={17} /></a>
              </article>
            )
          })}
        </div>
        <div className="workflow-strip" aria-label="Research workflow"><span className="workflow-label">THE RESEARCH LOOP</span><div className="workflow-steps">{['Search', 'Investigate', 'Find evidence', 'Cross-check', 'Report'].map((step, index) => <span className="workflow-step" key={step}><i>{String(index + 1).padStart(2, '0')}</i>{step}{index < 4 && <ArrowRight aria-hidden="true" size={12} />}</span>)}</div></div>
      </section>

      <section className="closing-section">
        <div className="closing-symbol"><Sparkles size={18} /></div>
        <p className="eyebrow eyebrow-lime">START WITH A QUESTION</p>
        <h2>Make the trail<br />easy to follow.</h2>
        <a className="button button-lime" href="/auth/sign-up">Create your private workspace <ArrowRight size={16} /></a>
      </section>

      <footer className="landing-footer">
        <TraceBrand />
        <p>Research with care. Verify before you conclude.</p>
        <span>© TRACE · PUBLIC SOURCE RESEARCH</span>
      </footer>
    </main>
  )
}
