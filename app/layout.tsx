import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: {
    default: 'TRACE — Open-source intelligence workspace',
    template: '%s · TRACE',
  },
  description:
    'Investigate public web sources with a clear evidence trail. TRACE brings link analysis, document discovery, claim review, and research notes into one secure workspace.',
  applicationName: 'TRACE',
  generator: 'Next.js',
  icons: { icon: '/icon.svg' },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'light',
  themeColor: '#f4f5f1',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
