import { Fingerprint } from 'lucide-react'

export function TraceBrand({ light = false }: { light?: boolean }) {
  return (
    <a className={`brand-lockup${light ? ' brand-lockup-light' : ''}`} href="/" aria-label="TRACE home">
      <span className="brand-mark"><Fingerprint size={19} strokeWidth={1.8} /></span>
      <span>TRACE</span>
    </a>
  )
}
