import { useState, type FormEvent } from 'react'
import { useDialogAccessibility } from '../hooks/useDialogAccessibility'
import { X, LockKeyhole, Mail, UserRound } from 'lucide-react'

type Props = {
  onClose: () => void
  onSignIn: (email: string, password: string) => Promise<void>
  onSignUp: (email: string, password: string, name: string) => Promise<void>
}

export default function AccountDialog({ onClose, onSignIn, onSignUp }: Props) {
  const dialogRef = useDialogAccessibility<HTMLElement>(true)
  const [mode, setMode] = useState<'signin' | 'signup'>('signup')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true); setError(''); setMessage('')
    try {
      if (mode === 'signup') {
        await onSignUp(email, password, name)
        setMessage('Account request submitted. If email confirmation is enabled, check your inbox to verify your address before signing in.')
      } else {
        await onSignIn(email, password)
        onClose()
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return <div className="account-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
    <section ref={dialogRef} className="account-dialog" role="dialog" aria-modal="true" aria-labelledby="account-title">
      <button className="account-close" onClick={onClose} aria-label="Close account dialog"><X size={18}/></button>
      <span className="account-icon"><LockKeyhole size={20}/></span>
      <p className="eyebrow">YOUR SOLO BASKET ACCOUNT</p>
      <h2 id="account-title">{mode === 'signup' ? 'Make shopping feel more personal.' : 'Welcome back.'}</h2>
      <p className="account-intro">Save your household preferences and keep your basket available when you return.</p>
      <div className="account-switch">
        <button className={mode === 'signup' ? 'active' : ''} onClick={() => { setMode('signup'); setError(''); setMessage('') }}>Create account</button>
        <button className={mode === 'signin' ? 'active' : ''} onClick={() => { setMode('signin'); setError(''); setMessage('') }}>Sign in</button>
      </div>
      <form onSubmit={submit} className="account-form">
        {mode === 'signup' && <label>Your name<div><UserRound size={16}/><input required value={name} onChange={e => setName(e.target.value)} placeholder="How should we address you?"/></div></label>}
        <label>Email address<div><Mail size={16}/><input required type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com"/></div></label>
        <label>Password<div><LockKeyhole size={16}/><input required type="password" minLength={8} value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 8 characters"/></div></label>
        {error && <p className="account-error" role="alert">{error}</p>}
        {message && <p className="account-success" role="status">{message}</p>}
        <button className="account-submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'signup' ? 'Create my account' : 'Sign in securely'}</button>
      </form>
      <p className="account-privacy">Your account and household information are protected by database access policies.</p>
    </section>
  </div>
}
