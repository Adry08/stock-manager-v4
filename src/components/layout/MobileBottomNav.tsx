// src/components/layout/MobileBottomNav.tsx
'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LayoutDashboard, Package, Truck } from 'lucide-react'

const bottomNavItems = [
  
  { name: 'Produits', href: '/products', icon: Package },
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Livraisons', href: '/deliveries', icon: Truck },
]

export function MobileBottomNav() {
  const pathname = usePathname()

  return (
    <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 bg-[var(--bg-secondary)] rounded-full shadow-lg border border-[var(--border)] z-50 lg:hidden safe-bottom" style={{ width: 'auto', minWidth: '280px' }}>
      <div className="flex items-center justify-center gap-1 px-2 py-1.5">
        {bottomNavItems.map((item) => {
          const isActive = pathname === item.href
          const Icon = item.icon
          
          return (
            <Link
              key={item.name}
              href={item.href}
              className={`
                flex flex-col items-center justify-center
                py-2 px-5 rounded-full transition-all duration-200
                ${isActive 
                  ? 'text-[var(--primary)] bg-[var(--primary-light)] scale-105' 
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)]'
                }
              `}
            >
              <Icon className={`h-5 w-5 transition-transform duration-200 ${isActive ? 'scale-110' : ''}`} />
              <span className="text-[10px] mt-0.5 font-medium">{item.name}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}