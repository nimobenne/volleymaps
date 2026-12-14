import type { Metadata } from 'next'

// Admin is auth-gated; this keeps it out of search results without advertising
// its path in robots.txt.
export const metadata: Metadata = {
  title: 'Admin',
  robots: { index: false, follow: false },
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children
}
