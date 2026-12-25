'use client'

import { useState } from 'react'
import { ArrowLeft, CheckCircle } from 'lucide-react'
import Link from 'next/link'
import { submitGame } from './actions'

export default function AddYourGamePage() {
  const [submitted, setSubmitted] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    const form = e.currentTarget
    const data = new FormData(form)

    // Honeypot — bots fill this, humans don't
    if (data.get('website_url')) { setSubmitted(true); return }

    try {
      const result = await submitGame(data)
      if (result.error) { setError(result.error); return }
      setSubmitted(true)
    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  if (submitted) {
    return (
      <div role="status" className="max-w-lg mx-auto px-4 py-20 flex flex-col items-center text-center">
        <CheckCircle className="h-12 w-12 text-primary mb-4" />
        <h1 className="font-display font-bold text-2xl mb-2">Request received</h1>
        <p className="text-muted-foreground text-sm mb-6">
          We&apos;ll review your submission and add it to the map within a few days.
        </p>
        <Link href="/" className="inline-tap-target text-sm font-semibold text-primary hover:underline">
          ← Back to map
        </Link>
      </div>
    )
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-8">
      <Link
        href="/"
        className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-8 transition-colors md:min-h-5"
      >
        <ArrowLeft className="h-4 w-4" /> Back to map
      </Link>

      <div className="h-1 w-10 rounded-full mb-4" style={{ backgroundColor: 'oklch(0.82 0.17 75)' }} />
      <h1 className="font-display font-bold text-3xl mb-1">Add your game</h1>
      <p className="text-sm text-muted-foreground mb-8 leading-relaxed">
        Running a pickup session or drop-in? Get listed on VolleyMaps for free.
        We review all submissions before publishing.
      </p>

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        {/* Honeypot — hidden from humans, bots fill it */}
        <input type="text" name="website_url" tabIndex={-1} aria-hidden="true" className="hidden" />
        <Section title="Your info">
          <Field label="Name" name="name" autoComplete="name" required placeholder="Alex Smith" />
          <Field label="Email" name="email" type="email" autoComplete="email" required placeholder="you@example.com" />
        </Section>

        <Section title="Venue">
          <Field label="Location name" name="venue_name" autoComplete="organization" required placeholder="Woodbine Beach" />
          <Field label="Full address" name="address" autoComplete="street-address" required placeholder="1675 Lake Shore Blvd E, Toronto, ON" />
          <Field label="City" name="city" autoComplete="address-level2" required placeholder="Toronto" />
          <SelectField label="Type" name="type" required>
            <option value="">Select…</option>
            <option value="beach">Beach / sand</option>
            <option value="grass">Grass / outdoor</option>
            <option value="indoor">Indoor</option>
          </SelectField>
          <Field label="Website or social link" name="website" type="url" autoComplete="url" placeholder="https://…" />
        </Section>

        <Section title="Schedule">
          <TextareaField
            label="Schedule details"
            name="schedule"
            required
            placeholder="e.g. Every Saturday 10am–2pm, all levels welcome. Drop-in $5."
          />
          <Field label="Registration / contact link" name="contact_link" type="url" autoComplete="url" placeholder="https://…" />
        </Section>

        {error && (
          <p role="alert" className="text-sm text-destructive text-center">{error}</p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="bg-primary text-primary-foreground font-bold uppercase tracking-wide font-display text-base rounded-full py-3 hover:opacity-90 active:scale-95 transition-[opacity,transform] disabled:opacity-50"
        >
          {loading ? 'Submitting…' : 'Submit for review'}
        </button>
        <p className="-mt-4 text-center text-xs text-muted-foreground">
          We store submissions for review for up to 12 months. Email <a href="mailto:nimobenne@gmail.com" className="underline">us</a> to request removal.
        </p>
      </form>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-4 border border-border rounded-xl p-4">
      <legend className="text-xs font-bold uppercase tracking-widest text-muted-foreground px-1">{title}</legend>
      {children}
    </fieldset>
  )
}

function Field({ label, name, type = 'text', autoComplete, required = false, placeholder }: {
  label: string; name: string; type?: 'text' | 'email' | 'url'; autoComplete?: string; required?: boolean; placeholder?: string
}) {
  function normalizeUrl(event: React.FocusEvent<HTMLInputElement>) {
    const value = event.currentTarget.value.trim()
    if (!value) return
    event.currentTarget.value = /^[a-zA-Z][a-zA-Z\d+.-]*:/.test(value) ? value : `https://${value}`
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={name} className="text-sm font-medium">
        {label}{required && <span className="text-primary ml-0.5">*</span>}
      </label>
      <input
        id={name} name={name} type={type} autoComplete={autoComplete} required={required} placeholder={placeholder}
        onBlur={type === 'url' ? normalizeUrl : undefined}
        className="min-h-11 rounded-lg border border-border bg-muted px-3 py-2 text-base sm:text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-shadow"
      />
    </div>
  )
}

function SelectField({ label, name, required = false, children }: {
  label: string; name: string; required?: boolean; children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={name} className="text-sm font-medium">
        {label}{required && <span className="text-primary ml-0.5">*</span>}
      </label>
      <select
        id={name} name={name} required={required}
        className="min-h-11 rounded-lg border border-border bg-muted px-3 py-2 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-ring transition-shadow"
      >
        {children}
      </select>
    </div>
  )
}

function TextareaField({ label, name, required = false, placeholder }: {
  label: string; name: string; required?: boolean; placeholder?: string
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={name} className="text-sm font-medium">
        {label}{required && <span className="text-primary ml-0.5">*</span>}
      </label>
      <textarea
        id={name} name={name} required={required} rows={4} placeholder={placeholder}
        className="rounded-lg border border-border bg-muted px-3 py-2 text-base sm:text-sm placeholder:text-muted-foreground resize-none focus:outline-none focus:ring-2 focus:ring-ring transition-shadow"
      />
    </div>
  )
}
