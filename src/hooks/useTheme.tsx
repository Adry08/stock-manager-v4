// src/hooks/useTheme.ts
'use client'

import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react'

export type ThemeType = 'ocean' | 'sunset' | 'galaxy' | 'mint' | 'royal' | 'chameleon'

interface ThemeContextValue {
  theme: ThemeType
  setTheme: (theme: ThemeType) => void
  availableThemes: { id: ThemeType; name: string }[]
}

const availableThemes = [
  { id: 'ocean' as const, name: 'Océan' },
  { id: 'sunset' as const, name: 'Crépuscule' },
  { id: 'galaxy' as const, name: 'Galaxie' },
  { id: 'mint' as const, name: 'Menthe' },
  { id: 'royal' as const, name: 'Royal' },
  { id: 'chameleon' as const, name: 'Caméléon' },
]

const ThemeContext = createContext<ThemeContextValue | null>(null)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeType>('ocean')
  const [isMounted, setIsMounted] = useState(false)

  useEffect(() => {
    setIsMounted(true)
    const saved = localStorage.getItem('app-theme') as ThemeType
    const isValidTheme = saved && availableThemes.some(t => t.id === saved)
    const initialTheme = isValidTheme ? saved : 'ocean'
    
    setThemeState(initialTheme)
    document.documentElement.setAttribute('data-theme', initialTheme)
  }, [])

  const setTheme = useCallback((newTheme: ThemeType) => {
    setThemeState(newTheme)
    localStorage.setItem('app-theme', newTheme)
    document.documentElement.setAttribute('data-theme', newTheme)
  }, [])

  if (!isMounted) {
    return null
  }

  return (
    <ThemeContext.Provider value={{ theme, setTheme, availableThemes }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider')
  }
  return context
}