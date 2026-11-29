'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ArrowRight, Fingerprint, LoaderCircle } from 'lucide-react'
import { authClient } from '@/lib/auth/client'

export function AuthForm({ mode }: { mode: 'sign-in' | 'sign-up' }) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const isSignUp = mode === 'sign-up'

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError('')
    const formData = new FormData(event.currentTarget)
    const email = String(formData.get('email') ?? '').trim()
    const password = String(formData.get('password') ?? '')

    try {
      const result = isSignUp
        ? await authClient.signUp.email({
            email,
            password,
            name: String(formData.get('name') ?? '').trim(),
          })
        : await authClient.signIn.email({ email, password })

      if (result.error) {
        setError('We could not verify those details. Check them and try again.')
        return
      }
      router.replace('/console')
      router.refresh()
    } catch {
      setError('Sign-in is temporarily unavailable. Please try again in a moment.')
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-topline">
        <a className="brand-lockup" href="/" aria-label="TRACE home">
          <span className="brand-mark"><Fingerprint size={19} strokeWidth={1.8} /></span>
          <span>TRACE</span>
        </a>
        <a className="back-link" href="/"><ArrowLeft size={15} /> Back to overview</a>
      </div>
      <section className="auth-card" aria-labelledby="auth-title">
        <div className="auth-symbol"><Fingerprint size={22} /></div>
        <p className="eyebrow">SECURE RESEARCH WORKSPACE</p>
        <h1 id="auth-title">{isSignUp ? 'Create your workspace' : 'Welcome back'}</h1>
        <p className="auth-copy">
          {isSignUp
            ? 'Your research stays private, organized, and ready when you are.'
            : 'Pick up where your investigation left off.'}
        </p>
        <form className="auth-form" onSubmit={handleSubmit}>
          {isSignUp && (
            <label className="field-label">
              Your name
              <input autoComplete="name" name="name" placeholder="Alex Morgan" required />
            </label>
          )}
          <label className="field-label">
            Email address
            <input autoComplete="email" name="email" placeholder="you@domain.com" type="email" required />
          </label>
          <label className="field-label">
            Password
            <input autoComplete={isSignUp ? 'new-password' : 'current-password'} minLength={8} name="password" placeholder="At least 8 characters" type="password" required />
          </label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button-primary auth-submit" disabled={pending} type="submit">
            {pending ? <LoaderCircle className="spin" size={16} /> : null}
            {pending ? 'Securing session…' : isSignUp ? 'Create account' : 'Sign in'}
            {!pending && <ArrowRight size={16} />}
          </button>
        </form>
        <p className="auth-switch">
          {isSignUp ? 'Already have an account?' : 'New to TRACE?'}{' '}
          <a href={isSignUp ? '/auth/sign-in' : '/auth/sign-up'}>{isSignUp ? 'Sign in' : 'Create an account'}</a>
        </p>
        <div className="auth-footnote"><span className="status-dot" /> Protected by managed Neon Auth</div>
      </section>
    </main>
  )
}
