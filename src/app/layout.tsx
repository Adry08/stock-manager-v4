// src/app/layout.tsx
import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import '@/styles/themes.css'
import { ThemeProvider } from '@/hooks/useTheme'
import { ToastProvider } from '@/components/ui/Toast'
import { OfflineDetector } from '@/components/ui/OfflineDetector'

const inter = Inter({ 
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
})

export const metadata: Metadata = {
  title: {
    default: 'Stock Manager',
    template: '%s | Stock Manager',
  },
  description: 'Application professionnelle de gestion de stock',
  keywords: ['stock', 'inventaire', 'gestion', 'produits', 'commandes'],
  authors: [{ name: 'Stock Manager Team' }],
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Stock Manager',
  },
  formatDetection: {
    telephone: false,
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: true,
  themeColor: '#0066FF',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="fr" suppressHydrationWarning>
      <body className={`${inter.className} ${inter.variable}`} suppressHydrationWarning>
        <ThemeProvider>
          <ToastProvider>
            <OfflineDetector />
            {children}
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}