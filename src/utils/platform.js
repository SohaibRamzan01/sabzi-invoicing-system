import { Capacitor } from '@capacitor/core'

/**
 * Detects if the app is currently running inside an installed standalone environment:
 * 1. Native Capacitor shell (Android / iOS)
 * 2. Standalone PWA mode (added to home screen)
 * 3. Android TWA / WebAPK wrapper
 */
export function isInstalledApp() {
  if (typeof window === 'undefined') return false
  try {
    // 1. Capacitor native shell (Android / iOS APK)
    if (Capacitor && typeof Capacitor.isNativePlatform === 'function' && Capacitor.isNativePlatform()) {
      return true
    }

    // 2. Standalone PWA display mode
    if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) {
      return true
    }

    // 3. iOS standalone mode
    if (window.navigator && window.navigator.standalone === true) {
      return true
    }

    // 4. Android TWA / referrer
    if (document.referrer && document.referrer.includes('android-app://')) {
      return true
    }
  } catch (err) {
    console.warn('Error detecting platform:', err)
  }
  return false
}
