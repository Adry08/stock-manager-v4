// src/components/ui/OfflineDetector.tsx
'use client'

import { useEffect, useState } from 'react'
import { useToast } from './Toast'
import { WifiOff } from 'lucide-react'

export function OfflineDetector() {
  const { showToast } = useToast()
  const [isOnline, setIsOnline] = useState(true)
  const [toastShown, setToastShown] = useState(false)

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true)
      setToastShown(false)
      showToast({
        type: 'success',
        title: 'Connexion rétablie',
        message: 'Vous êtes de nouveau connecté à internet',
        duration: 3000
      })
    }

    const handleOffline = () => {
      setIsOnline(false)
      if (!toastShown) {
        setToastShown(true)
        showToast({
          type: 'warning',
          title: '⚠️ Connexion perdue',
          message: 'Vérifiez votre connexion internet',
          duration: 5000
        })
      }
    }

    // Vérifier l'état initial
    setIsOnline(navigator.onLine)
    if (!navigator.onLine) {
      handleOffline()
    }

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [showToast, toastShown])

  if (!isOnline) {
    return (
      <div className="fixed top-0 left-0 right-0 z-50 bg-red-500 text-white px-4 py-2 text-center text-sm font-medium flex items-center justify-center gap-2">
        <WifiOff className="h-4 w-4" />
        <span>⚠️ Pas de connexion internet - Vérifiez votre réseau</span>
      </div>
    )
  }

  return null
}