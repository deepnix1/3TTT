'use client'

import React, { useState, useEffect } from 'react'
import { useAuth } from '@/lib/context/AuthContext'
import Toast from './Toast'
import { useRouter } from 'next/navigation'

interface AuthModalProps {
  isOpen: boolean
  onClose: () => void
  defaultMode?: 'login' | 'register'
}

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: any) => void
          renderButton: (element: HTMLElement, config: any) => void
          prompt: () => void
        }
      }
    }
  }
}

export default function AuthModal({ isOpen, onClose, defaultMode = 'login' }: AuthModalProps) {
  const { user, isAuthenticated, isLoading, googleLogin, completeOnboarding, needsOnboarding } = useAuth()
  const [showPrivateKey, setShowPrivateKey] = useState(false)
  const [privateKey, setPrivateKey] = useState<string | null>(null)
  const [publicKey, setPublicKey] = useState<string | null>(null)
  const [partyId, setPartyId] = useState<string | null>(null)
  const [authLoading, setAuthLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const router = useRouter()

  useEffect(() => {
    if (!isOpen) {
      setShowPrivateKey(false)
      setPrivateKey(null)
      setPublicKey(null)
      setPartyId(null)
      setError(null)
      setSuccess(null)
      setAuthLoading(false)
    }
  }, [isOpen])

  const hiddenGoogleBtnRef = React.useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (isOpen && !isLoading && !isAuthenticated && !showPrivateKey) {
      // Initialize Google Sign-In
      const initializeGoogleSignIn = () => {
        if (window.google) {
          window.google.accounts.id.initialize({
            client_id: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID!,
            callback: handleGoogleResponse,
            auto_select: false,
            ux_mode: 'popup', // force popup to avoid redirect/404
            allowed_parent_origins: ['http://localhost:3000', 'http://127.0.0.1:3000'],
          })

          if (hiddenGoogleBtnRef.current) {
            window.google.accounts.id.renderButton(hiddenGoogleBtnRef.current, {
              theme: 'outline',
              size: 'large',
              width: 400,
              text: 'continue_with',
            })
          }
        }
      }

      // Wait for Google script to load
      if (window.google) {
        initializeGoogleSignIn()
      } else {
        const interval = setInterval(() => {
          if (window.google) {
            initializeGoogleSignIn()
            clearInterval(interval)
          }
        }, 100)
        return () => clearInterval(interval)
      }
    }
  }, [isOpen, isLoading, isAuthenticated, showPrivateKey])

  useEffect(() => {
    if (isAuthenticated && needsOnboarding && !showPrivateKey && !authLoading) {
      handleOnboarding()
    } else if (isAuthenticated && !needsOnboarding && !authLoading && isOpen && !showPrivateKey) {
      setSuccess('Login successful!')
      setTimeout(() => {
        onClose()
        router.push('/dashboard')
      }, 1000)
    }
  }, [isAuthenticated, needsOnboarding, showPrivateKey, authLoading, isOpen])

  const handleGoogleResponse = async (response: any) => {
    if (response.credential) {
      console.log('ID TOKEN:', response.credential?.slice(0, 20), '...') // debug: show token start
      setAuthLoading(true)
      setError(null)
      try {
        await googleLogin(response.credential)
      } catch (err: any) {
        console.error('Google login failed', err?.response?.data || err)
        const msg =
          err?.response?.data?.error?.message ||
          err?.response?.data?.error?.code ||
          err?.message ||
          'Google login failed'
        setError(msg)
        setAuthLoading(false)
      }
    } else {
      console.error('Google response missing credential', response)
      setError('Google did not return a credential')
    }
  }

  const handleOnboarding = async () => {
    setAuthLoading(true)
    setError(null)
    try {
      const result = await completeOnboarding()
      setPrivateKey(result.privateKey)
      setPublicKey(result.publicKey)
      setPartyId(result.partyId)
      setShowPrivateKey(true)
      setSuccess('Account created! Please save your private key.')
    } catch (err: any) {
      setError(err.message || 'Onboarding failed')
    } finally {
      setAuthLoading(false)
    }
  }

  const handleCopyPrivateKey = () => {
    if (privateKey) {
      navigator.clipboard.writeText(privateKey)
      setSuccess('Private key copied to clipboard!')
    }
  }

  const handleDownloadPrivateKey = () => {
    if (privateKey) {
      const blob = new Blob([privateKey], { type: 'text/plain' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `uttt-private-key-${Date.now()}.txt`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      setSuccess('Private key downloaded!')
    }
  }

  const handleFinishRegistration = () => {
    setShowPrivateKey(false)
    setPrivateKey(null)
    setPublicKey(null)
    setPartyId(null)
    onClose()
    router.push('/dashboard')
  }

  if (!isOpen) return null

  return (
    <>
      {error && <Toast message={error} type="error" onClose={() => setError(null)} />}
      {success && <Toast message={success} type="success" onClose={() => setSuccess(null)} />}

      <div className="fixed inset-0 z-50 flex items-center justify-center" onClick={onClose}>
        <div className="relative flex h-screen w-full flex-col items-center justify-center bg-background-dark overflow-hidden" onClick={(e) => e.stopPropagation()}>
          {/* Background decorative elements */}
          <div className="absolute top-0 left-0 w-96 h-96 bg-electric-blue/20 rounded-full blur-3xl opacity-50 -translate-x-1/2 -translate-y-1/2"></div>
          <div className="absolute bottom-0 right-0 w-96 h-96 bg-neon-magenta/20 rounded-full blur-3xl opacity-50 translate-x-1/2 translate-y-1/2"></div>

          {/* Modal */}
          <div className="relative w-full max-w-md mx-4 p-8 bg-black/30 backdrop-blur-xl border border-white/10 rounded-xl shadow-2xl shadow-black/50">
            {showPrivateKey ? (
              /* Private Key Display - Same as original */
              <div className="flex flex-col items-center">
                <span className="material-symbols-outlined text-6xl text-yellow-500 mb-4">warning</span>
                <h1 className="text-white tracking-light text-[28px] font-bold leading-tight text-center pb-2">
                  Save Your Private Key
                </h1>
                <p className="text-slate-400 text-sm font-normal leading-normal pb-6 text-center">
                  This is your ONLY chance to save your private key. You'll need it to access your wallet.
                </p>

                <div className="w-full bg-black/40 border border-white/20 rounded-lg p-4 mb-4">
                  <p className="text-xs text-slate-400 mb-2">Private Key:</p>
                  <p className="text-white text-xs font-mono break-all">{privateKey}</p>
                </div>

                <div className="w-full bg-black/40 border border-white/20 rounded-lg p-4 mb-4">
                  <p className="text-xs text-slate-400 mb-2">Public Key:</p>
                  <p className="text-white text-xs font-mono break-all">{publicKey}</p>
                </div>

                <div className="w-full bg-black/40 border border-white/20 rounded-lg p-4 mb-4">
                  <p className="text-xs text-slate-400 mb-2">Party ID:</p>
                  <p className="text-white text-xs font-mono break-all">{partyId}</p>
                </div>

                <div className="flex w-full gap-3 mb-4">
                  <button
                    onClick={handleCopyPrivateKey}
                    className="flex-1 flex items-center justify-center gap-2 h-12 px-4 bg-white/5 text-white border border-white/10 rounded-lg hover:bg-white/10 transition-colors duration-300"
                  >
                    <span className="material-symbols-outlined text-xl">content_copy</span>
                    <span>Copy</span>
                  </button>
                  <button
                    onClick={handleDownloadPrivateKey}
                    className="flex-1 flex items-center justify-center gap-2 h-12 px-4 bg-white/5 text-white border border-white/10 rounded-lg hover:bg-white/10 transition-colors duration-300"
                  >
                    <span className="material-symbols-outlined text-xl">download</span>
                    <span>Download</span>
                  </button>
                </div>

                <button
                  onClick={handleFinishRegistration}
                  className="flex min-w-[84px] cursor-pointer items-center justify-center overflow-hidden rounded-lg h-12 px-5 bg-electric-blue text-background-dark text-base font-bold leading-normal tracking-[0.015em] w-full hover:opacity-90 transition-opacity duration-300 shadow-lg shadow-electric-blue/30"
                >
                  <span className="truncate">I've Saved My Key</span>
                </button>

                <p className="text-red-400 text-xs font-normal pt-4 text-center">
                  ⚠️ We cannot recover your private key if you lose it!
                </p>
              </div>
            ) : (
              /* Login Form - Original Design */
              <div className="flex flex-col items-center">
                {/* Header */}
                <h1 className="text-white tracking-light text-[32px] font-bold leading-tight text-center pb-2">
                  Welcome Back
                </h1>
                <p className="text-slate-400 text-base font-normal leading-normal pb-8 text-center">
                  Log in to continue your challenge.
                </p>

                {/* Social Logins */}
                <div className="flex w-full flex-col items-stretch gap-3">
                  {/* Hidden GIS button */}
                  <div ref={hiddenGoogleBtnRef} className="hidden" aria-hidden="true"></div>

                  {/* Custom Google button matching the provided design */}
                  <button
                    onClick={() => {
                      const btn = hiddenGoogleBtnRef.current?.querySelector('div[role=button]') as HTMLElement | null
                      if (btn) btn.click()
                    }}
                    disabled={authLoading}
                    className="group flex min-w-[84px] cursor-pointer items-center justify-center overflow-hidden rounded-lg h-12 px-5 bg-white/5 text-white text-base font-medium leading-normal tracking-[0.015em] w-full border border-white/10 hover:bg-white/10 transition-colors duration-300 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <img
                      alt="Google logo"
                      className="w-6 h-6 mr-3"
                      src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
                    />
                    <span className="truncate">Continue with Google</span>
                  </button>

                  {authLoading && (
                    <div className="flex items-center gap-2 text-white/60 justify-center">
                      <span className="material-symbols-outlined animate-spin">progress_activity</span>
                      <span>Signing in...</span>
                    </div>
                  )}
                </div>

                {/* Footer Link */}
                <p className="text-slate-500 text-sm font-normal leading-normal pt-8 text-center">
                  By continuing, you agree to our Terms of Service and Privacy Policy.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  )
}

import React, { useState, useEffect } from 'react'
import { useAuth } from '@/lib/context/AuthContext'
import Toast from './Toast'
import { useRouter } from 'next/navigation'

interface AuthModalProps {
  isOpen: boolean
  onClose: () => void
  defaultMode?: 'login' | 'register'
}

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: any) => void
          renderButton: (element: HTMLElement, config: any) => void
          prompt: () => void
        }
      }
    }
  }
}

export default function AuthModal({ isOpen, onClose, defaultMode = 'login' }: AuthModalProps) {
  const { user, isAuthenticated, isLoading, googleLogin, completeOnboarding, needsOnboarding } = useAuth()
  const [showPrivateKey, setShowPrivateKey] = useState(false)
  const [privateKey, setPrivateKey] = useState<string | null>(null)
  const [publicKey, setPublicKey] = useState<string | null>(null)
  const [partyId, setPartyId] = useState<string | null>(null)
  const [authLoading, setAuthLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const router = useRouter()

  useEffect(() => {
    if (!isOpen) {
      setShowPrivateKey(false)
      setPrivateKey(null)
      setPublicKey(null)
      setPartyId(null)
      setError(null)
      setSuccess(null)
      setAuthLoading(false)
    }
  }, [isOpen])

  const hiddenGoogleBtnRef = React.useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (isOpen && !isLoading && !isAuthenticated && !showPrivateKey) {
      // Initialize Google Sign-In
      const initializeGoogleSignIn = () => {
        if (window.google) {
          window.google.accounts.id.initialize({
            client_id: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID!,
            callback: handleGoogleResponse,
            auto_select: false,
            ux_mode: 'popup', // force popup to avoid redirect/404
            allowed_parent_origins: ['http://localhost:3000', 'http://127.0.0.1:3000'],
          })

          if (hiddenGoogleBtnRef.current) {
            window.google.accounts.id.renderButton(hiddenGoogleBtnRef.current, {
              theme: 'outline',
              size: 'large',
              width: 400,
              text: 'continue_with',
            })
          }
        }
      }

      // Wait for Google script to load
      if (window.google) {
        initializeGoogleSignIn()
      } else {
        const interval = setInterval(() => {
          if (window.google) {
            initializeGoogleSignIn()
            clearInterval(interval)
          }
        }, 100)
        return () => clearInterval(interval)
      }
    }
  }, [isOpen, isLoading, isAuthenticated, showPrivateKey])

  useEffect(() => {
    if (isAuthenticated && needsOnboarding && !showPrivateKey && !authLoading) {
      handleOnboarding()
    } else if (isAuthenticated && !needsOnboarding && !authLoading && isOpen && !showPrivateKey) {
      setSuccess('Login successful!')
      setTimeout(() => {
        onClose()
        router.push('/dashboard')
      }, 1000)
    }
  }, [isAuthenticated, needsOnboarding, showPrivateKey, authLoading, isOpen])

  const handleGoogleResponse = async (response: any) => {
    if (response.credential) {
      console.log('ID TOKEN:', response.credential?.slice(0, 20), '...') // debug: show token start
      setAuthLoading(true)
      setError(null)
      try {
        await googleLogin(response.credential)
      } catch (err: any) {
        console.error('Google login failed', err?.response?.data || err)
        const msg =
          err?.response?.data?.error?.message ||
          err?.response?.data?.error?.code ||
          err?.message ||
          'Google login failed'
        setError(msg)
        setAuthLoading(false)
      }
    } else {
      console.error('Google response missing credential', response)
      setError('Google did not return a credential')
    }
  }

  const handleOnboarding = async () => {
    setAuthLoading(true)
    setError(null)
    try {
      const result = await completeOnboarding()
      setPrivateKey(result.privateKey)
      setPublicKey(result.publicKey)
      setPartyId(result.partyId)
      setShowPrivateKey(true)
      setSuccess('Account created! Please save your private key.')
    } catch (err: any) {
      setError(err.message || 'Onboarding failed')
    } finally {
      setAuthLoading(false)
    }
  }

  const handleCopyPrivateKey = () => {
    if (privateKey) {
      navigator.clipboard.writeText(privateKey)
      setSuccess('Private key copied to clipboard!')
    }
  }

  const handleDownloadPrivateKey = () => {
    if (privateKey) {
      const blob = new Blob([privateKey], { type: 'text/plain' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `uttt-private-key-${Date.now()}.txt`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      setSuccess('Private key downloaded!')
    }
  }

  const handleFinishRegistration = () => {
    setShowPrivateKey(false)
    setPrivateKey(null)
    setPublicKey(null)
    setPartyId(null)
    onClose()
    router.push('/dashboard')
  }

  if (!isOpen) return null

  return (
    <>
      {error && <Toast message={error} type="error" onClose={() => setError(null)} />}
      {success && <Toast message={success} type="success" onClose={() => setSuccess(null)} />}

      <div className="fixed inset-0 z-50 flex items-center justify-center" onClick={onClose}>
        <div className="relative flex h-screen w-full flex-col items-center justify-center bg-background-dark overflow-hidden" onClick={(e) => e.stopPropagation()}>
          {/* Background decorative elements */}
          <div className="absolute top-0 left-0 w-96 h-96 bg-electric-blue/20 rounded-full blur-3xl opacity-50 -translate-x-1/2 -translate-y-1/2"></div>
          <div className="absolute bottom-0 right-0 w-96 h-96 bg-neon-magenta/20 rounded-full blur-3xl opacity-50 translate-x-1/2 translate-y-1/2"></div>

          {/* Modal */}
          <div className="relative w-full max-w-md mx-4 p-8 bg-black/30 backdrop-blur-xl border border-white/10 rounded-xl shadow-2xl shadow-black/50">
            {showPrivateKey ? (
              /* Private Key Display - Same as original */
              <div className="flex flex-col items-center">
                <span className="material-symbols-outlined text-6xl text-yellow-500 mb-4">warning</span>
                <h1 className="text-white tracking-light text-[28px] font-bold leading-tight text-center pb-2">
                  Save Your Private Key
                </h1>
                <p className="text-slate-400 text-sm font-normal leading-normal pb-6 text-center">
                  This is your ONLY chance to save your private key. You'll need it to access your wallet.
                </p>

                <div className="w-full bg-black/40 border border-white/20 rounded-lg p-4 mb-4">
                  <p className="text-xs text-slate-400 mb-2">Private Key:</p>
                  <p className="text-white text-xs font-mono break-all">{privateKey}</p>
                </div>

                <div className="w-full bg-black/40 border border-white/20 rounded-lg p-4 mb-4">
                  <p className="text-xs text-slate-400 mb-2">Public Key:</p>
                  <p className="text-white text-xs font-mono break-all">{publicKey}</p>
                </div>

                <div className="w-full bg-black/40 border border-white/20 rounded-lg p-4 mb-4">
                  <p className="text-xs text-slate-400 mb-2">Party ID:</p>
                  <p className="text-white text-xs font-mono break-all">{partyId}</p>
                </div>

                <div className="flex w-full gap-3 mb-4">
                  <button
                    onClick={handleCopyPrivateKey}
                    className="flex-1 flex items-center justify-center gap-2 h-12 px-4 bg-white/5 text-white border border-white/10 rounded-lg hover:bg-white/10 transition-colors duration-300"
                  >
                    <span className="material-symbols-outlined text-xl">content_copy</span>
                    <span>Copy</span>
                  </button>
                  <button
                    onClick={handleDownloadPrivateKey}
                    className="flex-1 flex items-center justify-center gap-2 h-12 px-4 bg-white/5 text-white border border-white/10 rounded-lg hover:bg-white/10 transition-colors duration-300"
                  >
                    <span className="material-symbols-outlined text-xl">download</span>
                    <span>Download</span>
                  </button>
                </div>

                <button
                  onClick={handleFinishRegistration}
                  className="flex min-w-[84px] cursor-pointer items-center justify-center overflow-hidden rounded-lg h-12 px-5 bg-electric-blue text-background-dark text-base font-bold leading-normal tracking-[0.015em] w-full hover:opacity-90 transition-opacity duration-300 shadow-lg shadow-electric-blue/30"
                >
                  <span className="truncate">I've Saved My Key</span>
                </button>

                <p className="text-red-400 text-xs font-normal pt-4 text-center">
                  ⚠️ We cannot recover your private key if you lose it!
                </p>
              </div>
            ) : (
              /* Login Form - Original Design */
              <div className="flex flex-col items-center">
                {/* Header */}
                <h1 className="text-white tracking-light text-[32px] font-bold leading-tight text-center pb-2">
                  Welcome Back
                </h1>
                <p className="text-slate-400 text-base font-normal leading-normal pb-8 text-center">
                  Log in to continue your challenge.
                </p>

                {/* Social Logins */}
                <div className="flex w-full flex-col items-stretch gap-3">
                  {/* Hidden GIS button */}
                  <div ref={hiddenGoogleBtnRef} className="hidden" aria-hidden="true"></div>

                  {/* Custom Google button matching the provided design */}
                  <button
                    onClick={() => {
                      const btn = hiddenGoogleBtnRef.current?.querySelector('div[role=button]') as HTMLElement | null
                      if (btn) btn.click()
                    }}
                    disabled={authLoading}
                    className="group flex min-w-[84px] cursor-pointer items-center justify-center overflow-hidden rounded-lg h-12 px-5 bg-white/5 text-white text-base font-medium leading-normal tracking-[0.015em] w-full border border-white/10 hover:bg-white/10 transition-colors duration-300 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <img
                      alt="Google logo"
                      className="w-6 h-6 mr-3"
                      src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
                    />
                    <span className="truncate">Continue with Google</span>
                  </button>

                  {authLoading && (
                    <div className="flex items-center gap-2 text-white/60 justify-center">
                      <span className="material-symbols-outlined animate-spin">progress_activity</span>
                      <span>Signing in...</span>
                    </div>
                  )}
                </div>

                {/* Footer Link */}
                <p className="text-slate-500 text-sm font-normal leading-normal pt-8 text-center">
                  By continuing, you agree to our Terms of Service and Privacy Policy.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  )
}
