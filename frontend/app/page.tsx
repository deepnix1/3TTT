'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import Logo from '@/components/Logo'
import Button from '@/components/Button'
import AuthModal from '@/components/AuthModal'

export default function LandingPage() {
  const [showAuthModal, setShowAuthModal] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')

  const openAuth = (mode: 'login' | 'register') => {
    setAuthMode(mode)
    setShowAuthModal(true)
  }

  return (
    <div className="min-h-screen bg-background-dark text-white">
      {/* Navigation */}
      <header className="border-b border-white/10 px-4 sm:px-8 md:px-10 lg:px-20 py-5">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3 text-white">
            <Logo className="size-6 text-primary" />
            <h2 className="text-xl font-bold leading-tight tracking-[-0.015em]">UT³</h2>
          </div>
          
          <div className="hidden md:flex flex-1 justify-end gap-8">
            <div className="flex items-center gap-9">
              <a href="#features" className="text-white/80 hover:text-white transition-colors text-sm font-medium">
                Features
              </a>
              <a href="#how-it-works" className="text-white/80 hover:text-white transition-colors text-sm font-medium">
                How to Play
              </a>
              <a href="#leaderboard" className="text-white/80 hover:text-white transition-colors text-sm font-medium">
                Leaderboard
              </a>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" onClick={() => openAuth('login')}>
                Login
              </Button>
              <Button variant="primary" size="sm" onClick={() => openAuth('register')}>
                Play Now
              </Button>
            </div>
          </div>

          <button className="md:hidden text-white">
            <span className="material-symbols-outlined text-3xl">menu</span>
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-20 sm:py-24 md:py-32 relative">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(131,60,246,0.15)_0%,rgba(131,60,246,0)_70%)]" />
        
        <div className="container mx-auto px-4 relative z-10">
          <div className="max-w-6xl mx-auto">
            <div className="flex flex-col gap-10 md:flex-row md:items-center">
              <div className="flex flex-col gap-6 text-center md:text-left md:w-1/2 md:pr-10 animate-slide-up">
                <div className="flex flex-col gap-4">
                  <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black leading-tight tracking-tighter">
                    Where Strategy Meets the Chain
                  </h1>
                  <h2 className="text-white/80 text-base sm:text-lg font-normal leading-normal">
                    The ultimate arena for competitive Tic-Tac-Toe, powered by blockchain for instant, secure rewards.
                  </h2>
                </div>
                <div className="flex flex-wrap gap-3 justify-center md:justify-start">
                  <Button size="lg" onClick={() => openAuth('register')}>
                    Play Now
                  </Button>
                  <Button variant="secondary" size="lg">
                    View Leaderboard
                  </Button>
                </div>
              </div>
              
              <div className="md:w-1/2 animate-fade-in">
                <div
                  className="w-full aspect-square bg-center bg-no-repeat bg-cover rounded-xl"
                  style={{
                    backgroundImage: 'url("https://lh3.googleusercontent.com/aida-public/AB6AXuDWKaik34cQ_Ous3cBIxWnrdAtAlfpBZqO_2zcf4uHkCPSa57VkAnIT5EUdUbyyjW15sY5PYvJQEVtljYIMUSE8YR5WoB1vEABmyk98K_EzMBaqSla-c_j4NHR4DD63BeRPkWII44lSbKnI9NzqxXzzsSB1wNJUXgSv5vWjrQIew35YaXmrMDhZs11SBL8DxS1HDGRmBgMpEImApwPSfx5n7ig7Iaw6ywXOeifQOXvpN5SbfmjaF-06-dLICw76eH7mtsvyx9mdgHE")',
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 sm:py-24">
        <div className="container mx-auto px-4">
          <div className="max-w-6xl mx-auto flex flex-col gap-10">
            <div className="flex flex-col gap-4 text-center animate-slide-up">
              <h1 className="text-3xl sm:text-4xl font-bold leading-tight tracking-tight">
                The Future of Competitive Gaming is Here
              </h1>
              <p className="text-white/80 text-base font-normal leading-normal max-w-2xl mx-auto">
                Experience skill-based gameplay with the security and transparency of blockchain technology.
              </p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="flex flex-col gap-4 rounded-lg border border-white/10 bg-[#231834]/80 p-6 hover:bg-[#231834] transition-colors animate-slide-up">
                <div className="text-primary">
                  <span className="material-symbols-outlined text-3xl">stadia_controller</span>
                </div>
                <div className="flex flex-col gap-1">
                  <h2 className="text-white text-lg font-bold leading-tight">Real-Time Matches</h2>
                  <p className="text-[#a790cb] text-sm font-normal leading-normal">
                    Instantly match with players and engage in live, competitive gameplay.
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-4 rounded-lg border border-white/10 bg-[#231834]/80 p-6 hover:bg-[#231834] transition-colors animate-slide-up [animation-delay:100ms]">
                <div className="text-primary">
                  <span className="material-symbols-outlined text-3xl">emoji_events</span>
                </div>
                <div className="flex flex-col gap-1">
                  <h2 className="text-white text-lg font-bold leading-tight">Skill-Based Rewards</h2>
                  <p className="text-[#a790cb] text-sm font-normal leading-normal">
                    Your strategic victories translate into real, tangible rewards.
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-4 rounded-lg border border-white/10 bg-[#231834]/80 p-6 hover:bg-[#231834] transition-colors animate-slide-up [animation-delay:200ms]">
                <div className="text-primary">
                  <span className="material-symbols-outlined text-3xl">verified_user</span>
                </div>
                <div className="flex flex-col gap-1">
                  <h2 className="text-white text-lg font-bold leading-tight">Blockchain Settlement</h2>
                  <p className="text-[#a790cb] text-sm font-normal leading-normal">
                    Powered by the Canton Network for secure, transparent, and instant on-chain settlement.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-20 sm:py-24">
        <div className="container mx-auto px-4">
          <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
            <div className="flex flex-col animate-slide-up">
              <h2 className="text-white text-3xl sm:text-4xl font-bold leading-tight tracking-tight pb-6">
                How It Works
              </h2>
              
              <div className="grid grid-cols-[40px_1fr] gap-x-4">
                {[
                  { icon: 'account_balance_wallet', title: '1. Connect Wallet', desc: 'Securely connect your preferred crypto wallet to get started.' },
                  { icon: 'swords', title: '2. Find Match', desc: 'Enter the matchmaking queue to get paired with an opponent of similar skill.' },
                  { icon: 'emoji_events', title: '3. Play & Win', desc: 'Outsmart your opponent in a game of Ultimate Tic-Tac-Toe to claim victory.' },
                  { icon: 'receipt_long', title: '4. Settle On-Chain', desc: 'Winnings are instantly and securely transferred to your wallet via the blockchain.' },
                ].map((step, index) => (
                  <React.Fragment key={index}>
                    <div className="flex flex-col items-center gap-2 pt-3">
                      <div className="bg-primary/20 rounded-full p-2 text-primary">
                        <span className="material-symbols-outlined">{step.icon}</span>
                      </div>
                      {index < 3 && <div className="w-[2px] bg-white/10 h-full" />}
                    </div>
                    <div className="flex flex-1 flex-col pt-3 pb-8">
                      <p className="text-white text-lg font-medium leading-normal">{step.title}</p>
                      <p className="text-white/70 text-sm">{step.desc}</p>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
            
            <div className="hidden md:block animate-fade-in">
              <div
                className="w-full aspect-square bg-center bg-no-repeat bg-cover rounded-xl"
                style={{
                  backgroundImage: 'url("https://lh3.googleusercontent.com/aida-public/AB6AXuBCkAADGbNcEVVWVc1z_LfdHDj1H_HppJBkygglflkg-AUyA8uyDLh7btwmmtqU9qSZZGiSummA6LxGBIgtuQihGhkJUNu-tlS1bHK9UaSmzKzjzakwweWWfNy-ClNqPXOXUtxxYpzSsP82mR38yecDFnF3h7cJ9AosrFMmw5R0WRxz8sgwWynHbCbc_djRJr5exgzsBfMzfhGXKdCnP48y-yoxLJC-SBoOXmBUaatSxptCn1P0VKkt4uinHalqbWw658Hy9REK5ww")',
                }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Leaderboard Preview */}
      <section id="leaderboard" className="py-20 sm:py-24">
        <div className="container mx-auto px-4">
          <div className="max-w-6xl mx-auto flex flex-col gap-8 items-center">
            <div className="text-center animate-slide-up">
              <h2 className="text-white text-3xl sm:text-4xl font-bold leading-tight tracking-tight">
                Top Players
              </h2>
              <p className="text-white/80 mt-2">See who's dominating the arena. Climb the ranks to join them.</p>
            </div>
            
            <div className="w-full max-w-3xl bg-[#231834]/80 border border-white/10 rounded-lg p-6 animate-scale-in">
              <div className="flow-root">
                <div className="-mx-6 -my-6 divide-y divide-white/10">
                  {[
                    { rank: 1, name: 'CryptoKing', amount: '1,250.75', color: 'text-primary' },
                    { rank: 2, name: 'ChainStrategist', amount: '980.50', color: 'text-white/80' },
                    { rank: 3, name: '0xTacTician', amount: '812.25', color: 'text-white/80' },
                    { rank: 4, name: 'GridMaster', amount: '750.00', color: 'text-white/80' },
                    { rank: 5, name: 'Noughts&Crosses', amount: '695.80', color: 'text-white/80' },
                  ].map((player) => (
                    <div key={player.rank} className="flex items-center gap-4 px-6 py-4 hover:bg-white/5 transition-colors">
                      <div className={`w-8 text-center text-lg font-bold ${player.color}`}>{player.rank}</div>
                      <div className="flex-1 font-medium text-white">{player.name}</div>
                      <div className="text-white/80 font-mono">{player.amount} CC</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            
            <Button variant="secondary">View Full Leaderboard</Button>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-20 sm:py-24">
        <div className="container mx-auto px-4">
          <div className="max-w-6xl mx-auto bg-[#231834]/80 rounded-lg p-10 lg:p-16 text-center border border-white/10 animate-scale-in">
            <h2 className="text-3xl lg:text-4xl font-black tracking-tight text-white">
              Ready to Claim Your Throne?
            </h2>
            <p className="mt-4 text-white/80 max-w-xl mx-auto">
              Join thousands of players in the ultimate test of strategy and skill. Your next match is waiting.
            </p>
            <div className="mt-8 flex justify-center">
              <Button size="lg" onClick={() => openAuth('register')}>
                Play Now and Earn
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 mt-20">
        <div className="container mx-auto px-4 py-8">
          <div className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="flex items-center gap-3">
              <Logo className="size-5 text-primary" />
              <p className="text-white/80 text-sm">© 2024 UT³. All rights reserved.</p>
            </div>
            <div className="flex items-center gap-6">
              <a href="#" className="text-white/80 hover:text-white transition-colors text-sm">Terms of Service</a>
              <a href="#" className="text-white/80 hover:text-white transition-colors text-sm">Privacy Policy</a>
              <a href="#" className="text-white/80 hover:text-white transition-colors text-sm">Contact</a>
            </div>
          </div>
        </div>
      </footer>

      {/* Auth Modal */}
      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        defaultMode={authMode}
      />
    </div>
  )
}

import React, { useState } from 'react'
import Link from 'next/link'
import Logo from '@/components/Logo'
import Button from '@/components/Button'
import AuthModal from '@/components/AuthModal'

export default function LandingPage() {
  const [showAuthModal, setShowAuthModal] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')

  const openAuth = (mode: 'login' | 'register') => {
    setAuthMode(mode)
    setShowAuthModal(true)
  }

  return (
    <div className="min-h-screen bg-background-dark text-white">
      {/* Navigation */}
      <header className="border-b border-white/10 px-4 sm:px-8 md:px-10 lg:px-20 py-5">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3 text-white">
            <Logo className="size-6 text-primary" />
            <h2 className="text-xl font-bold leading-tight tracking-[-0.015em]">UT³</h2>
          </div>
          
          <div className="hidden md:flex flex-1 justify-end gap-8">
            <div className="flex items-center gap-9">
              <a href="#features" className="text-white/80 hover:text-white transition-colors text-sm font-medium">
                Features
              </a>
              <a href="#how-it-works" className="text-white/80 hover:text-white transition-colors text-sm font-medium">
                How to Play
              </a>
              <a href="#leaderboard" className="text-white/80 hover:text-white transition-colors text-sm font-medium">
                Leaderboard
              </a>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" onClick={() => openAuth('login')}>
                Login
              </Button>
              <Button variant="primary" size="sm" onClick={() => openAuth('register')}>
                Play Now
              </Button>
            </div>
          </div>

          <button className="md:hidden text-white">
            <span className="material-symbols-outlined text-3xl">menu</span>
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-20 sm:py-24 md:py-32 relative">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(131,60,246,0.15)_0%,rgba(131,60,246,0)_70%)]" />
        
        <div className="container mx-auto px-4 relative z-10">
          <div className="max-w-6xl mx-auto">
            <div className="flex flex-col gap-10 md:flex-row md:items-center">
              <div className="flex flex-col gap-6 text-center md:text-left md:w-1/2 md:pr-10 animate-slide-up">
                <div className="flex flex-col gap-4">
                  <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black leading-tight tracking-tighter">
                    Where Strategy Meets the Chain
                  </h1>
                  <h2 className="text-white/80 text-base sm:text-lg font-normal leading-normal">
                    The ultimate arena for competitive Tic-Tac-Toe, powered by blockchain for instant, secure rewards.
                  </h2>
                </div>
                <div className="flex flex-wrap gap-3 justify-center md:justify-start">
                  <Button size="lg" onClick={() => openAuth('register')}>
                    Play Now
                  </Button>
                  <Button variant="secondary" size="lg">
                    View Leaderboard
                  </Button>
                </div>
              </div>
              
              <div className="md:w-1/2 animate-fade-in">
                <div
                  className="w-full aspect-square bg-center bg-no-repeat bg-cover rounded-xl"
                  style={{
                    backgroundImage: 'url("https://lh3.googleusercontent.com/aida-public/AB6AXuDWKaik34cQ_Ous3cBIxWnrdAtAlfpBZqO_2zcf4uHkCPSa57VkAnIT5EUdUbyyjW15sY5PYvJQEVtljYIMUSE8YR5WoB1vEABmyk98K_EzMBaqSla-c_j4NHR4DD63BeRPkWII44lSbKnI9NzqxXzzsSB1wNJUXgSv5vWjrQIew35YaXmrMDhZs11SBL8DxS1HDGRmBgMpEImApwPSfx5n7ig7Iaw6ywXOeifQOXvpN5SbfmjaF-06-dLICw76eH7mtsvyx9mdgHE")',
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 sm:py-24">
        <div className="container mx-auto px-4">
          <div className="max-w-6xl mx-auto flex flex-col gap-10">
            <div className="flex flex-col gap-4 text-center animate-slide-up">
              <h1 className="text-3xl sm:text-4xl font-bold leading-tight tracking-tight">
                The Future of Competitive Gaming is Here
              </h1>
              <p className="text-white/80 text-base font-normal leading-normal max-w-2xl mx-auto">
                Experience skill-based gameplay with the security and transparency of blockchain technology.
              </p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="flex flex-col gap-4 rounded-lg border border-white/10 bg-[#231834]/80 p-6 hover:bg-[#231834] transition-colors animate-slide-up">
                <div className="text-primary">
                  <span className="material-symbols-outlined text-3xl">stadia_controller</span>
                </div>
                <div className="flex flex-col gap-1">
                  <h2 className="text-white text-lg font-bold leading-tight">Real-Time Matches</h2>
                  <p className="text-[#a790cb] text-sm font-normal leading-normal">
                    Instantly match with players and engage in live, competitive gameplay.
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-4 rounded-lg border border-white/10 bg-[#231834]/80 p-6 hover:bg-[#231834] transition-colors animate-slide-up [animation-delay:100ms]">
                <div className="text-primary">
                  <span className="material-symbols-outlined text-3xl">emoji_events</span>
                </div>
                <div className="flex flex-col gap-1">
                  <h2 className="text-white text-lg font-bold leading-tight">Skill-Based Rewards</h2>
                  <p className="text-[#a790cb] text-sm font-normal leading-normal">
                    Your strategic victories translate into real, tangible rewards.
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-4 rounded-lg border border-white/10 bg-[#231834]/80 p-6 hover:bg-[#231834] transition-colors animate-slide-up [animation-delay:200ms]">
                <div className="text-primary">
                  <span className="material-symbols-outlined text-3xl">verified_user</span>
                </div>
                <div className="flex flex-col gap-1">
                  <h2 className="text-white text-lg font-bold leading-tight">Blockchain Settlement</h2>
                  <p className="text-[#a790cb] text-sm font-normal leading-normal">
                    Powered by the Canton Network for secure, transparent, and instant on-chain settlement.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-20 sm:py-24">
        <div className="container mx-auto px-4">
          <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
            <div className="flex flex-col animate-slide-up">
              <h2 className="text-white text-3xl sm:text-4xl font-bold leading-tight tracking-tight pb-6">
                How It Works
              </h2>
              
              <div className="grid grid-cols-[40px_1fr] gap-x-4">
                {[
                  { icon: 'account_balance_wallet', title: '1. Connect Wallet', desc: 'Securely connect your preferred crypto wallet to get started.' },
                  { icon: 'swords', title: '2. Find Match', desc: 'Enter the matchmaking queue to get paired with an opponent of similar skill.' },
                  { icon: 'emoji_events', title: '3. Play & Win', desc: 'Outsmart your opponent in a game of Ultimate Tic-Tac-Toe to claim victory.' },
                  { icon: 'receipt_long', title: '4. Settle On-Chain', desc: 'Winnings are instantly and securely transferred to your wallet via the blockchain.' },
                ].map((step, index) => (
                  <React.Fragment key={index}>
                    <div className="flex flex-col items-center gap-2 pt-3">
                      <div className="bg-primary/20 rounded-full p-2 text-primary">
                        <span className="material-symbols-outlined">{step.icon}</span>
                      </div>
                      {index < 3 && <div className="w-[2px] bg-white/10 h-full" />}
                    </div>
                    <div className="flex flex-1 flex-col pt-3 pb-8">
                      <p className="text-white text-lg font-medium leading-normal">{step.title}</p>
                      <p className="text-white/70 text-sm">{step.desc}</p>
                    </div>
                  </React.Fragment>
                ))}
              </div>
            </div>
            
            <div className="hidden md:block animate-fade-in">
              <div
                className="w-full aspect-square bg-center bg-no-repeat bg-cover rounded-xl"
                style={{
                  backgroundImage: 'url("https://lh3.googleusercontent.com/aida-public/AB6AXuBCkAADGbNcEVVWVc1z_LfdHDj1H_HppJBkygglflkg-AUyA8uyDLh7btwmmtqU9qSZZGiSummA6LxGBIgtuQihGhkJUNu-tlS1bHK9UaSmzKzjzakwweWWfNy-ClNqPXOXUtxxYpzSsP82mR38yecDFnF3h7cJ9AosrFMmw5R0WRxz8sgwWynHbCbc_djRJr5exgzsBfMzfhGXKdCnP48y-yoxLJC-SBoOXmBUaatSxptCn1P0VKkt4uinHalqbWw658Hy9REK5ww")',
                }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Leaderboard Preview */}
      <section id="leaderboard" className="py-20 sm:py-24">
        <div className="container mx-auto px-4">
          <div className="max-w-6xl mx-auto flex flex-col gap-8 items-center">
            <div className="text-center animate-slide-up">
              <h2 className="text-white text-3xl sm:text-4xl font-bold leading-tight tracking-tight">
                Top Players
              </h2>
              <p className="text-white/80 mt-2">See who's dominating the arena. Climb the ranks to join them.</p>
            </div>
            
            <div className="w-full max-w-3xl bg-[#231834]/80 border border-white/10 rounded-lg p-6 animate-scale-in">
              <div className="flow-root">
                <div className="-mx-6 -my-6 divide-y divide-white/10">
                  {[
                    { rank: 1, name: 'CryptoKing', amount: '1,250.75', color: 'text-primary' },
                    { rank: 2, name: 'ChainStrategist', amount: '980.50', color: 'text-white/80' },
                    { rank: 3, name: '0xTacTician', amount: '812.25', color: 'text-white/80' },
                    { rank: 4, name: 'GridMaster', amount: '750.00', color: 'text-white/80' },
                    { rank: 5, name: 'Noughts&Crosses', amount: '695.80', color: 'text-white/80' },
                  ].map((player) => (
                    <div key={player.rank} className="flex items-center gap-4 px-6 py-4 hover:bg-white/5 transition-colors">
                      <div className={`w-8 text-center text-lg font-bold ${player.color}`}>{player.rank}</div>
                      <div className="flex-1 font-medium text-white">{player.name}</div>
                      <div className="text-white/80 font-mono">{player.amount} CC</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            
            <Button variant="secondary">View Full Leaderboard</Button>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-20 sm:py-24">
        <div className="container mx-auto px-4">
          <div className="max-w-6xl mx-auto bg-[#231834]/80 rounded-lg p-10 lg:p-16 text-center border border-white/10 animate-scale-in">
            <h2 className="text-3xl lg:text-4xl font-black tracking-tight text-white">
              Ready to Claim Your Throne?
            </h2>
            <p className="mt-4 text-white/80 max-w-xl mx-auto">
              Join thousands of players in the ultimate test of strategy and skill. Your next match is waiting.
            </p>
            <div className="mt-8 flex justify-center">
              <Button size="lg" onClick={() => openAuth('register')}>
                Play Now and Earn
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 mt-20">
        <div className="container mx-auto px-4 py-8">
          <div className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="flex items-center gap-3">
              <Logo className="size-5 text-primary" />
              <p className="text-white/80 text-sm">© 2024 UT³. All rights reserved.</p>
            </div>
            <div className="flex items-center gap-6">
              <a href="#" className="text-white/80 hover:text-white transition-colors text-sm">Terms of Service</a>
              <a href="#" className="text-white/80 hover:text-white transition-colors text-sm">Privacy Policy</a>
              <a href="#" className="text-white/80 hover:text-white transition-colors text-sm">Contact</a>
            </div>
          </div>
        </div>
      </footer>

      {/* Auth Modal */}
      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        defaultMode={authMode}
      />
    </div>
  )
}
