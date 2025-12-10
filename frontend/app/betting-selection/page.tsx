"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Logo from '@/components/Logo';
import Button from '@/components/Button';
import { useAuth } from '@/lib/context/AuthContext';
import { apiClient } from '@/lib/api';

interface PriceTier {
  usdTier: number;
  ccAmount: string;
  ccAmountFormatted: string;
  label: string;
}

interface PriceData {
  priceUsdPerCC: string;
  priceFormatted: string;
  source: string;
  change24h?: number;
  tiers: PriceTier[];
}

export default function BettingSelectionPage() {
  const [selectedTier, setSelectedTier] = useState<number | null>(25);
  const [isLoading, setIsLoading] = useState(false);
  const [priceData, setPriceData] = useState<PriceData | null>(null);
  const [priceLoading, setPriceLoading] = useState(true);
  const [priceError, setPriceError] = useState<string | null>(null);
  const router = useRouter();
  const { user } = useAuth();

  // Fetch live CC price on mount and every 30 seconds
  useEffect(() => {
    const fetchPrices = async () => {
      try {
        setPriceLoading(true);
        const response = await apiClient.getPriceTiers();
        if (response.success) {
          setPriceData(response);
          setPriceError(null);
        }
      } catch (error: any) {
        console.error('Failed to fetch prices:', error);
        setPriceError('Unable to fetch live prices');
      } finally {
        setPriceLoading(false);
      }
    };

    fetchPrices();
    const interval = setInterval(fetchPrices, 30000); // Refresh every 30 seconds

    return () => clearInterval(interval);
  }, []);

  // Get CC amount for selected tier
  const getSelectedTierCC = () => {
    if (!priceData || !selectedTier) return '0';
    const tier = priceData.tiers.find(t => t.usdTier === selectedTier);
    return tier?.ccAmountFormatted || '0';
  };

  const handleConfirm = async () => {
    if (!selectedTier || !priceData) return;
    
    setIsLoading(true);
    try {
      // Get CC amount for selected tier
      const tier = priceData.tiers.find(t => t.usdTier === selectedTier);
      if (!tier) {
        alert('Invalid tier selected');
        return;
      }

      // Enter matchmaking (NO PRIVATE KEY required - only session token)
      await apiClient.enterMatchmaking(selectedTier, tier.ccAmount);
      
      // Navigate to matchmaking search screen with params
      router.push(`/matchmaking?tier=${selectedTier}&cc=${tier.ccAmount}`);
    } catch (error: any) {
      console.error('Failed to enter matchmaking:', error);
      
      const errorMessage = error.response?.data?.error?.message || 'Failed to enter matchmaking';
      alert(errorMessage);
    } finally {
      setIsLoading(false);
    }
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
                  Wallet: 1.25 ETH
                </Button>
                <div
                  className="bg-center bg-no-repeat aspect-square bg-cover rounded-full size-10 cursor-pointer"
                  style={{ backgroundImage: 'url("https://lh3.googleusercontent.com/aida-public/AB6AXuDecZhw8ORFSbvvLkqMSWFT9pqg5qs-ZSchDsoke4b9L-XYdywyPB4qDYU5aP6rTlxWe75n_AJV7QcsxuX14RvxfUWJt0ybL9whUVn2fsYPDSJhCEL0XrepfmKWfkE0Y-y812RDhM_sYxss2qrIErnzU4U0xKq0D5UEr8Hh3gLrwob-6H2UVFnGJqUyEIixSUKlYgScbQkhIR6llVB5Xm7n-VNKwBh64QsxnslMKvgqvrO2dquKdHdFOKXZfyXAvay48Mnp2v-elp1ewSj8ixuJxEEDElY3_sdQFwDiCk")' }}
                ></div>
              </div>
            </header>

            <main className="flex-grow py-12">
              <div className="max-w-4xl mx-auto">
                {/* Page Header */}
                <div className="text-center mb-12">
                  <h1 className="text-white text-4xl font-black leading-tight tracking-[-0.033em] mb-4">
                    Choose Your Stake
                  </h1>
                  <p className="text-[#a290cb] text-lg font-normal leading-normal">
                    Select your wager amount to enter the arena. Higher stakes, higher rewards.
                  </p>
                  
                  {priceError && (
                    <div className="mt-4 text-red-400 text-sm">{priceError}</div>
                  )}
                </div>

                {/* Stake Tier Grid */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                  {priceLoading ? (
                    // Loading skeleton
                    Array.from({ length: 8 }).map((_, i) => (
                      <div key={i} className="rounded-xl p-6 border-2 border-white/10 bg-[#231834]/80 animate-pulse">
                        <div className="h-8 bg-white/10 rounded mb-2"></div>
                        <div className="h-4 bg-white/10 rounded w-2/3 mx-auto"></div>
                      </div>
                    ))
                  ) : priceData ? (
                    priceData.tiers.map((tier) => (
                      <div
                        key={tier.usdTier}
                        onClick={() => setSelectedTier(tier.usdTier)}
                        className={`
                          relative cursor-pointer rounded-xl p-6 border-2 transition-all duration-300
                          ${selectedTier === tier.usdTier
                            ? 'border-primary bg-primary/20 shadow-[0_0_30px_0_rgba(131,60,246,0.4)]'
                            : 'border-white/10 bg-[#231834]/80 hover:border-primary/50'
                          }
                        `}
                      >
                        {tier.usdTier === 25 && (
                          <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                            <span className="bg-primary px-3 py-1 rounded-full text-xs font-bold">
                              POPULAR
                            </span>
                          </div>
                        )}
                        <div className="text-center">
                          <div className="text-3xl font-black text-white mb-2">
                            {tier.label}
                          </div>
                          <div className="text-sm text-[#a290cb]">
                            {tier.ccAmountFormatted} CC
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="col-span-4 text-center text-[#a290cb] py-8">
                      Unable to load stake tiers. Please refresh the page.
                    </div>
                  )}
                </div>

                {/* Info Box */}
                <div className="bg-[#231834]/80 border border-white/10 rounded-xl p-6 mb-8">
                  <div className="flex items-start gap-4">
                    <div className="text-primary mt-1">
                      <span className="material-symbols-outlined text-2xl">info</span>
                    </div>
                    <div className="flex-1">
                      <h3 className="text-white font-bold mb-2">How It Works</h3>
                      <ul className="text-[#a290cb] text-sm space-y-2">
                        <li>• Your stake is locked in your vault until the match concludes</li>
                        <li>• Winner takes 95% of the total pot (5% platform fee)</li>
                        <li>• All transactions are secured on the Canton Network</li>
                        <li>• Instant settlement upon match completion</li>
                      </ul>
                    </div>
                  </div>
                </div>

                {/* Selected Stake Summary */}
                {selectedTier && priceData && (
                  <div className="bg-[#161023] border border-primary/30 rounded-xl p-6 mb-8">
                    <div className="flex justify-between items-center mb-4">
                      <span className="text-[#a290cb]">Your Stake:</span>
                      <div className="text-right">
                        <span className="text-white text-2xl font-bold">${selectedTier}</span>
                        <span className="text-[#a290cb] text-sm ml-2">({getSelectedTierCC()} CC)</span>
                      </div>
                    </div>
                    <div className="flex justify-between items-center mb-4">
                      <span className="text-[#a290cb]">Potential Winnings:</span>
                      <span className="text-green-400 text-2xl font-bold">${(selectedTier * 1.9).toFixed(2)}</span>
                    </div>
                    <div className="border-t border-white/10 pt-4 space-y-2">
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-[#a290cb]">Platform Fee (5%):</span>
                        <span className="text-[#a290cb]">${(selectedTier * 0.1).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-[#a290cb]">CC Price:</span>
                        <span className="text-[#a290cb]">{priceData.priceFormatted}</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex gap-4">
                  <Button
                    variant="secondary"
                    size="lg"
                    fullWidth
                    onClick={() => router.back()}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="primary"
                    size="lg"
                    fullWidth
                    onClick={handleConfirm}
                    disabled={!selectedTier || isLoading}
                  >
                    {isLoading ? 'Processing...' : 'Confirm & Find Match'}
                  </Button>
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
import { useRouter } from 'next/navigation';
import Logo from '@/components/Logo';
import Button from '@/components/Button';
import { useAuth } from '@/lib/context/AuthContext';
import { apiClient } from '@/lib/api';

interface PriceTier {
  usdTier: number;
  ccAmount: string;
  ccAmountFormatted: string;
  label: string;
}

interface PriceData {
  priceUsdPerCC: string;
  priceFormatted: string;
  source: string;
  change24h?: number;
  tiers: PriceTier[];
}

export default function BettingSelectionPage() {
  const [selectedTier, setSelectedTier] = useState<number | null>(25);
  const [isLoading, setIsLoading] = useState(false);
  const [priceData, setPriceData] = useState<PriceData | null>(null);
  const [priceLoading, setPriceLoading] = useState(true);
  const [priceError, setPriceError] = useState<string | null>(null);
  const router = useRouter();
  const { user } = useAuth();

  // Fetch live CC price on mount and every 30 seconds
  useEffect(() => {
    const fetchPrices = async () => {
      try {
        setPriceLoading(true);
        const response = await apiClient.getPriceTiers();
        if (response.success) {
          setPriceData(response);
          setPriceError(null);
        }
      } catch (error: any) {
        console.error('Failed to fetch prices:', error);
        setPriceError('Unable to fetch live prices');
      } finally {
        setPriceLoading(false);
      }
    };

    fetchPrices();
    const interval = setInterval(fetchPrices, 30000); // Refresh every 30 seconds

    return () => clearInterval(interval);
  }, []);

  // Get CC amount for selected tier
  const getSelectedTierCC = () => {
    if (!priceData || !selectedTier) return '0';
    const tier = priceData.tiers.find(t => t.usdTier === selectedTier);
    return tier?.ccAmountFormatted || '0';
  };

  const handleConfirm = async () => {
    if (!selectedTier || !priceData) return;
    
    setIsLoading(true);
    try {
      // Get CC amount for selected tier
      const tier = priceData.tiers.find(t => t.usdTier === selectedTier);
      if (!tier) {
        alert('Invalid tier selected');
        return;
      }

      // Enter matchmaking (NO PRIVATE KEY required - only session token)
      await apiClient.enterMatchmaking(selectedTier, tier.ccAmount);
      
      // Navigate to matchmaking search screen with params
      router.push(`/matchmaking?tier=${selectedTier}&cc=${tier.ccAmount}`);
    } catch (error: any) {
      console.error('Failed to enter matchmaking:', error);
      
      const errorMessage = error.response?.data?.error?.message || 'Failed to enter matchmaking';
      alert(errorMessage);
    } finally {
      setIsLoading(false);
    }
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
                  Wallet: 1.25 ETH
                </Button>
                <div
                  className="bg-center bg-no-repeat aspect-square bg-cover rounded-full size-10 cursor-pointer"
                  style={{ backgroundImage: 'url("https://lh3.googleusercontent.com/aida-public/AB6AXuDecZhw8ORFSbvvLkqMSWFT9pqg5qs-ZSchDsoke4b9L-XYdywyPB4qDYU5aP6rTlxWe75n_AJV7QcsxuX14RvxfUWJt0ybL9whUVn2fsYPDSJhCEL0XrepfmKWfkE0Y-y812RDhM_sYxss2qrIErnzU4U0xKq0D5UEr8Hh3gLrwob-6H2UVFnGJqUyEIixSUKlYgScbQkhIR6llVB5Xm7n-VNKwBh64QsxnslMKvgqvrO2dquKdHdFOKXZfyXAvay48Mnp2v-elp1ewSj8ixuJxEEDElY3_sdQFwDiCk")' }}
                ></div>
              </div>
            </header>

            <main className="flex-grow py-12">
              <div className="max-w-4xl mx-auto">
                {/* Page Header */}
                <div className="text-center mb-12">
                  <h1 className="text-white text-4xl font-black leading-tight tracking-[-0.033em] mb-4">
                    Choose Your Stake
                  </h1>
                  <p className="text-[#a290cb] text-lg font-normal leading-normal">
                    Select your wager amount to enter the arena. Higher stakes, higher rewards.
                  </p>
                  
                  {priceError && (
                    <div className="mt-4 text-red-400 text-sm">{priceError}</div>
                  )}
                </div>

                {/* Stake Tier Grid */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                  {priceLoading ? (
                    // Loading skeleton
                    Array.from({ length: 8 }).map((_, i) => (
                      <div key={i} className="rounded-xl p-6 border-2 border-white/10 bg-[#231834]/80 animate-pulse">
                        <div className="h-8 bg-white/10 rounded mb-2"></div>
                        <div className="h-4 bg-white/10 rounded w-2/3 mx-auto"></div>
                      </div>
                    ))
                  ) : priceData ? (
                    priceData.tiers.map((tier) => (
                      <div
                        key={tier.usdTier}
                        onClick={() => setSelectedTier(tier.usdTier)}
                        className={`
                          relative cursor-pointer rounded-xl p-6 border-2 transition-all duration-300
                          ${selectedTier === tier.usdTier
                            ? 'border-primary bg-primary/20 shadow-[0_0_30px_0_rgba(131,60,246,0.4)]'
                            : 'border-white/10 bg-[#231834]/80 hover:border-primary/50'
                          }
                        `}
                      >
                        {tier.usdTier === 25 && (
                          <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                            <span className="bg-primary px-3 py-1 rounded-full text-xs font-bold">
                              POPULAR
                            </span>
                          </div>
                        )}
                        <div className="text-center">
                          <div className="text-3xl font-black text-white mb-2">
                            {tier.label}
                          </div>
                          <div className="text-sm text-[#a290cb]">
                            {tier.ccAmountFormatted} CC
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="col-span-4 text-center text-[#a290cb] py-8">
                      Unable to load stake tiers. Please refresh the page.
                    </div>
                  )}
                </div>

                {/* Info Box */}
                <div className="bg-[#231834]/80 border border-white/10 rounded-xl p-6 mb-8">
                  <div className="flex items-start gap-4">
                    <div className="text-primary mt-1">
                      <span className="material-symbols-outlined text-2xl">info</span>
                    </div>
                    <div className="flex-1">
                      <h3 className="text-white font-bold mb-2">How It Works</h3>
                      <ul className="text-[#a290cb] text-sm space-y-2">
                        <li>• Your stake is locked in your vault until the match concludes</li>
                        <li>• Winner takes 95% of the total pot (5% platform fee)</li>
                        <li>• All transactions are secured on the Canton Network</li>
                        <li>• Instant settlement upon match completion</li>
                      </ul>
                    </div>
                  </div>
                </div>

                {/* Selected Stake Summary */}
                {selectedTier && priceData && (
                  <div className="bg-[#161023] border border-primary/30 rounded-xl p-6 mb-8">
                    <div className="flex justify-between items-center mb-4">
                      <span className="text-[#a290cb]">Your Stake:</span>
                      <div className="text-right">
                        <span className="text-white text-2xl font-bold">${selectedTier}</span>
                        <span className="text-[#a290cb] text-sm ml-2">({getSelectedTierCC()} CC)</span>
                      </div>
                    </div>
                    <div className="flex justify-between items-center mb-4">
                      <span className="text-[#a290cb]">Potential Winnings:</span>
                      <span className="text-green-400 text-2xl font-bold">${(selectedTier * 1.9).toFixed(2)}</span>
                    </div>
                    <div className="border-t border-white/10 pt-4 space-y-2">
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-[#a290cb]">Platform Fee (5%):</span>
                        <span className="text-[#a290cb]">${(selectedTier * 0.1).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between items-center text-sm">
                        <span className="text-[#a290cb]">CC Price:</span>
                        <span className="text-[#a290cb]">{priceData.priceFormatted}</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex gap-4">
                  <Button
                    variant="secondary"
                    size="lg"
                    fullWidth
                    onClick={() => router.back()}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="primary"
                    size="lg"
                    fullWidth
                    onClick={handleConfirm}
                    disabled={!selectedTier || isLoading}
                  >
                    {isLoading ? 'Processing...' : 'Confirm & Find Match'}
                  </Button>
                </div>
              </div>
            </main>
          </div>
        </div>
      </div>
    </div>
  );
}


