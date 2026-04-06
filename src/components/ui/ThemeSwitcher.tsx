// src/components/ui/ThemeSwitcher.tsx
'use client'

import { useTheme } from '@/hooks/useTheme'
import { Palette, Sun, Moon, Leaf, Crown, Sparkles, Check } from 'lucide-react'

interface Theme {
  id: 'ocean' | 'sunset' | 'galaxy' | 'mint' | 'royal' | 'chameleon'
  name: string
  description: string
  icon: React.ComponentType<{ className?: string }>
  color: string
  bgColor: string
}

const themes: Theme[] = [
  { 
    id: 'ocean', 
    name: 'Océan', 
    description: 'Bleu apaisant (clair)', 
    icon: Sun, 
    color: 'from-blue-500 to-blue-600', 
    bgColor: 'bg-blue-50 dark:bg-blue-950' 
  },
  { 
    id: 'sunset', 
    name: 'Crépuscule', 
    description: 'Chaud et énergique (clair)', 
    icon: Sparkles, 
    color: 'from-orange-500 to-red-500', 
    bgColor: 'bg-orange-50 dark:bg-orange-950' 
  },
  { 
    id: 'galaxy', 
    name: 'Galaxie', 
    description: 'Sombre et mystérieux (dark)', 
    icon: Moon, 
    color: 'from-purple-500 to-pink-500', 
    bgColor: 'bg-purple-50 dark:bg-purple-950' 
  },
  { 
    id: 'mint', 
    name: 'Menthe', 
    description: 'Frais et naturel (clair)', 
    icon: Leaf, 
    color: 'from-emerald-500 to-teal-500', 
    bgColor: 'bg-emerald-50 dark:bg-emerald-950' 
  },
  { 
    id: 'royal', 
    name: 'Royal', 
    description: 'Élégant et luxueux (clair)', 
    icon: Crown, 
    color: 'from-purple-600 to-rose-500', 
    bgColor: 'bg-purple-50 dark:bg-purple-950' 
  },
  { 
    id: 'chameleon', 
    name: 'Caméléon', 
    description: 'S\'adapte à la luminosité', 
    icon: Palette, 
    color: 'from-gray-500 to-gray-700', 
    bgColor: 'bg-gray-50 dark:bg-gray-950' 
  },
]

export function ThemeSwitcher() {
  const { theme, setTheme } = useTheme()

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-3 rounded-xl bg-gradient-to-br from-purple-500 to-pink-500">
          <Palette className="h-6 w-6 text-white" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-[var(--text-primary)]">Apparence</h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Personnalisez l&apos;apparence de l&apos;application
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {themes.map((t) => {
          const Icon = t.icon
          const isActive = theme === t.id
          const color = t.color
          const bgColor = t.bgColor

          return (
            <button
              key={t.id}
              onClick={() => setTheme(t.id)}
              className={`relative group p-4 rounded-2xl border-2 transition-all text-left ${
                isActive
                  ? 'border-[var(--primary)] bg-[var(--primary-light)]'
                  : 'border-[var(--border)] bg-[var(--bg-secondary)] hover:border-[var(--primary)]'
              }`}
            >
              <div className="flex items-start justify-between">
                <div className={`p-2 rounded-lg bg-gradient-to-r ${color} ${bgColor}`}>
                  <Icon className="h-5 w-5 text-white" />
                </div>
                {isActive && (
                  <div className="p-1 rounded-full bg-[var(--primary)]">
                    <Check className="h-3 w-3 text-white" />
                  </div>
                )}
              </div>
              <div className="mt-3">
                <h3 className="font-semibold text-[var(--text-primary)]">{t.name}</h3>
                <p className="text-xs text-[var(--text-secondary)] mt-1">{t.description}</p>
              </div>
              {isActive && (
                <div className="absolute inset-0 rounded-2xl ring-2 ring-[var(--primary)] ring-offset-2 pointer-events-none" />
              )}
            </button>
          )
        })}
      </div>

      {/* Aperçu en direct */}
      <div className="mt-6 p-4 rounded-xl bg-[var(--bg-tertiary)] border border-[var(--border)]">
        <p className="text-sm text-[var(--text-secondary)] mb-2">Aperçu en direct</p>
        <div className="flex gap-3 flex-wrap">
          <div className="px-3 py-1.5 rounded-lg bg-[var(--primary)] text-white text-xs">
            Primary
          </div>
          <div className="px-3 py-1.5 rounded-lg bg-[var(--secondary)] text-white text-xs">
            Secondary
          </div>
          <div className="px-3 py-1.5 rounded-lg bg-[var(--success)] text-white text-xs">
            Success
          </div>
          <div className="px-3 py-1.5 rounded-lg bg-[var(--warning)] text-white text-xs">
            Warning
          </div>
          <div className="px-3 py-1.5 rounded-lg bg-[var(--error)] text-white text-xs">
            Error
          </div>
        </div>
      </div>
    </div>
  )
}