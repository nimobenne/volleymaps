import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'What VolleyMaps collects, why, how long it is kept, and how to ask for your information to be removed.',
  alternates: { canonical: '/privacy' },
}

export default function PrivacyPage() {
  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-8 transition-colors"
      >
        <ArrowLeft className="h-4 w-4" /> Back to map
      </Link>

      <div className="h-1 w-10 rounded-full mb-4" style={{ backgroundColor: 'oklch(0.82 0.17 75)' }} />
      <h1 className="font-display font-bold text-3xl mb-2">Privacy policy</h1>
      <p className="text-sm text-muted-foreground mb-8">Last updated: December 2026</p>

      <div className="prose prose-sm prose-invert max-w-none flex flex-col gap-6 text-sm leading-relaxed text-foreground/90">

        <section className="flex flex-col gap-2">
          <h2 className="font-display font-bold text-lg text-foreground">Who we are</h2>
          <p>VolleyMaps is a free, community-run directory of volleyball pickup games and sessions in Toronto, Canada. It is operated by Nimo Benne. Questions? Email <a href="mailto:nimobenne@gmail.com" className="text-primary hover:underline">nimobenne@gmail.com</a>.</p>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="font-display font-bold text-lg text-foreground">What we collect</h2>
          <p>We collect personal information when you submit a venue or session through the <strong>Add Your Game</strong> form, or when you sign up for the newsletter. This includes:</p>
          <ul className="list-disc list-inside flex flex-col gap-1 pl-2">
            <li>Your name</li>
            <li>Your email address</li>
            <li>Venue details you provide (location name, address, schedule)</li>
            <li>Your email address if you sign up for the newsletter</li>
          </ul>
          <p>We do not collect personal information from people who simply browse the map. We use no tracking pixels or advertising cookies. We use first-party, cookieless counts of page and game views, contact clicks, and directions clicks. These counts do not include IP addresses, and the random per-tab identifier is not tied to a person. We also use Vercel Web Analytics for aggregate traffic numbers; it does not use cookies or identify individual visitors. When you open the map, it loads tiles from OpenFreeMap, which receives your IP address and the tile requests needed to display the map. See <a href="https://openfreemap.org/privacy/" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">OpenFreeMap&apos;s privacy policy</a>.</p>
          <p>If you tap &quot;Going&quot; on a session, your browser generates a random token not linked to your name or email. The count excludes records older than 24 hours. Old records for that session are physically deleted when someone later submits another RSVP for it.</p>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="font-display font-bold text-lg text-foreground">Why we collect it</h2>
          <p>Your name and email are used to review your submission and follow up if we have questions. If you sign up for the newsletter, your email is used to send weekly updates. We do not sell or share these email addresses for marketing.</p>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="font-display font-bold text-lg text-foreground">How we store it</h2>
          <p>Submission data is stored in a Neon PostgreSQL database hosted on servers in the United States. Neon acts as a data processor on our behalf and does not access your data for its own purposes. See <a href="https://neon.com/privacy-policy" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Neon&apos;s Privacy Policy</a> for details.</p>
          <p>We retain submission records for a maximum of 12 months from the date of submission, after which personal data is deleted.</p>
          <p>Newsletter addresses remain stored until you ask us to remove them. To request deletion of a submission or newsletter address, email <a href="mailto:nimobenne@gmail.com" className="text-primary hover:underline">nimobenne@gmail.com</a>.</p>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="font-display font-bold text-lg text-foreground">Cookies</h2>
          <p>This site sets two cookies, both only for site administrators after login: <code className="bg-muted px-1 rounded text-xs">admin_session</code> keeps them signed in for 30 days, and <code className="bg-muted px-1 rounded text-xs">vm_owner</code> keeps their own visits out of our counts for 400 days. Regular visitors get no cookies.</p>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="font-display font-bold text-lg text-foreground">Your rights (PIPEDA)</h2>
          <p>Under Canada&apos;s Personal Information Protection and Electronic Documents Act (PIPEDA), you have the right to:</p>
          <ul className="list-disc list-inside flex flex-col gap-1 pl-2">
            <li>Access the personal information we hold about you</li>
            <li>Correct inaccurate information</li>
            <li>Request deletion of your personal information</li>
          </ul>
          <p>To exercise any of these rights, email <a href="mailto:nimobenne@gmail.com" className="text-primary hover:underline">nimobenne@gmail.com</a>. We will respond within 30 days.</p>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="font-display font-bold text-lg text-foreground">Changes to this policy</h2>
          <p>We may update this policy from time to time. The &quot;last updated&quot; date at the top will reflect any changes. Continued use of VolleyMaps constitutes acceptance of the updated policy.</p>
        </section>

      </div>
    </div>
  )
}
