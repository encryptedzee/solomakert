import { useState, type FormEvent } from 'react'
import { useDialogAccessibility } from '../hooks/useDialogAccessibility'
import { Home, X } from 'lucide-react'
import type { HouseholdPreferences, HouseholdProfile } from '../lib/useShopperAccount'

type Props = {
  initialHousehold: HouseholdProfile | null
  initialPreferences: HouseholdPreferences | null
  onClose?: () => void
  onSave: (input: {
    display_name: string
    household_size: number
    city: string
    region: string
    budget_target: number | null
    dietary_preferences: string[]
  }) => Promise<void>
}
const diets = ['Vegetarian', 'Halal', 'No pork', 'Dairy-free', 'Gluten-free']

export default function HouseholdDialog({ initialHousehold, initialPreferences, onClose, onSave }: Props) {
  const dialogRef = useDialogAccessibility<HTMLElement>(true)
  const [name, setName] = useState(initialHousehold?.display_name || 'My household')
  const [size, setSize] = useState(initialHousehold?.household_size ?? 2)
  const [city, setCity] = useState(initialHousehold?.city ?? 'Dar es Salaam')
  const [region, setRegion] = useState(initialHousehold?.region ?? 'Dar es Salaam Region')
  const [budget, setBudget] = useState(initialPreferences?.budget_target == null ? '' : String(initialPreferences.budget_target))
  const [selected, setSelected] = useState<string[]>(initialPreferences?.dietary_preferences ?? [])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await onSave({
        display_name: name.trim(),
        household_size: size,
        city,
        region,
        budget_target: budget.trim() ? Number(budget) : null,
        dietary_preferences: selected,
      })
      onClose?.()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save household details.')
    } finally {
      setBusy(false)
    }
  }

  return <div className="account-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose?.() }}>
    <section ref={dialogRef} className="account-dialog household-dialog" role="dialog" aria-modal="true" aria-labelledby="household-title">
      {onClose && <button className="account-close" onClick={onClose} aria-label="Close"><X size={18}/></button>}
      <span className="account-icon"><Home size={20}/></span>
      <p className="eyebrow">A FEW DETAILS, BETTER BASKETS</p>
      <h2 id="household-title">Who are we shopping for?</h2>
      <p className="account-intro">These details help shape quantities and recommendations. You can change them later.</p>
      <form className="account-form" onSubmit={submit}>
        <label>Household name<input value={name} onChange={event => setName(event.target.value)} required maxLength={60}/></label>
        <label>People in your household<select value={size} onChange={event => setSize(Number(event.target.value))}>{[1,2,3,4,5,6,7,8,9,10].map(n => <option key={n} value={n}>{n} {n === 1 ? 'person' : 'people'}</option>)}</select></label>
        <label>City or town<input value={city} onChange={event => setCity(event.target.value)} placeholder="e.g. Dar es Salaam"/></label>
        <label>Region<input value={region} onChange={event => setRegion(event.target.value)} placeholder="e.g. Dar es Salaam Region"/></label>
        <label>Typical grocery budget (TZS, optional)<input type="number" min="0" step="1000" value={budget} onChange={event => setBudget(event.target.value)} placeholder="e.g. 150000"/></label>
        <div className="diet-options"><span>Food preferences (optional)</span><div>{diets.map(d => <button type="button" key={d} aria-pressed={selected.includes(d)} className={selected.includes(d) ? 'chosen' : ''} onClick={() => setSelected(old => old.includes(d) ? old.filter(x => x !== d) : [...old, d])}>{d}</button>)}</div></div>
        {error && <p className="account-error" role="alert">{error}</p>}
        <button className="account-submit" disabled={busy}>{busy ? 'Saving household…' : 'Save household'}</button>
      </form>
    </section>
  </div>
}
