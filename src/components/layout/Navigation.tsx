// src/components/layout/Navigation.tsx
'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { 
  LayoutDashboard, Package, ShoppingCart, Truck, 
  Settings, LogOut, User, Menu, X, History, TrendingUp, ChevronDown, MoreHorizontal
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useToast } from '@/components/ui/Toast'

// Pages principales (toujours visibles)
const mainNavigation = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Produits', href: '/products', icon: Package },
  { name: 'Commandes', href: '/orders', icon: ShoppingCart },
  { name: 'Livraisons', href: '/deliveries', icon: Truck },
  { name: 'Paramètres', href: '/settings', icon: Settings },
]

// Pages secondaires (dans le menu "Plus")
const secondaryNavigation = [
  { name: 'Approvisionnements', href: '/supplies', icon: TrendingUp },
  { name: 'Mouvements', href: '/movements', icon: History },
]

export function Navigation() {
  const { showToast } = useToast()
  const pathname = usePathname()
  const router = useRouter()
  const supabase = createClient()
  const [userName, setUserName] = useState<string | null>(null)
  const [userEmail, setUserEmail] = useState<string | null>(null)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [plusMenuOpen, setPlusMenuOpen] = useState(false)
  const plusMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        setUserEmail(user.email || null)
        const fullName = user.user_metadata?.full_name
        setUserName(fullName || user.email?.split('@')[0] || null)
      }
    }
    getUser()
  }, [supabase])

  // Fermer le menu Plus quand on clique dehors
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (plusMenuRef.current && !plusMenuRef.current.contains(event.target as Node)) {
        setPlusMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleSignOut = async () => {
    const { error } = await supabase.auth.signOut()
    if (error) {
      showToast({
        type: 'error',
        title: 'Erreur',
        message: 'Impossible de se déconnecter'
      })
    } else {
      showToast({
        type: 'success',
        title: 'Déconnexion réussie',
        message: 'À bientôt !'
      })
      router.push('/login')
    }
    setMobileMenuOpen(false)
  }

  // Vérifier si une page secondaire est active
  const isSecondaryActive = secondaryNavigation.some(item => pathname === item.href)

  return (
    <>
      {/* Desktop Navigation */}
      <nav className="bg-[var(--bg-secondary)] border-b border-[var(--border)] sticky top-0 z-50 hidden lg:block">
        <div className="container mx-auto px-6">
          <div className="flex justify-between items-center h-18">
            {/* Logo */}
            <Link href="/dashboard" className="flex items-center gap-3 shrink-0">
              <div className="bg-[var(--gradient-primary)] p-2 rounded-xl">
                <Package className="h-6 w-6 text-white" />
              </div>
              <span className="font-bold text-xl text-[var(--text-primary)]">
                StockManager
              </span>
            </Link>

            {/* Navigation principale */}
            <div className="flex items-center gap-1">
              {mainNavigation.map((item) => {
                const isActive = pathname === item.href
                const Icon = item.icon
                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    className={`
                      group relative flex items-center gap-2 px-4 py-2.5
                      text-sm font-medium rounded-xl transition-all duration-200
                      ${isActive 
                        ? 'text-[var(--primary)] bg-[var(--primary-light)]' 
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)]'
                      }
                    `}
                  >
                    <Icon className={`h-5 w-5 transition-transform duration-200 group-hover:scale-110 ${isActive ? 'text-[var(--primary)]' : ''}`} />
                    <span className="hidden xl:inline">{item.name}</span>
                    {isActive && (
                      <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 w-8 h-0.5 bg-[var(--primary)] rounded-full" />
                    )}
                  </Link>
                )
              })}

              {/* Menu "Plus" pour les pages secondaires */}
              <div className="relative" ref={plusMenuRef}>
                <button
                  onClick={() => setPlusMenuOpen(!plusMenuOpen)}
                  className={`
                    group relative flex items-center gap-2 px-4 py-2.5
                    text-sm font-medium rounded-xl transition-all duration-200
                    ${isSecondaryActive 
                      ? 'text-[var(--primary)] bg-[var(--primary-light)]' 
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)]'
                    }
                  `}
                >
                  <MoreHorizontal className={`h-5 w-5 transition-transform duration-200 group-hover:scale-110 ${isSecondaryActive ? 'text-[var(--primary)]' : ''}`} />
                  <span className="hidden xl:inline">Plus</span>
                  <ChevronDown className={`h-3 w-3 transition-transform duration-200 ${plusMenuOpen ? 'rotate-180' : ''}`} />
                  {isSecondaryActive && (
                    <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 w-8 h-0.5 bg-[var(--primary)] rounded-full" />
                  )}
                </button>

                {/* Dropdown du menu Plus */}
                {plusMenuOpen && (
                  <div className="absolute top-full right-0 mt-2 w-56 bg-[var(--bg-secondary)] rounded-xl shadow-lg border border-[var(--border)] overflow-hidden z-50 animate-fade-in-up">
                    {secondaryNavigation.map((item) => {
                      const isActive = pathname === item.href
                      const Icon = item.icon
                      return (
                        <Link
                          key={item.name}
                          href={item.href}
                          onClick={() => setPlusMenuOpen(false)}
                          className={`
                            flex items-center gap-3 px-4 py-3 transition-all duration-200
                            ${isActive 
                              ? 'bg-[var(--primary-light)] text-[var(--primary)]' 
                              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)] hover:pl-5'
                            }
                          `}
                        >
                          <Icon className="h-4 w-4" />
                          <span className="text-sm font-medium">{item.name}</span>
                          {isActive && (
                            <div className="ml-auto w-1.5 h-1.5 rounded-full bg-[var(--primary)]" />
                          )}
                        </Link>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* User Info + Déconnexion */}
            <div className="flex items-center gap-3">
              {userName && (
                <div className="flex items-center gap-2 bg-[var(--bg-tertiary)] px-3 py-2 rounded-xl">
                  <div className="w-8 h-8 rounded-full bg-[var(--gradient-primary)] flex items-center justify-center">
                    <User className="h-4 w-4 text-white" />
                  </div>
                  <span className="hidden xl:inline font-medium text-[var(--text-primary)]">
                    {userName}
                  </span>
                </div>
              )}
              <button
                onClick={handleSignOut}
                className={`
                  flex items-center gap-2 px-3 py-2 rounded-xl
                  text-sm font-medium transition-all duration-200
                  text-[var(--text-secondary)] hover:text-[var(--error)] 
                  hover:bg-[var(--error-light)]
                `}
              >
                <LogOut className="h-5 w-5" />
                <span className="hidden xl:inline">Déconnexion</span>
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* Mobile Header - Avec safe zone */}
<nav className="bg-[var(--bg-secondary)] border-b border-[var(--border)] sticky top-0 z-50 lg:hidden safe-top">
  <div className="px-4 py-3 flex justify-between items-center">
    <Link href="/dashboard" className="flex items-center gap-2">
      <div className="bg-[var(--gradient-primary)] p-1.5 rounded-lg">
        <Package className="h-5 w-5 text-white" />
      </div>
      <span className="font-bold text-lg text-[var(--text-primary)]">StockManager</span>
    </Link>
    <button
      onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
      className="p-2 rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] transition-colors"
    >
      {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
    </button>
  </div>
</nav>
      

      {/* Mobile Menu Overlay - Version plus douce */}
      {mobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-black/30 backdrop-blur-sm z-40 lg:hidden transition-all duration-300"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div 
            className="absolute top-0 right-0 bottom-0 w-80 bg-[var(--bg-secondary)] shadow-2xl animate-slide-in-right"
            onClick={e => e.stopPropagation()}
          >
            <div className="p-4 space-y-2 overflow-y-auto h-full">
              {/* En-tête du menu avec bouton fermer */}
              <div className="flex justify-end mb-2">
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] transition-colors"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              
              {userName && (
                <div className="flex items-center gap-3 px-4 py-4 mb-4 bg-[var(--bg-tertiary)] rounded-2xl">
                  <div className="w-12 h-12 rounded-full bg-[var(--gradient-primary)] flex items-center justify-center">
                    <User className="h-6 w-6 text-white" />
                  </div>
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">{userName}</p>
                    <p className="text-xs text-[var(--text-secondary)]">{userEmail}</p>
                  </div>
                </div>
              )}
              
              {/* Toutes les pages dans le menu mobile */}
              {[...mainNavigation, ...secondaryNavigation].map((item) => {
                const isActive = pathname === item.href
                const Icon = item.icon
                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${
                      isActive
                        ? 'bg-[var(--primary-light)] text-[var(--primary)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] hover:translate-x-1'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    <span className="font-medium">{item.name}</span>
                    {isActive && (
                      <div className="ml-auto w-1.5 h-1.5 rounded-full bg-[var(--primary)]" />
                    )}
                  </Link>
                )
              })}
              <div className="pt-4 mt-4 border-t border-[var(--border)]">
                <button
                  onClick={handleSignOut}
                  className="w-full flex items-center gap-3 px-4 py-3 text-[var(--error)] hover:bg-[var(--error-light)] rounded-xl transition-all duration-200 hover:translate-x-1"
                >
                  <LogOut className="h-5 w-5" />
                  <span className="font-medium">Déconnexion</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}