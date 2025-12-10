'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/context/AuthContext'
import Logo from '@/components/Logo'
import Button from '@/components/Button'
import { apiClient } from '@/lib/api'

export default function Dashboard() {
  const router = useRouter()
  const { user, isAuthenticated, isLoading, logout } = useAuth()
  const [vault, setVault] = useState<any>(null)
  const [recentGames, setRecentGames] = useState<any[]>([])
  const [stats, setStats] = useState({ winRate: 0, totalWinnings: '0', gamesPlayed: 0 })

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/')
    }
  }, [isAuthenticated, isLoading, router])

  useEffect(() => {
    if (isAuthenticated) {
      loadDashboardData()
      checkMatchmakingState()
    }
  }, [isAuthenticated])

  // Check if user is in a queue or active game (reconnect/resume)
  const checkMatchmakingState = async () => {
    try {
      const state = await apiClient.getMatchmakingState()
      
      if (state.inQueue && state.matchmakingBetAmountUSD) {
        // User is still in matchmaking queue - redirect to matchmaking page
        console.log('[Dashboard] User is in queue, redirecting to matchmaking')
        router.push(`/matchmaking?tier=${state.matchmakingBetAmountUSD}`)
      } else if (state.currentGameId) {
        // User has an active game - redirect to game page
        console.log('[Dashboard] User has active game, redirecting to game')
        router.push(`/game/${state.currentGameId}`)
      }
    } catch (error) {
      console.error('[Dashboard] Failed to check matchmaking state:', error)
      // Ignore error and show dashboard normally
    }
  }

  const loadDashboardData = async () => {
    try {
      // Load vault data
      const vaultData = await apiClient.getVault()
      setVault(vaultData)

      // Load stats and recent games from API
      const statsData = await apiClient.getStats()
      
      if (statsData.success) {
        setStats({
          winRate: statsData.stats.winRate,
          totalWinnings: statsData.stats.totalWinnings,
          gamesPlayed: statsData.stats.gamesPlayed,
        })
        setRecentGames(statsData.recentGames || [])
      }
    } catch (error) {
      console.error('Failed to load dashboard data:', error)
      // Set default values on error
      setStats({
        winRate: 0,
        totalWinnings: '0',
        gamesPlayed: 0,
      })
      setRecentGames([])
    }
  }

  if (isLoading || !isAuthenticated) {
    return (
      <div className="min-h-screen bg-background-dark flex items-center justify-center">
        <div className="text-white text-xl">Loading...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background-dark text-white">
      {/* Header */}
      <header className="border-b border-white/10 px-4 sm:px-6 md:px-10 lg:px-20 xl:px-40 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4 text-white">
            <Logo className="size-6 text-primary" />
            <h2 className="text-lg font-bold leading-tight tracking-[-0.015em]">Ultimate Tic-Tac-Toe</h2>
          </div>

          <div className="hidden md:flex flex-1 justify-center items-center gap-9">
            <a href="/dashboard" className="text-white text-sm font-medium">Dashboard</a>
            <a href="/leaderboard" className="text-gray-400 hover:text-white transition-colors text-sm font-medium">Leaderboards</a>
            <a href="/history" className="text-gray-400 hover:text-white transition-colors text-sm font-medium">History</a>
          </div>

          <div className="flex items-center gap-4">
            <button className="flex items-center justify-center rounded-lg h-10 px-4 bg-[#2e2249] text-white text-sm font-bold hover:bg-primary/50 transition-colors">
              <span className="truncate">Wallet: {vault ? `${parseFloat(vault.availableCC).toFixed(2)} CC` : '...'}</span>
            </button>
            <div className="relative group">
              <div className="bg-center bg-no-repeat aspect-square bg-cover rounded-full size-10 cursor-pointer bg-gradient-to-br from-primary to-purple-600" />
              <div className="absolute right-0 mt-2 w-48 bg-[#211834] rounded-lg shadow-lg py-1 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-10">
                <a href="/profile" className="block px-4 py-2 text-sm text-gray-300 hover:bg-primary/30">Profile Settings</a>
                <button onClick={logout} className="block w-full text-left px-4 py-2 text-sm text-gray-300 hover:bg-primary/30">Logout</button>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="px-4 sm:px-6 md:px-10 lg:px-20 xl:px-40 py-5">
        <div className="max-w-7xl mx-auto">
          {/* Page Heading */}
          <div className="flex flex-wrap justify-between gap-3 p-4 animate-slide-up">
            <div className="flex flex-col gap-3">
              <p className="text-4xl font-black leading-tight tracking-[-0.033em]">Ready for a Challenge?</p>
              <p className="text-[#a290cb] text-base font-normal leading-normal">
                Welcome back, {user?.email?.split('@')[0] || 'Player'}! What's your next move?
              </p>
            </div>
          </div>

          {/* Main Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 p-4">
            {/* Left Column: Actions & Recent Games */}
            <div className="lg:col-span-2 flex flex-col gap-6">
              {/* Action Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-scale-in">
                <div className="bg-[#2e2249]/50 backdrop-blur-xl border border-[#413168]/60 rounded-xl p-6 flex flex-col items-center justify-center text-center hover:bg-[#2e2249]/70 transition-all">
                  <h3 className="text-xl font-bold text-white mb-4">New Game</h3>
                  <Button onClick={() => router.push('/betting-selection')} className="w-full">
                    Play Ultimate Tic-Tac-Toe
                  </Button>
                </div>

                <div className="bg-[#2e2249]/50 backdrop-blur-xl border border-[#413168]/60 rounded-xl p-6 flex flex-col items-center justify-center text-center hover:bg-[#2e2249]/70 transition-all">
                  <h3 className="text-xl font-bold text-white mb-4">Find a Match</h3>
                  <Button variant="secondary" onClick={() => router.push('/betting-selection')} className="w-full">
                    Join Matchmaking Queue
                  </Button>
                </div>
              </div>

              {/* Recent Games */}
              <h2 className="text-[22px] font-bold leading-tight tracking-[-0.015em] px-0 pb-0 pt-5">Recent Games</h2>
              <div className="w-full overflow-hidden rounded-xl border border-[#413168] bg-[#161023] animate-slide-up">
                {recentGames.length > 0 ? (
                  <table className="w-full">
                    <thead>
                      <tr className="bg-[#211834]">
                        <th className="px-4 py-3 text-left text-white text-sm font-medium">Opponent</th>
                        <th className="px-4 py-3 text-left text-white text-sm font-medium">Result</th>
                        <th className="px-4 py-3 text-left text-white text-sm font-medium">Stake</th>
                        <th className="px-4 py-3 text-left text-white text-sm font-medium">Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentGames.map((game, index) => (
                        <tr key={index} className="border-t border-[#413168] hover:bg-white/5 transition-colors">
                          <td className="px-4 py-4 text-white text-sm">{game.opponent}</td>
                          <td className="px-4 py-4 text-sm">
                            <span className={`inline-flex items-center justify-center rounded-md h-8 px-4 text-sm font-medium ${
                              game.result === 'Win' ? 'bg-green-500/20 text-green-300' : 'bg-red-500/20 text-red-300'
                            }`}>
                              {game.result}
                            </span>
                          </td>
                          <td className="px-4 py-4 text-[#a290cb] text-sm">{game.stake}</td>
                          <td className="px-4 py-4 text-[#a290cb] text-sm">{game.date}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <span className="material-symbols-outlined text-5xl text-[#a290cb] mb-4">sports_esports</span>
                    <p className="text-[#a290cb] text-base">No games played yet</p>
                    <p className="text-[#a290cb]/60 text-sm mt-1">Start your first match to see your game history!</p>
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Wallet Overview */}
            <div className="lg:col-span-1 animate-fade-in">
              <div className="bg-[#2e2249]/50 backdrop-blur-xl border border-[#413168]/60 rounded-xl p-6 h-full flex flex-col">
                <h2 className="text-[22px] font-bold leading-tight tracking-[-0.015em] mb-6">Wallet Overview</h2>
                
                <div className="flex-grow flex flex-col justify-between gap-6">
                  <div className="space-y-4">
                    <div className="flex justify-between items-center bg-[#161023]/50 p-4 rounded-lg">
                      <span className="text-[#a290cb] text-sm">Win Rate</span>
                      <span className="text-white text-lg font-bold">{stats.winRate}%</span>
                    </div>
                    <div className="flex justify-between items-center bg-[#161023]/50 p-4 rounded-lg">
                      <span className="text-[#a290cb] text-sm">Total Winnings (P/L)</span>
                      <span className="text-green-400 text-lg font-bold">{stats.totalWinnings} CC</span>
                    </div>
                    <div className="flex justify-between items-center bg-[#161023]/50 p-4 rounded-lg">
                      <span className="text-[#a290cb] text-sm">Games Played</span>
                      <span className="text-white text-lg font-bold">{stats.gamesPlayed}</span>
                    </div>
                  </div>

                  <div className="mt-auto">
                    <p className="text-sm text-[#a290cb] mb-2 text-center">Recent Performance</p>
                    <div className="w-full h-32 bg-[#161023]/50 rounded-lg flex items-end p-2">
                      <svg className="w-full h-full" preserveAspectRatio="none" viewBox="0 0 100 40">
                        <path
                          d="M 0 30 C 20 10, 40 35, 60 15, 80 25, 100 5"
                          fill="none"
                          stroke="#6325f4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                        />
                      </svg>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}



import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/context/AuthContext'
import Logo from '@/components/Logo'
import Button from '@/components/Button'
import { apiClient } from '@/lib/api'

export default function Dashboard() {
  const router = useRouter()
  const { user, isAuthenticated, isLoading, logout } = useAuth()
  const [vault, setVault] = useState<any>(null)
  const [recentGames, setRecentGames] = useState<any[]>([])
  const [stats, setStats] = useState({ winRate: 0, totalWinnings: '0', gamesPlayed: 0 })

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/')
    }
  }, [isAuthenticated, isLoading, router])

  useEffect(() => {
    if (isAuthenticated) {
      loadDashboardData()
      checkMatchmakingState()
    }
  }, [isAuthenticated])

  // Check if user is in a queue or active game (reconnect/resume)
  const checkMatchmakingState = async () => {
    try {
      const state = await apiClient.getMatchmakingState()
      
      if (state.inQueue && state.matchmakingBetAmountUSD) {
        // User is still in matchmaking queue - redirect to matchmaking page
        console.log('[Dashboard] User is in queue, redirecting to matchmaking')
        router.push(`/matchmaking?tier=${state.matchmakingBetAmountUSD}`)
      } else if (state.currentGameId) {
        // User has an active game - redirect to game page
        console.log('[Dashboard] User has active game, redirecting to game')
        router.push(`/game/${state.currentGameId}`)
      }
    } catch (error) {
      console.error('[Dashboard] Failed to check matchmaking state:', error)
      // Ignore error and show dashboard normally
    }
  }

  const loadDashboardData = async () => {
    try {
      // Load vault data
      const vaultData = await apiClient.getVault()
      setVault(vaultData)

      // Load stats and recent games from API
      const statsData = await apiClient.getStats()
      
      if (statsData.success) {
        setStats({
          winRate: statsData.stats.winRate,
          totalWinnings: statsData.stats.totalWinnings,
          gamesPlayed: statsData.stats.gamesPlayed,
        })
        setRecentGames(statsData.recentGames || [])
      }
    } catch (error) {
      console.error('Failed to load dashboard data:', error)
      // Set default values on error
      setStats({
        winRate: 0,
        totalWinnings: '0',
        gamesPlayed: 0,
      })
      setRecentGames([])
    }
  }

  if (isLoading || !isAuthenticated) {
    return (
      <div className="min-h-screen bg-background-dark flex items-center justify-center">
        <div className="text-white text-xl">Loading...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background-dark text-white">
      {/* Header */}
      <header className="border-b border-white/10 px-4 sm:px-6 md:px-10 lg:px-20 xl:px-40 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4 text-white">
            <Logo className="size-6 text-primary" />
            <h2 className="text-lg font-bold leading-tight tracking-[-0.015em]">Ultimate Tic-Tac-Toe</h2>
          </div>

          <div className="hidden md:flex flex-1 justify-center items-center gap-9">
            <a href="/dashboard" className="text-white text-sm font-medium">Dashboard</a>
            <a href="/leaderboard" className="text-gray-400 hover:text-white transition-colors text-sm font-medium">Leaderboards</a>
            <a href="/history" className="text-gray-400 hover:text-white transition-colors text-sm font-medium">History</a>
          </div>

          <div className="flex items-center gap-4">
            <button className="flex items-center justify-center rounded-lg h-10 px-4 bg-[#2e2249] text-white text-sm font-bold hover:bg-primary/50 transition-colors">
              <span className="truncate">Wallet: {vault ? `${parseFloat(vault.availableCC).toFixed(2)} CC` : '...'}</span>
            </button>
            <div className="relative group">
              <div className="bg-center bg-no-repeat aspect-square bg-cover rounded-full size-10 cursor-pointer bg-gradient-to-br from-primary to-purple-600" />
              <div className="absolute right-0 mt-2 w-48 bg-[#211834] rounded-lg shadow-lg py-1 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-10">
                <a href="/profile" className="block px-4 py-2 text-sm text-gray-300 hover:bg-primary/30">Profile Settings</a>
                <button onClick={logout} className="block w-full text-left px-4 py-2 text-sm text-gray-300 hover:bg-primary/30">Logout</button>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="px-4 sm:px-6 md:px-10 lg:px-20 xl:px-40 py-5">
        <div className="max-w-7xl mx-auto">
          {/* Page Heading */}
          <div className="flex flex-wrap justify-between gap-3 p-4 animate-slide-up">
            <div className="flex flex-col gap-3">
              <p className="text-4xl font-black leading-tight tracking-[-0.033em]">Ready for a Challenge?</p>
              <p className="text-[#a290cb] text-base font-normal leading-normal">
                Welcome back, {user?.email?.split('@')[0] || 'Player'}! What's your next move?
              </p>
            </div>
          </div>

          {/* Main Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 p-4">
            {/* Left Column: Actions & Recent Games */}
            <div className="lg:col-span-2 flex flex-col gap-6">
              {/* Action Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-scale-in">
                <div className="bg-[#2e2249]/50 backdrop-blur-xl border border-[#413168]/60 rounded-xl p-6 flex flex-col items-center justify-center text-center hover:bg-[#2e2249]/70 transition-all">
                  <h3 className="text-xl font-bold text-white mb-4">New Game</h3>
                  <Button onClick={() => router.push('/betting-selection')} className="w-full">
                    Play Ultimate Tic-Tac-Toe
                  </Button>
                </div>

                <div className="bg-[#2e2249]/50 backdrop-blur-xl border border-[#413168]/60 rounded-xl p-6 flex flex-col items-center justify-center text-center hover:bg-[#2e2249]/70 transition-all">
                  <h3 className="text-xl font-bold text-white mb-4">Find a Match</h3>
                  <Button variant="secondary" onClick={() => router.push('/betting-selection')} className="w-full">
                    Join Matchmaking Queue
                  </Button>
                </div>
              </div>

              {/* Recent Games */}
              <h2 className="text-[22px] font-bold leading-tight tracking-[-0.015em] px-0 pb-0 pt-5">Recent Games</h2>
              <div className="w-full overflow-hidden rounded-xl border border-[#413168] bg-[#161023] animate-slide-up">
                {recentGames.length > 0 ? (
                  <table className="w-full">
                    <thead>
                      <tr className="bg-[#211834]">
                        <th className="px-4 py-3 text-left text-white text-sm font-medium">Opponent</th>
                        <th className="px-4 py-3 text-left text-white text-sm font-medium">Result</th>
                        <th className="px-4 py-3 text-left text-white text-sm font-medium">Stake</th>
                        <th className="px-4 py-3 text-left text-white text-sm font-medium">Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentGames.map((game, index) => (
                        <tr key={index} className="border-t border-[#413168] hover:bg-white/5 transition-colors">
                          <td className="px-4 py-4 text-white text-sm">{game.opponent}</td>
                          <td className="px-4 py-4 text-sm">
                            <span className={`inline-flex items-center justify-center rounded-md h-8 px-4 text-sm font-medium ${
                              game.result === 'Win' ? 'bg-green-500/20 text-green-300' : 'bg-red-500/20 text-red-300'
                            }`}>
                              {game.result}
                            </span>
                          </td>
                          <td className="px-4 py-4 text-[#a290cb] text-sm">{game.stake}</td>
                          <td className="px-4 py-4 text-[#a290cb] text-sm">{game.date}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <span className="material-symbols-outlined text-5xl text-[#a290cb] mb-4">sports_esports</span>
                    <p className="text-[#a290cb] text-base">No games played yet</p>
                    <p className="text-[#a290cb]/60 text-sm mt-1">Start your first match to see your game history!</p>
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Wallet Overview */}
            <div className="lg:col-span-1 animate-fade-in">
              <div className="bg-[#2e2249]/50 backdrop-blur-xl border border-[#413168]/60 rounded-xl p-6 h-full flex flex-col">
                <h2 className="text-[22px] font-bold leading-tight tracking-[-0.015em] mb-6">Wallet Overview</h2>
                
                <div className="flex-grow flex flex-col justify-between gap-6">
                  <div className="space-y-4">
                    <div className="flex justify-between items-center bg-[#161023]/50 p-4 rounded-lg">
                      <span className="text-[#a290cb] text-sm">Win Rate</span>
                      <span className="text-white text-lg font-bold">{stats.winRate}%</span>
                    </div>
                    <div className="flex justify-between items-center bg-[#161023]/50 p-4 rounded-lg">
                      <span className="text-[#a290cb] text-sm">Total Winnings (P/L)</span>
                      <span className="text-green-400 text-lg font-bold">{stats.totalWinnings} CC</span>
                    </div>
                    <div className="flex justify-between items-center bg-[#161023]/50 p-4 rounded-lg">
                      <span className="text-[#a290cb] text-sm">Games Played</span>
                      <span className="text-white text-lg font-bold">{stats.gamesPlayed}</span>
                    </div>
                  </div>

                  <div className="mt-auto">
                    <p className="text-sm text-[#a290cb] mb-2 text-center">Recent Performance</p>
                    <div className="w-full h-32 bg-[#161023]/50 rounded-lg flex items-end p-2">
                      <svg className="w-full h-full" preserveAspectRatio="none" viewBox="0 0 100 40">
                        <path
                          d="M 0 30 C 20 10, 40 35, 60 15, 80 25, 100 5"
                          fill="none"
                          stroke="#6325f4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                        />
                      </svg>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}


