import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Add Your Game',
  description: 'Run pickup or drop-in volleyball in Toronto? List it on VolleyMaps for free and players will find it on the map.',
  alternates: { canonical: '/add-your-game' },
}

export default function AddYourGameLayout({ children }: { children: React.ReactNode }) {
  return children
}
