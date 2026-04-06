// src/app/(app)/settings/page.tsx
'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { User, Bell, Shield, Save, Palette, LogOut } from 'lucide-react'
import { useToast } from '@/components/ui/Toast'
import { ThemeSwitcher } from '@/components/ui/ThemeSwitcher'
import { useResponsive } from '@/hooks/useResponsive'

interface UserProfile {
  email: string
  user_metadata?: {
    full_name?: string
  }
}

export default function SettingsPage() {
  const { showToast } = useToast()
  useResponsive()
  const [user, setUser] = useState<UserProfile | null>(null)
  const [fullName, setFullName] = useState('')
  const [alertThreshold, setAlertThreshold] = useState(5)
  const [loading, setLoading] = useState(false)
  const supabase = createClient()

  const fetchUser = useCallback(async () => {
    const { data: { user: currentUser } } = await supabase.auth.getUser()
    if (currentUser && currentUser.email) {
      const userProfile: UserProfile = {
        email: currentUser.email,
        user_metadata: currentUser.user_metadata
      }
      setUser(userProfile)
      setFullName(currentUser.user_metadata?.full_name || '')
    }
  }, [supabase])

  useEffect(() => {
    fetchUser()
    loadSettings()
  }, [fetchUser])

  const loadSettings = () => {
    const savedThreshold = localStorage.getItem('stock_alert_threshold')
    if (savedThreshold) {
      setAlertThreshold(parseInt(savedThreshold))
    }
  }

  const updateProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      const { error } = await supabase.auth.updateUser({
        data: { full_name: fullName }
      })

      if (error) throw error

      showToast({
        type: 'success',
        title: 'Profil mis à jour',
        message: 'Vos informations ont été sauvegardées avec succès'
      })
      
      fetchUser()
    } catch (error) {
      showToast({
        type: 'error',
        title: 'Erreur',
        message: error instanceof Error ? error.message : 'Impossible de mettre à jour le profil'
      })
    } finally {
      setLoading(false)
    }
  }

  const saveAlertThreshold = () => {
    localStorage.setItem('stock_alert_threshold', alertThreshold.toString())
    
    showToast({
      type: 'success',
      title: 'Seuil sauvegardé',
      message: `Alerte stock bas déclenchée à ${alertThreshold} unité(s)`
    })
  }

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    showToast({
      type: 'info',
      title: 'Déconnexion',
      message: 'Vous avez été déconnecté avec succès'
    })
    window.location.href = '/login'
  }

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="p-2 md:p-3 rounded-xl bg-[var(--primary-light)]">
          <User className="h-5 w-5 md:h-6 md:w-6 text-[var(--primary)]" />
        </div>
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-[var(--text-primary)]">Paramètres</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Gérez vos préférences et configurations
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6">
        {/* Theme Settings */}
        <div className="lg:col-span-2">
          <div className="bg-[var(--bg-secondary)] rounded-2xl border border-[var(--border)] shadow-[var(--shadow)] overflow-hidden">
            <div className="px-4 md:px-6 py-4 border-b border-[var(--border)] flex items-center gap-2">
              <div className="p-2 rounded-lg bg-gradient-to-br from-purple-500 to-pink-500">
                <Palette className="h-4 w-4 md:h-5 md:w-5 text-white" />
              </div>
              <h2 className="text-base md:text-lg font-semibold text-[var(--text-primary)]">Thèmes & Apparence</h2>
            </div>
            <div className="p-4 md:p-6">
              <ThemeSwitcher />
            </div>
          </div>
        </div>

        {/* Profile Settings */}
        <div className="bg-[var(--bg-secondary)] rounded-2xl border border-[var(--border)] shadow-[var(--shadow)] overflow-hidden">
          <div className="px-4 md:px-6 py-4 border-b border-[var(--border)] flex items-center gap-2">
            <div className="p-2 rounded-lg bg-[var(--primary-light)]">
              <User className="h-4 w-4 md:h-5 md:w-5 text-[var(--primary)]" />
            </div>
            <h2 className="text-base md:text-lg font-semibold text-[var(--text-primary)]">Informations personnelles</h2>
          </div>
          <form onSubmit={updateProfile} className="p-4 md:p-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
                Email
              </label>
              <input
                type="email"
                value={user?.email || ''}
                disabled
                className="w-full px-3 py-2 border border-[var(--border)] rounded-xl bg-[var(--bg-tertiary)] text-[var(--text-muted)] cursor-not-allowed"
              />
              <p className="text-xs text-[var(--text-muted)] mt-1">
                L&apos;email ne peut pas être modifié
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
                Nom complet
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3 py-2 border border-[var(--border)] rounded-xl bg-[var(--bg-secondary)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)] transition-all"
                placeholder="Entrez votre nom complet"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[var(--primary)] text-white px-4 py-2.5 rounded-xl hover:bg-[var(--primary-hover)] disabled:opacity-50 transition-all flex items-center justify-center gap-2"
            >
              <Save className="h-4 w-4" />
              {loading ? 'Sauvegarde...' : 'Mettre à jour'}
            </button>
          </form>
        </div>

        {/* Alert Settings */}
        <div className="bg-[var(--bg-secondary)] rounded-2xl border border-[var(--border)] shadow-[var(--shadow)] overflow-hidden">
          <div className="px-4 md:px-6 py-4 border-b border-[var(--border)] flex items-center gap-2">
            <div className="p-2 rounded-lg bg-[var(--warning-light)]">
              <Bell className="h-4 w-4 md:h-5 md:w-5 text-[var(--warning)]" />
            </div>
            <h2 className="text-base md:text-lg font-semibold text-[var(--text-primary)]">Alertes stock</h2>
          </div>
          <div className="p-4 md:p-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-[var(--text-primary)] mb-1.5">
                Seuil d&apos;alerte stock bas
              </label>
              <input
                type="number"
                min="0"
                value={alertThreshold}
                onChange={(e) => setAlertThreshold(parseInt(e.target.value) || 0)}
                className="w-full px-3 py-2 border border-[var(--border)] rounded-xl bg-[var(--bg-secondary)] text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)] transition-all"
              />
              <p className="text-sm text-[var(--text-secondary)] mt-2">
                Les produits avec un stock inférieur ou égal à ce nombre déclencheront une alerte
              </p>
            </div>

            <button
              onClick={saveAlertThreshold}
              className="w-full bg-[var(--primary)] text-white px-4 py-2.5 rounded-xl hover:bg-[var(--primary-hover)] transition-all flex items-center justify-center gap-2"
            >
              <Save className="h-4 w-4" />
              Sauvegarder le seuil
            </button>
          </div>
        </div>

        {/* Security */}
        <div className="bg-[var(--bg-secondary)] rounded-2xl border border-[var(--border)] shadow-[var(--shadow)] overflow-hidden">
          <div className="px-4 md:px-6 py-4 border-b border-[var(--border)] flex items-center gap-2">
            <div className="p-2 rounded-lg bg-[var(--error-light)]">
              <Shield className="h-4 w-4 md:h-5 md:w-5 text-[var(--error)]" />
            </div>
            <h2 className="text-base md:text-lg font-semibold text-[var(--text-primary)]">Sécurité</h2>
          </div>
          <div className="p-4 md:p-6">
            <button
              onClick={handleSignOut}
              className="w-full md:w-auto bg-[var(--error)] text-white px-4 py-2.5 rounded-xl hover:bg-[var(--error)]/80 transition-all flex items-center justify-center gap-2"
            >
              <LogOut className="h-4 w-4" />
              Se déconnecter
            </button>
            <p className="text-xs text-[var(--text-muted)] mt-3">
              Vous serez redirigé vers la page de connexion après déconnexion
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}