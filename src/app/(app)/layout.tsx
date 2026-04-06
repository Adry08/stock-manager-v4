// src/app/(app)/layout.tsx
'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Navigation } from '@/components/layout/Navigation'
import { MobileBottomNav } from '@/components/layout/MobileBottomNav'
import { useResponsive } from '@/hooks/useResponsive'

export default function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const [isLoading, setIsLoading] = useState(true)
  const router = useRouter()
  const supabase = createClient()
  const { isMobile } = useResponsive()

  useEffect(() => {
    const checkUser = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push('/auth/login')
      }
      setIsLoading(false)
    }
    
    checkUser()
  }, [router, supabase])

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-primary)]">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[var(--primary)]"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[var(--bg-primary)]">
      {/* Navigation complète (desktop + mobile header + menu burger) */}
      <Navigation />
      
      {/* Contenu principal - avec padding bottom sur mobile pour éviter que la bottom nav cache le contenu */}
      <main className={`container mx-auto px-4 ${isMobile ? 'pt-4 pb-24' : 'py-8'}`}>
        {children}
      </main>
      
      {/* Bottom nav mobile (uniquement sur mobile) */}
      <MobileBottomNav />
    </div>
  )
}