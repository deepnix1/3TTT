'use client'

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { apiClient } from '../api'
import { wsClient } from '../websocket'

interface User {
  userId: string
  email: string
  partyId?: string
  publicKey?: string
  displayName?: string
  photoURL?: string
  needsOnboarding: boolean
}

interface AuthContextType {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
  needsOnboarding: boolean
  googleLogin: (idToken: string) => Promise<void>
  completeOnboarding: () => Promise<{ privateKey: string; publicKey: string; partyId: string }>
  logout: () => Promise<void>
  refreshUser: () => Promise<void>
  updateProfile: (data: { displayName?: string; photoURL?: string }) => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const refreshUser = useCallback(async () => {
    const token = apiClient.token
    if (token) {
      try {
        const response = await apiClient.get('/auth/me')
        const payload = response.user || response
        const userData: User = {
          userId: payload.id,
          email: payload.email,
          partyId: payload.partyId,
          publicKey: payload.publicKey,
          displayName: payload.displayName,
          photoURL: payload.photoURL,
          needsOnboarding: payload.needsOnboarding ?? false,
        }
        setUser(userData)
        localStorage.setItem('user', JSON.stringify(userData))
        await wsClient.connect(token)
      } catch (error) {
        console.error('Failed to refresh user session:', error)
        apiClient.clearToken()
        wsClient.disconnect()
        setUser(null)
        localStorage.removeItem('user')
      }
    }
    setIsLoading(false)
  }, [])

  useEffect(() => {
    refreshUser()
  }, [refreshUser])

  const googleLogin = async (idToken: string) => {
    try {
      const response = await apiClient.post('/auth/google-login', { idToken })
      apiClient.setToken(response.sessionToken)

      const userData: User = {
        userId: response.userId,
        email: response.email,
        needsOnboarding: response.needsOnboarding,
        partyId: response.partyId,
        publicKey: response.publicKey,
      }

      setUser(userData)
      localStorage.setItem('user', JSON.stringify(userData))
      
      if (!response.needsOnboarding) {
        await wsClient.connect(response.sessionToken)
      }
    } catch (error: any) {
      throw new Error(error.response?.data?.error?.message || 'GOOGLE_LOGIN_FAILED')
    }
  }

  const completeOnboarding = async () => {
    try {
      const response = await apiClient.post('/auth/complete-onboarding', {})
      setUser((prevUser) =>
        prevUser
          ? {
              ...prevUser,
              partyId: response.partyId,
              publicKey: response.publicKey,
              needsOnboarding: false,
            }
          : null
      )
      localStorage.setItem(
        'user',
        JSON.stringify({
          ...user,
          partyId: response.partyId,
          publicKey: response.publicKey,
          needsOnboarding: false,
        })
      )
      return { privateKey: response.privateKey, publicKey: response.publicKey, partyId: response.partyId }
    } catch (error: any) {
      throw new Error(error.response?.data?.error?.message || 'ONBOARDING_FAILED')
    }
  }

  const logout = async () => {
    try {
      await apiClient.post('/auth/logout', {})
    } catch (error) {
      console.error('Logout error:', error)
    } finally {
      apiClient.clearToken()
      wsClient.disconnect()
      setUser(null)
      localStorage.removeItem('user')
    }
  }

  const updateProfile = async (data: { displayName?: string; photoURL?: string }) => {
    await apiClient.updateProfile(data)
    await refreshUser()
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user && !user.needsOnboarding,
        isLoading,
        needsOnboarding: user?.needsOnboarding ?? false,
        googleLogin,
        completeOnboarding,
        logout,
        refreshUser,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { apiClient } from '../api'
import { wsClient } from '../websocket'

interface User {
  userId: string
  email: string
  partyId?: string
  publicKey?: string
  displayName?: string
  photoURL?: string
  needsOnboarding: boolean
}

interface AuthContextType {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
  needsOnboarding: boolean
  googleLogin: (idToken: string) => Promise<void>
  completeOnboarding: () => Promise<{ privateKey: string; publicKey: string; partyId: string }>
  logout: () => Promise<void>
  refreshUser: () => Promise<void>
  updateProfile: (data: { displayName?: string; photoURL?: string }) => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const refreshUser = useCallback(async () => {
    const token = apiClient.token
    if (token) {
      try {
        const response = await apiClient.get('/auth/me')
        const payload = response.user || response
        const userData: User = {
          userId: payload.id,
          email: payload.email,
          partyId: payload.partyId,
          publicKey: payload.publicKey,
          displayName: payload.displayName,
          photoURL: payload.photoURL,
          needsOnboarding: payload.needsOnboarding ?? false,
        }
        setUser(userData)
        localStorage.setItem('user', JSON.stringify(userData))
        await wsClient.connect(token)
      } catch (error) {
        console.error('Failed to refresh user session:', error)
        apiClient.clearToken()
        wsClient.disconnect()
        setUser(null)
        localStorage.removeItem('user')
      }
    }
    setIsLoading(false)
  }, [])

  useEffect(() => {
    refreshUser()
  }, [refreshUser])

  const googleLogin = async (idToken: string) => {
    try {
      const response = await apiClient.post('/auth/google-login', { idToken })
      apiClient.setToken(response.sessionToken)

      const userData: User = {
        userId: response.userId,
        email: response.email,
        needsOnboarding: response.needsOnboarding,
        partyId: response.partyId,
        publicKey: response.publicKey,
      }

      setUser(userData)
      localStorage.setItem('user', JSON.stringify(userData))
      
      if (!response.needsOnboarding) {
        await wsClient.connect(response.sessionToken)
      }
    } catch (error: any) {
      throw new Error(error.response?.data?.error?.message || 'GOOGLE_LOGIN_FAILED')
    }
  }

  const completeOnboarding = async () => {
    try {
      const response = await apiClient.post('/auth/complete-onboarding', {})
      setUser((prevUser) =>
        prevUser
          ? {
              ...prevUser,
              partyId: response.partyId,
              publicKey: response.publicKey,
              needsOnboarding: false,
            }
          : null
      )
      localStorage.setItem(
        'user',
        JSON.stringify({
          ...user,
          partyId: response.partyId,
          publicKey: response.publicKey,
          needsOnboarding: false,
        })
      )
      return { privateKey: response.privateKey, publicKey: response.publicKey, partyId: response.partyId }
    } catch (error: any) {
      throw new Error(error.response?.data?.error?.message || 'ONBOARDING_FAILED')
    }
  }

  const logout = async () => {
    try {
      await apiClient.post('/auth/logout', {})
    } catch (error) {
      console.error('Logout error:', error)
    } finally {
      apiClient.clearToken()
      wsClient.disconnect()
      setUser(null)
      localStorage.removeItem('user')
    }
  }

  const updateProfile = async (data: { displayName?: string; photoURL?: string }) => {
    await apiClient.updateProfile(data)
    await refreshUser()
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user && !user.needsOnboarding,
        isLoading,
        needsOnboarding: user?.needsOnboarding ?? false,
        googleLogin,
        completeOnboarding,
        logout,
        refreshUser,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
