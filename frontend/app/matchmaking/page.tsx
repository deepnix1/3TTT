"use client";

import React, { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Logo from '@/components/Logo';
import Button from '@/components/Button';
import { useAuth } from '@/lib/context/AuthContext';
import { wsClient } from '@/lib/websocket';
import { apiClient } from '@/lib/api';

export default function MatchmakingPage() {
  const [elapsedTime, setElapsedTime] = useState(0);
  const [isCancelling, setIsCancelling] = useState(false);
  const [betAmountUSD, setBetAmountUSD] = useState(25);
  const [betAmountCC, setBetAmountCC] = useState('0.00');
  const [matchStatus, setMatchStatus] = useState<'SEARCHING' | 'FOUND' | 'TIMEOUT'>('SEARCHING');
  const [matchData, setMatchData] = useState<any>(null);
  
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isAuthenticated, isLoading } = useAuth();

  // Get bet amount from URL params (passed from betting-selection)
  useEffect(() => {
    const tier = searchParams.get('tier');
    const cc = searchParams.get('cc');
    if (tier) setBetAmountUSD(parseInt(tier));
    if (cc) setBetAmountCC(cc);
  }, [searchParams]);

  // WebSocket connection and event listeners
  useEffect(() => {
    if (!isAuthenticated || isLoading) {
      return;
    }

    const sessionToken = localStorage.getItem('sessionToken');
    if (!sessionToken) {
      router.push('/');
      return;
    }

    // Connect WebSocket for real-time events
    wsClient.connect(sessionToken).then(() => {
      console.log('[Matchmaking] WebSocket connected');

      // Listen for MATCH_FOUND
      const unsubscribeMatchFound = wsClient.on('MATCH_FOUND', (payload) => {
        console.log('[Matchmaking] MATCH_FOUND:', payload);
        setMatchStatus('FOUND');
        setMatchData(payload);
        
        // Navigate to match-found after brief delay
        setTimeout(() => {
          router.push(`/match-found?gameId=${payload.gameId}`);
        }, 1500);
      });

      // Listen for MATCH_TIMEOUT
      const unsubscribeTimeout = wsClient.on('MATCH_TIMEOUT', (payload) => {
        console.log('[Matchmaking] MATCH_TIMEOUT:', payload);
        setMatchStatus('TIMEOUT');
        
        // Navigate back to dashboard after showing timeout message
        setTimeout(() => {
          router.push('/dashboard');
        }, 3000);
      });

      return () => {
        unsubscribeMatchFound();
        unsubscribeTimeout();
      };
    }).catch((error) => {
      console.error('[Matchmaking] WebSocket connection failed:', error);
    });

    // Timer
    const timer = setInterval(() => {
      setElapsedTime((prev) => prev + 1);
    }, 1000);

    return () => {
      clearInterval(timer);
    };
  }, [isAuthenticated, isLoading, router]);

  const handleCancel = async () => {
    setIsCancelling(true);
    try {
      await apiClient.cancelMatchmaking();
      router.push('/dashboard');
    } catch (error) {
      console.error('[Matchmaking] Cancel failed:', error);
      router.push('/dashboard'); // Navigate anyway
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="relative flex min-h-screen w-full flex-col overflow-x-hidden bg-background-dark font-display text-white">
      <div className="flex h-full grow flex-col">
        <div className="flex flex-1 justify-center px-4 sm:px-8 md:px-10 lg:px-20">
          <div className="flex w-full max-w-6xl flex-col">
            {/* TopNavBar */}
            <header className="flex items-center justify-between whitespace-nowrap border-b border-solid border-white/10 px-0 py-5">
              <Logo />
              <div className="flex items-center gap-4">
                <Button variant="secondary" size="md">
                  Wallet: {user?.vault?.availableBalance ? `${parseFloat(user.vault.availableBalance).toFixed(2)} CC` : '...'}
                </Button>
                <div
                  className="bg-center bg-no-repeat aspect-square bg-cover rounded-full size-10 cursor-pointer"
                  style={{ backgroundImage: `url("${user?.photoURL || ''}")` }}
                ></div>
              </div>
            </header>

            <main className="flex-grow flex items-center justify-center py-12">
              <div className="max-w-2xl w-full">
                {/* Page Header */}
                <div className="text-center mb-12">
                  <h1 className="text-white text-4xl font-black leading-tight tracking-[-0.033em] mb-4">
                    {matchStatus === 'SEARCHING' && 'Finding Your Opponent'}
                    {matchStatus === 'FOUND' && 'Match Found!'}
                    {matchStatus === 'TIMEOUT' && 'No Opponent Found'}
                  </h1>
                  <p className="text-[#a290cb] text-lg font-normal leading-normal">
                    {matchStatus === 'SEARCHING' && 'Searching for a worthy challenger...'}
                    {matchStatus === 'FOUND' && 'Preparing your battle...'}
                    {matchStatus === 'TIMEOUT' && 'Returning you to the dashboard...'}
                  </p>
                </div>

                {/* Radar Animation */}
                <div className="relative w-full aspect-square max-w-md mx-auto mb-12">
                  {/* Outer rings */}
                  <div className="absolute inset-0 rounded-full border-2 border-primary/20"></div>
                  <div className="absolute inset-[10%] rounded-full border-2 border-primary/30"></div>
                  <div className="absolute inset-[20%] rounded-full border-2 border-primary/40"></div>
                  <div className="absolute inset-[30%] rounded-full border-2 border-primary/50"></div>
                  
                  {/* Radar pulse animations */}
                  <div className="absolute inset-0 rounded-full border-2 border-primary animate-radar-pulse"></div>
                  <div className="absolute inset-0 rounded-full border-2 border-magenta animate-radar-pulse" style={{ animationDelay: '1s' }}></div>
                  <div className="absolute inset-0 rounded-full border-2 border-primary animate-radar-pulse" style={{ animationDelay: '2s' }}></div>
                  
                  {/* Center icon */}
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="bg-primary/20 rounded-full p-8">
                      <span className="material-symbols-outlined text-6xl text-primary animate-pulse-slow">
                        person_search
                      </span>
                    </div>
                  </div>

                  {/* Scanning line */}
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-full h-0.5 bg-gradient-to-r from-transparent via-primary to-transparent animate-spin-slow origin-center"></div>
                  </div>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-2 gap-4 mb-8">
                  <div className="bg-[#231834]/80 border border-white/10 rounded-xl p-6 text-center">
                    <div className="text-3xl font-black text-white mb-2">
                      ${betAmountUSD}
                    </div>
                    <div className="text-sm text-[#a290cb]">
                      Stake Tier
                    </div>
                  </div>
                  <div className="bg-[#231834]/80 border border-white/10 rounded-xl p-6 text-center">
                    <div className="text-3xl font-black text-white mb-2">
                      {formatTime(elapsedTime)}
                    </div>
                    <div className="text-sm text-[#a290cb]">
                      Time Elapsed
                    </div>
                  </div>
                </div>

                {/* Info */}
                <div className="bg-[#231834]/80 border border-white/10 rounded-xl p-6 mb-8">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-white font-bold mb-1">Your Stake</div>
                      <div className="text-[#a290cb] text-sm">${betAmountUSD} (~{parseFloat(betAmountCC).toFixed(2)} CC)</div>
                    </div>
                    <div className="text-right">
                      <div className="text-white font-bold mb-1">Potential Win</div>
                      <div className="text-green-400 text-sm font-bold">${(betAmountUSD * 1.9).toFixed(2)}</div>
                    </div>
                  </div>
                </div>

                {/* Cancel Button */}
                <Button
                  variant="destructive"
                  size="lg"
                  fullWidth
                  onClick={handleCancel}
                  disabled={isCancelling}
                >
                  {isCancelling ? 'Cancelling...' : 'Cancel Search'}
                </Button>

                {/* Tips */}
                <div className="mt-8 text-center">
                  <p className="text-[#a290cb] text-sm">
                    💡 <span className="font-semibold">Pro Tip:</span> Average match time is under 30 seconds
                  </p>
                </div>
              </div>
            </main>
          </div>
        </div>
      </div>
    </div>
  );
}



import React, { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Logo from '@/components/Logo';
import Button from '@/components/Button';
import { useAuth } from '@/lib/context/AuthContext';
import { wsClient } from '@/lib/websocket';
import { apiClient } from '@/lib/api';

export default function MatchmakingPage() {
  const [elapsedTime, setElapsedTime] = useState(0);
  const [isCancelling, setIsCancelling] = useState(false);
  const [betAmountUSD, setBetAmountUSD] = useState(25);
  const [betAmountCC, setBetAmountCC] = useState('0.00');
  const [matchStatus, setMatchStatus] = useState<'SEARCHING' | 'FOUND' | 'TIMEOUT'>('SEARCHING');
  const [matchData, setMatchData] = useState<any>(null);
  
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isAuthenticated, isLoading } = useAuth();

  // Get bet amount from URL params (passed from betting-selection)
  useEffect(() => {
    const tier = searchParams.get('tier');
    const cc = searchParams.get('cc');
    if (tier) setBetAmountUSD(parseInt(tier));
    if (cc) setBetAmountCC(cc);
  }, [searchParams]);

  // WebSocket connection and event listeners
  useEffect(() => {
    if (!isAuthenticated || isLoading) {
      return;
    }

    const sessionToken = localStorage.getItem('sessionToken');
    if (!sessionToken) {
      router.push('/');
      return;
    }

    // Connect WebSocket for real-time events
    wsClient.connect(sessionToken).then(() => {
      console.log('[Matchmaking] WebSocket connected');

      // Listen for MATCH_FOUND
      const unsubscribeMatchFound = wsClient.on('MATCH_FOUND', (payload) => {
        console.log('[Matchmaking] MATCH_FOUND:', payload);
        setMatchStatus('FOUND');
        setMatchData(payload);
        
        // Navigate to match-found after brief delay
        setTimeout(() => {
          router.push(`/match-found?gameId=${payload.gameId}`);
        }, 1500);
      });

      // Listen for MATCH_TIMEOUT
      const unsubscribeTimeout = wsClient.on('MATCH_TIMEOUT', (payload) => {
        console.log('[Matchmaking] MATCH_TIMEOUT:', payload);
        setMatchStatus('TIMEOUT');
        
        // Navigate back to dashboard after showing timeout message
        setTimeout(() => {
          router.push('/dashboard');
        }, 3000);
      });

      return () => {
        unsubscribeMatchFound();
        unsubscribeTimeout();
      };
    }).catch((error) => {
      console.error('[Matchmaking] WebSocket connection failed:', error);
    });

    // Timer
    const timer = setInterval(() => {
      setElapsedTime((prev) => prev + 1);
    }, 1000);

    return () => {
      clearInterval(timer);
    };
  }, [isAuthenticated, isLoading, router]);

  const handleCancel = async () => {
    setIsCancelling(true);
    try {
      await apiClient.cancelMatchmaking();
      router.push('/dashboard');
    } catch (error) {
      console.error('[Matchmaking] Cancel failed:', error);
      router.push('/dashboard'); // Navigate anyway
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="relative flex min-h-screen w-full flex-col overflow-x-hidden bg-background-dark font-display text-white">
      <div className="flex h-full grow flex-col">
        <div className="flex flex-1 justify-center px-4 sm:px-8 md:px-10 lg:px-20">
          <div className="flex w-full max-w-6xl flex-col">
            {/* TopNavBar */}
            <header className="flex items-center justify-between whitespace-nowrap border-b border-solid border-white/10 px-0 py-5">
              <Logo />
              <div className="flex items-center gap-4">
                <Button variant="secondary" size="md">
                  Wallet: {user?.vault?.availableBalance ? `${parseFloat(user.vault.availableBalance).toFixed(2)} CC` : '...'}
                </Button>
                <div
                  className="bg-center bg-no-repeat aspect-square bg-cover rounded-full size-10 cursor-pointer"
                  style={{ backgroundImage: `url("${user?.photoURL || ''}")` }}
                ></div>
              </div>
            </header>

            <main className="flex-grow flex items-center justify-center py-12">
              <div className="max-w-2xl w-full">
                {/* Page Header */}
                <div className="text-center mb-12">
                  <h1 className="text-white text-4xl font-black leading-tight tracking-[-0.033em] mb-4">
                    {matchStatus === 'SEARCHING' && 'Finding Your Opponent'}
                    {matchStatus === 'FOUND' && 'Match Found!'}
                    {matchStatus === 'TIMEOUT' && 'No Opponent Found'}
                  </h1>
                  <p className="text-[#a290cb] text-lg font-normal leading-normal">
                    {matchStatus === 'SEARCHING' && 'Searching for a worthy challenger...'}
                    {matchStatus === 'FOUND' && 'Preparing your battle...'}
                    {matchStatus === 'TIMEOUT' && 'Returning you to the dashboard...'}
                  </p>
                </div>

                {/* Radar Animation */}
                <div className="relative w-full aspect-square max-w-md mx-auto mb-12">
                  {/* Outer rings */}
                  <div className="absolute inset-0 rounded-full border-2 border-primary/20"></div>
                  <div className="absolute inset-[10%] rounded-full border-2 border-primary/30"></div>
                  <div className="absolute inset-[20%] rounded-full border-2 border-primary/40"></div>
                  <div className="absolute inset-[30%] rounded-full border-2 border-primary/50"></div>
                  
                  {/* Radar pulse animations */}
                  <div className="absolute inset-0 rounded-full border-2 border-primary animate-radar-pulse"></div>
                  <div className="absolute inset-0 rounded-full border-2 border-magenta animate-radar-pulse" style={{ animationDelay: '1s' }}></div>
                  <div className="absolute inset-0 rounded-full border-2 border-primary animate-radar-pulse" style={{ animationDelay: '2s' }}></div>
                  
                  {/* Center icon */}
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="bg-primary/20 rounded-full p-8">
                      <span className="material-symbols-outlined text-6xl text-primary animate-pulse-slow">
                        person_search
                      </span>
                    </div>
                  </div>

                  {/* Scanning line */}
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-full h-0.5 bg-gradient-to-r from-transparent via-primary to-transparent animate-spin-slow origin-center"></div>
                  </div>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-2 gap-4 mb-8">
                  <div className="bg-[#231834]/80 border border-white/10 rounded-xl p-6 text-center">
                    <div className="text-3xl font-black text-white mb-2">
                      ${betAmountUSD}
                    </div>
                    <div className="text-sm text-[#a290cb]">
                      Stake Tier
                    </div>
                  </div>
                  <div className="bg-[#231834]/80 border border-white/10 rounded-xl p-6 text-center">
                    <div className="text-3xl font-black text-white mb-2">
                      {formatTime(elapsedTime)}
                    </div>
                    <div className="text-sm text-[#a290cb]">
                      Time Elapsed
                    </div>
                  </div>
                </div>

                {/* Info */}
                <div className="bg-[#231834]/80 border border-white/10 rounded-xl p-6 mb-8">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-white font-bold mb-1">Your Stake</div>
                      <div className="text-[#a290cb] text-sm">${betAmountUSD} (~{parseFloat(betAmountCC).toFixed(2)} CC)</div>
                    </div>
                    <div className="text-right">
                      <div className="text-white font-bold mb-1">Potential Win</div>
                      <div className="text-green-400 text-sm font-bold">${(betAmountUSD * 1.9).toFixed(2)}</div>
                    </div>
                  </div>
                </div>

                {/* Cancel Button */}
                <Button
                  variant="destructive"
                  size="lg"
                  fullWidth
                  onClick={handleCancel}
                  disabled={isCancelling}
                >
                  {isCancelling ? 'Cancelling...' : 'Cancel Search'}
                </Button>

                {/* Tips */}
                <div className="mt-8 text-center">
                  <p className="text-[#a290cb] text-sm">
                    💡 <span className="font-semibold">Pro Tip:</span> Average match time is under 30 seconds
                  </p>
                </div>
              </div>
            </main>
          </div>
        </div>
      </div>
    </div>
  );
}


