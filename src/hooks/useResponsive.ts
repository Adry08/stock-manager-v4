// src/hooks/useResponsive.ts
'use client'

import { useState, useEffect } from 'react'

type Breakpoint = 'mobile' | 'tablet' | 'desktop' | 'large'

interface ResponsiveInfo {
  breakpoint: Breakpoint
  isMobile: boolean
  isTablet: boolean
  isDesktop: boolean
  isLarge: boolean
  isTouch: boolean
  orientation: 'portrait' | 'landscape'
  screenWidth: number
  screenHeight: number
}

export function useResponsive(): ResponsiveInfo {
  const [info, setInfo] = useState<ResponsiveInfo>({
    breakpoint: 'desktop',
    isMobile: false,
    isTablet: false,
    isDesktop: true,
    isLarge: false,
    isTouch: false,
    orientation: 'landscape',
    screenWidth: 1920,
    screenHeight: 1080,
  })

  useEffect(() => {
    const checkResponsive = () => {
      const width = window.innerWidth
      const height = window.innerHeight
      const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0

      let breakpoint: Breakpoint = 'desktop'
      let isMobile = false
      let isTablet = false
      let isDesktop = false
      let isLarge = false

      if (width < 640) {
        breakpoint = 'mobile'
        isMobile = true
      } else if (width < 1024) {
        breakpoint = 'tablet'
        isTablet = true
      } else if (width < 1440) {
        breakpoint = 'desktop'
        isDesktop = true
      } else {
        breakpoint = 'large'
        isLarge = true
        isDesktop = true
      }

      const orientation = height > width ? 'portrait' : 'landscape'

      setInfo({
        breakpoint,
        isMobile,
        isTablet,
        isDesktop,
        isLarge,
        isTouch: isTouchDevice,
        orientation,
        screenWidth: width,
        screenHeight: height,
      })

      // Appliquer les classes CSS pour le responsive
      document.documentElement.classList.remove('is-mobile', 'is-tablet', 'is-desktop', 'is-touch', 'portrait', 'landscape')
      if (isMobile) document.documentElement.classList.add('is-mobile')
      if (isTablet) document.documentElement.classList.add('is-tablet')
      if (isDesktop) document.documentElement.classList.add('is-desktop')
      if (isTouchDevice) document.documentElement.classList.add('is-touch')
      document.documentElement.classList.add(orientation)
    }

    checkResponsive()
    window.addEventListener('resize', checkResponsive)
    window.addEventListener('orientationchange', checkResponsive)

    return () => {
      window.removeEventListener('resize', checkResponsive)
      window.removeEventListener('orientationchange', checkResponsive)
    }
  }, [])

  return info
}