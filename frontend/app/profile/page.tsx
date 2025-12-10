"use client";

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Logo from '@/components/Logo';
import Button from '@/components/Button';
import { useAuth } from '@/lib/context/AuthContext';
import { apiClient } from '@/lib/api';
import { wsClient } from '@/lib/websocket';

export default function ProfilePage() {
  const router = useRouter();
  const { user, logout, refreshUser } = useAuth();
  const [activeTab, setActiveTab] = useState<'stats' | 'settings' | 'security'>('stats');
  const [username, setUsername] = useState(user?.displayName || '');
  const [avatarUrl, setAvatarUrl] = useState(user?.photoURL || '');
  const [saving, setSaving] = useState(false);
  const [stats, setStats] = useState({
    totalGames: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    winRate: 0,
    totalEarnings: 0,
    bestStreak: 0,
    currentStreak: 0,
    partyId: '',
    publicKey: '',
  });
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadProfile = async () => {
    try {
      const res = await apiClient.getProfile();
      const p = res.user;
      setUsername(p.username || p.displayName || user?.displayName || '');
      setAvatarUrl(p.avatarUrl || p.photoURL || '');
      setStats({
        totalGames: p.totalGames ?? 0,
        wins: p.wins ?? 0,
        losses: p.losses ?? 0,
        draws: p.draws ?? 0,
        winRate: p.winRate ?? 0,
        totalEarnings: p.totalEarnings ?? 0,
        bestStreak: p.bestStreak ?? 0,
        currentStreak: p.currentStreak ?? 0,
        partyId: p.partyId ?? '',
        publicKey: p.publicKey ?? '',
      });
    } catch (err) {
      console.error('Failed to load profile', err);
    }
  };

  useEffect(() => {
    loadProfile();
    const off = wsClient.on('GAME_FINISHED', () => {
      loadProfile();
    });
    return () => {
      off?.();
    };
  }, []);

  const highlights = [
    { title: 'Best Streak', value: stats.bestStreak.toString(), desc: 'Longest consecutive wins' },
    { title: 'Current Streak', value: stats.currentStreak.toString(), desc: 'Ongoing win streak' },
    { title: 'Total Earnings', value: `${stats.totalEarnings.toFixed(2)} CC`, desc: 'Net winnings' },
  ];

  return (
    <div className="relative flex min-h-screen w-full flex-col overflow-x-hidden bg-background-dark font-display text-white">
      <div className="flex h-full grow flex-col">
        <div className="flex flex-1 justify-center px-4 sm:px-8 md:px-10 lg:px-20">
          <div className="flex w-full max-w-6xl flex-col">
            {/* TopNavBar */}
            <header className="flex items-center justify-between whitespace-nowrap border-b border-solid border-white/10 px-0 py-5">
              <Logo />
              <div className="flex items-center gap-4">
                <Button variant="secondary" size="md" onClick={() => router.push('/dashboard')}>
                  Back to Dashboard
                </Button>
              </div>
            </header>

            <main className="flex-grow py-12">
              <div className="max-w-5xl mx-auto">
                {/* Profile Header */}
                <div className="bg-[#231834]/80 border border-white/10 rounded-xl p-8 mb-8">
                  <div className="flex flex-col md:flex-row items-center gap-6">
                    <div className="relative">
                      <div
                        className="bg-center bg-no-repeat aspect-square bg-cover rounded-full size-32 border-4 border-primary"
                        style={{ backgroundImage: `url("${avatarUrl || user?.photoURL || 'https://ui-avatars.com/api/?name=Player&background=833cf6&color=fff'}")` }}
                      ></div>
                      <button
                        onClick={() => fileInputRef.current?.click()}
                        className="absolute bottom-0 right-0 bg-primary rounded-full p-2 border-2 border-background-dark hover:bg-primary/80 transition-colors"
                      >
                        <span className="material-symbols-outlined text-sm">edit</span>
                      </button>
                      <input
                        type="file"
                        accept="image/*"
                        ref={fileInputRef}
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = async () => {
                            try {
                              const base64 = reader.result as string;
                              await apiClient.updateAvatar({ avatarBase64: base64 });
                              await loadProfile();
                            } catch (err: any) {
                              console.error('Avatar upload failed', err);
                              alert(err?.response?.data?.error?.message || 'Avatar upload failed');
                            }
                          };
                          reader.readAsDataURL(file);
                        }}
                      />
                    </div>
                    <div className="flex-1 text-center md:text-left">
                      <h1 className="text-white text-3xl font-black mb-2">{username || user?.email?.split('@')[0] || 'Player'}</h1>
                      <p className="text-[#a290cb] mb-2">{user?.email || 'Not signed in'}</p>
                      <p className="text-[#a290cb] text-sm">Party ID: {stats.partyId || '—'}</p>
                      <div className="flex flex-wrap gap-2 justify-center md:justify-start">
                        <div className="bg-primary/20 border border-primary/50 rounded-lg px-4 py-2">
                          <span className="text-primary font-bold">Win Rate: {(stats.winRate * 100).toFixed(0)}%</span>
                        </div>
                        <div className="bg-green-500/20 border border-green-500/50 rounded-lg px-4 py-2">
                          <span className="text-green-400 font-bold">P/L: {stats.totalEarnings} CC</span>
                        </div>
                        <div className="bg-yellow-500/20 border border-yellow-500/50 rounded-lg px-4 py-2">
                          <span className="text-yellow-400 font-bold">Games: {stats.totalGames}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Tabs */}
                <div className="bg-[#231834]/80 border border-white/10 rounded-xl overflow-hidden">
                  <div className="flex border-b border-white/10">
                    <button
                      onClick={() => setActiveTab('stats')}
                      className={`flex-1 px-6 py-4 text-sm font-bold transition-colors ${
                        activeTab === 'stats' ? 'bg-primary/20 text-white border-b-2 border-primary' : 'text-[#a290cb] hover:bg-white/5'
                      }`}
                    >
                      Statistics
                    </button>
                    <button
                      onClick={() => setActiveTab('settings')}
                      className={`flex-1 px-6 py-4 text-sm font-bold transition-colors ${
                        activeTab === 'settings' ? 'bg-primary/20 text-white border-b-2 border-primary' : 'text-[#a290cb] hover:bg-white/5'
                      }`}
                    >
                      Settings
                    </button>
                    <button
                      onClick={() => setActiveTab('security')}
                      className={`flex-1 px-6 py-4 text-sm font-bold transition-colors ${
                        activeTab === 'security' ? 'bg-primary/20 text-white border-b-2 border-primary' : 'text-[#a290cb] hover:bg-white/5'
                      }`}
                    >
                      Security
                    </button>
                  </div>

                  <div className="p-6">
                    {/* Stats Tab */}
                    {activeTab === 'stats' && (
                      <div className="space-y-6">
                        {/* Stats Grid */}
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                          <div className="bg-[#161023]/50 rounded-xl p-6 text-center">
                            <div className="text-white text-3xl font-black mb-2">{stats.totalGames}</div>
                            <div className="text-[#a290cb] text-sm">Total Games</div>
                          </div>
                          <div className="bg-[#161023]/50 rounded-xl p-6 text-center">
                            <div className="text-green-400 text-3xl font-black mb-2">{stats.wins}</div>
                            <div className="text-[#a290cb] text-sm">Wins</div>
                          </div>
                          <div className="bg-[#161023]/50 rounded-xl p-6 text-center">
                            <div className="text-red-400 text-3xl font-black mb-2">{stats.losses}</div>
                            <div className="text-[#a290cb] text-sm">Losses</div>
                          </div>
                          <div className="bg-[#161023]/50 rounded-xl p-6 text-center">
                            <div className="text-yellow-400 text-3xl font-black mb-2">{stats.draws}</div>
                            <div className="text-[#a290cb] text-sm">Draws</div>
                          </div>
                        </div>

                        {/* Performance */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div className="bg-[#161023]/50 rounded-xl p-6">
                            <div className="text-[#a290cb] text-sm mb-2">Win Rate</div>
                            <div className="text-white text-4xl font-black mb-2">{stats.winRate}%</div>
                            <div className="w-full bg-white/10 rounded-full h-2">
                              <div className="bg-green-400 h-2 rounded-full" style={{ width: `${stats.winRate}%` }}></div>
                            </div>
                          </div>
                          <div className="bg-[#161023]/50 rounded-xl p-6">
                            <div className="text-[#a290cb] text-sm mb-2">Total Earnings</div>
                            <div className="text-green-400 text-4xl font-black">+{stats.totalEarnings}</div>
                            <div className="text-[#a290cb] text-sm">ETH</div>
                          </div>
                          <div className="bg-[#161023]/50 rounded-xl p-6">
                            <div className="text-[#a290cb] text-sm mb-2">Best Streak</div>
                            <div className="text-yellow-400 text-4xl font-black">{stats.bestStreak}</div>
                            <div className="text-[#a290cb] text-sm">Consecutive Wins</div>
                          </div>
                        </div>

                        {/* Highlights (replace recent matches to avoid duplication) */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          {highlights.map((item, idx) => (
                            <div key={idx} className="bg-[#161023]/50 rounded-xl p-6 border border-white/5">
                              <div className="text-[#a290cb] text-sm mb-2">{item.title}</div>
                              <div className="text-white text-3xl font-black mb-2">{item.value}</div>
                              <div className="text-[#a290cb] text-sm">{item.desc}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Settings Tab */}
                    {activeTab === 'settings' && (
                      <div className="max-w-2xl mx-auto space-y-6">
                        <div>
                          <h3 className="text-white font-bold mb-4">Profile Settings</h3>
                          <div className="space-y-4">
                            <div>
                              <label className="text-[#a290cb] text-sm mb-2 block">Username</label>
                              <input
                                type="text"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                className="w-full bg-[#161023] border border-white/20 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-primary"
                              />
                            </div>
                            <div>
                              <label className="text-[#a290cb] text-sm mb-2 block">Avatar URL</label>
                              <input
                                type="url"
                                value={avatarUrl}
                                onChange={(e) => setAvatarUrl(e.target.value)}
                                className="w-full bg-[#161023] border border-white/20 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-primary"
                                placeholder="https://example.com/avatar.png"
                              />
                            </div>
                            <Button
                              variant="primary"
                              size="lg"
                              fullWidth
                              disabled={saving}
                              onClick={async () => {
                                setSaving(true);
                                try {
                                  if (username) {
                                    await apiClient.updateUsername(username);
                                  }
                                  if (avatarUrl) {
                                    await apiClient.updateAvatar({ avatarUrl });
                                  }
                                  await refreshUser();
                                  await loadProfile();
                                } catch (err: any) {
                                  console.error('Profile update failed', err);
                                  alert(err?.response?.data?.error?.message || 'Failed to update profile');
                                } finally {
                                  setSaving(false);
                                }
                              }}
                            >
                              {saving ? 'Saving...' : 'Save Changes'}
                            </Button>
                          </div>
                        </div>

                        <div>
                          <h3 className="text-white font-bold mb-4">Preferences</h3>
                          <div className="space-y-4">
                            <div className="flex items-center justify-between bg-[#161023]/50 rounded-lg p-4">
                              <div>
                                <div className="text-white font-bold">Email Notifications</div>
                                <div className="text-[#a290cb] text-sm">Receive updates about your games</div>
                              </div>
                              <label className="relative inline-flex items-center cursor-pointer">
                                <input type="checkbox" className="sr-only peer" defaultChecked />
                                <div className="w-11 h-6 bg-white/10 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                              </label>
                            </div>
                            <div className="flex items-center justify-between bg-[#161023]/50 rounded-lg p-4">
                              <div>
                                <div className="text-white font-bold">Sound Effects</div>
                                <div className="text-[#a290cb] text-sm">Play sounds during gameplay</div>
                              </div>
                              <label className="relative inline-flex items-center cursor-pointer">
                                <input type="checkbox" className="sr-only peer" defaultChecked />
                                <div className="w-11 h-6 bg-white/10 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                              </label>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Security Tab */}
                    {activeTab === 'security' && (
                      <div className="max-w-2xl mx-auto space-y-6">
                        <div>
                          <h3 className="text-white font-bold mb-4">Change Password</h3>
                          <div className="space-y-4">
                            <div>
                              <label className="text-[#a290cb] text-sm mb-2 block">Current Password</label>
                              <input
                                type="password"
                                className="w-full bg-[#161023] border border-white/20 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-primary"
                              />
                            </div>
                            <div>
                              <label className="text-[#a290cb] text-sm mb-2 block">New Password</label>
                              <input
                                type="password"
                                className="w-full bg-[#161023] border border-white/20 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-primary"
                              />
                            </div>
                            <div>
                              <label className="text-[#a290cb] text-sm mb-2 block">Confirm New Password</label>
                              <input
                                type="password"
                                className="w-full bg-[#161023] border border-white/20 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-primary"
                              />
                            </div>
                            <Button variant="primary" size="lg" fullWidth>
                              Update Password
                            </Button>
                          </div>
                        </div>

                        <div>
                          <h3 className="text-white font-bold mb-4">Two-Factor Authentication</h3>
                          <div className="bg-[#161023]/50 rounded-lg p-6">
                            <div className="flex items-start gap-4">
                              <div className="text-primary">
                                <span className="material-symbols-outlined text-3xl">shield</span>
                              </div>
                              <div className="flex-1">
                                <div className="text-white font-bold mb-2">Secure Your Account</div>
                                <div className="text-[#a290cb] text-sm mb-4">
                                  Add an extra layer of security to your account with two-factor authentication.
                                </div>
                                <Button variant="secondary" size="md">
                                  Enable 2FA
                                </Button>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div>
                          <h3 className="text-white font-bold mb-4 text-red-400">Danger Zone</h3>
                          <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-6">
                            <div className="flex items-start justify-between gap-4">
                              <div>
                                <div className="text-white font-bold mb-2">Delete Account</div>
                                <div className="text-[#a290cb] text-sm">
                                  Permanently delete your account and all associated data. This action cannot be undone.
                                </div>
                              </div>
                              <Button variant="destructive" size="md">
                                Delete Account
                              </Button>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </main>
          </div>
        </div>
      </div>
    </div>
  );
}



import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Logo from '@/components/Logo';
import Button from '@/components/Button';
import { useAuth } from '@/lib/context/AuthContext';
import { apiClient } from '@/lib/api';
import { wsClient } from '@/lib/websocket';

export default function ProfilePage() {
  const router = useRouter();
  const { user, logout, refreshUser } = useAuth();
  const [activeTab, setActiveTab] = useState<'stats' | 'settings' | 'security'>('stats');
  const [username, setUsername] = useState(user?.displayName || '');
  const [avatarUrl, setAvatarUrl] = useState(user?.photoURL || '');
  const [saving, setSaving] = useState(false);
  const [stats, setStats] = useState({
    totalGames: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    winRate: 0,
    totalEarnings: 0,
    bestStreak: 0,
    currentStreak: 0,
    partyId: '',
    publicKey: '',
  });
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadProfile = async () => {
    try {
      const res = await apiClient.getProfile();
      const p = res.user;
      setUsername(p.username || p.displayName || user?.displayName || '');
      setAvatarUrl(p.avatarUrl || p.photoURL || '');
      setStats({
        totalGames: p.totalGames ?? 0,
        wins: p.wins ?? 0,
        losses: p.losses ?? 0,
        draws: p.draws ?? 0,
        winRate: p.winRate ?? 0,
        totalEarnings: p.totalEarnings ?? 0,
        bestStreak: p.bestStreak ?? 0,
        currentStreak: p.currentStreak ?? 0,
        partyId: p.partyId ?? '',
        publicKey: p.publicKey ?? '',
      });
    } catch (err) {
      console.error('Failed to load profile', err);
    }
  };

  useEffect(() => {
    loadProfile();
    const off = wsClient.on('GAME_FINISHED', () => {
      loadProfile();
    });
    return () => {
      off?.();
    };
  }, []);

  const highlights = [
    { title: 'Best Streak', value: stats.bestStreak.toString(), desc: 'Longest consecutive wins' },
    { title: 'Current Streak', value: stats.currentStreak.toString(), desc: 'Ongoing win streak' },
    { title: 'Total Earnings', value: `${stats.totalEarnings.toFixed(2)} CC`, desc: 'Net winnings' },
  ];

  return (
    <div className="relative flex min-h-screen w-full flex-col overflow-x-hidden bg-background-dark font-display text-white">
      <div className="flex h-full grow flex-col">
        <div className="flex flex-1 justify-center px-4 sm:px-8 md:px-10 lg:px-20">
          <div className="flex w-full max-w-6xl flex-col">
            {/* TopNavBar */}
            <header className="flex items-center justify-between whitespace-nowrap border-b border-solid border-white/10 px-0 py-5">
              <Logo />
              <div className="flex items-center gap-4">
                <Button variant="secondary" size="md" onClick={() => router.push('/dashboard')}>
                  Back to Dashboard
                </Button>
              </div>
            </header>

            <main className="flex-grow py-12">
              <div className="max-w-5xl mx-auto">
                {/* Profile Header */}
                <div className="bg-[#231834]/80 border border-white/10 rounded-xl p-8 mb-8">
                  <div className="flex flex-col md:flex-row items-center gap-6">
                    <div className="relative">
                      <div
                        className="bg-center bg-no-repeat aspect-square bg-cover rounded-full size-32 border-4 border-primary"
                        style={{ backgroundImage: `url("${avatarUrl || user?.photoURL || 'https://ui-avatars.com/api/?name=Player&background=833cf6&color=fff'}")` }}
                      ></div>
                      <button
                        onClick={() => fileInputRef.current?.click()}
                        className="absolute bottom-0 right-0 bg-primary rounded-full p-2 border-2 border-background-dark hover:bg-primary/80 transition-colors"
                      >
                        <span className="material-symbols-outlined text-sm">edit</span>
                      </button>
                      <input
                        type="file"
                        accept="image/*"
                        ref={fileInputRef}
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = async () => {
                            try {
                              const base64 = reader.result as string;
                              await apiClient.updateAvatar({ avatarBase64: base64 });
                              await loadProfile();
                            } catch (err: any) {
                              console.error('Avatar upload failed', err);
                              alert(err?.response?.data?.error?.message || 'Avatar upload failed');
                            }
                          };
                          reader.readAsDataURL(file);
                        }}
                      />
                    </div>
                    <div className="flex-1 text-center md:text-left">
                      <h1 className="text-white text-3xl font-black mb-2">{username || user?.email?.split('@')[0] || 'Player'}</h1>
                      <p className="text-[#a290cb] mb-2">{user?.email || 'Not signed in'}</p>
                      <p className="text-[#a290cb] text-sm">Party ID: {stats.partyId || '—'}</p>
                      <div className="flex flex-wrap gap-2 justify-center md:justify-start">
                        <div className="bg-primary/20 border border-primary/50 rounded-lg px-4 py-2">
                          <span className="text-primary font-bold">Win Rate: {(stats.winRate * 100).toFixed(0)}%</span>
                        </div>
                        <div className="bg-green-500/20 border border-green-500/50 rounded-lg px-4 py-2">
                          <span className="text-green-400 font-bold">P/L: {stats.totalEarnings} CC</span>
                        </div>
                        <div className="bg-yellow-500/20 border border-yellow-500/50 rounded-lg px-4 py-2">
                          <span className="text-yellow-400 font-bold">Games: {stats.totalGames}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Tabs */}
                <div className="bg-[#231834]/80 border border-white/10 rounded-xl overflow-hidden">
                  <div className="flex border-b border-white/10">
                    <button
                      onClick={() => setActiveTab('stats')}
                      className={`flex-1 px-6 py-4 text-sm font-bold transition-colors ${
                        activeTab === 'stats' ? 'bg-primary/20 text-white border-b-2 border-primary' : 'text-[#a290cb] hover:bg-white/5'
                      }`}
                    >
                      Statistics
                    </button>
                    <button
                      onClick={() => setActiveTab('settings')}
                      className={`flex-1 px-6 py-4 text-sm font-bold transition-colors ${
                        activeTab === 'settings' ? 'bg-primary/20 text-white border-b-2 border-primary' : 'text-[#a290cb] hover:bg-white/5'
                      }`}
                    >
                      Settings
                    </button>
                    <button
                      onClick={() => setActiveTab('security')}
                      className={`flex-1 px-6 py-4 text-sm font-bold transition-colors ${
                        activeTab === 'security' ? 'bg-primary/20 text-white border-b-2 border-primary' : 'text-[#a290cb] hover:bg-white/5'
                      }`}
                    >
                      Security
                    </button>
                  </div>

                  <div className="p-6">
                    {/* Stats Tab */}
                    {activeTab === 'stats' && (
                      <div className="space-y-6">
                        {/* Stats Grid */}
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                          <div className="bg-[#161023]/50 rounded-xl p-6 text-center">
                            <div className="text-white text-3xl font-black mb-2">{stats.totalGames}</div>
                            <div className="text-[#a290cb] text-sm">Total Games</div>
                          </div>
                          <div className="bg-[#161023]/50 rounded-xl p-6 text-center">
                            <div className="text-green-400 text-3xl font-black mb-2">{stats.wins}</div>
                            <div className="text-[#a290cb] text-sm">Wins</div>
                          </div>
                          <div className="bg-[#161023]/50 rounded-xl p-6 text-center">
                            <div className="text-red-400 text-3xl font-black mb-2">{stats.losses}</div>
                            <div className="text-[#a290cb] text-sm">Losses</div>
                          </div>
                          <div className="bg-[#161023]/50 rounded-xl p-6 text-center">
                            <div className="text-yellow-400 text-3xl font-black mb-2">{stats.draws}</div>
                            <div className="text-[#a290cb] text-sm">Draws</div>
                          </div>
                        </div>

                        {/* Performance */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div className="bg-[#161023]/50 rounded-xl p-6">
                            <div className="text-[#a290cb] text-sm mb-2">Win Rate</div>
                            <div className="text-white text-4xl font-black mb-2">{stats.winRate}%</div>
                            <div className="w-full bg-white/10 rounded-full h-2">
                              <div className="bg-green-400 h-2 rounded-full" style={{ width: `${stats.winRate}%` }}></div>
                            </div>
                          </div>
                          <div className="bg-[#161023]/50 rounded-xl p-6">
                            <div className="text-[#a290cb] text-sm mb-2">Total Earnings</div>
                            <div className="text-green-400 text-4xl font-black">+{stats.totalEarnings}</div>
                            <div className="text-[#a290cb] text-sm">ETH</div>
                          </div>
                          <div className="bg-[#161023]/50 rounded-xl p-6">
                            <div className="text-[#a290cb] text-sm mb-2">Best Streak</div>
                            <div className="text-yellow-400 text-4xl font-black">{stats.bestStreak}</div>
                            <div className="text-[#a290cb] text-sm">Consecutive Wins</div>
                          </div>
                        </div>

                        {/* Highlights (replace recent matches to avoid duplication) */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          {highlights.map((item, idx) => (
                            <div key={idx} className="bg-[#161023]/50 rounded-xl p-6 border border-white/5">
                              <div className="text-[#a290cb] text-sm mb-2">{item.title}</div>
                              <div className="text-white text-3xl font-black mb-2">{item.value}</div>
                              <div className="text-[#a290cb] text-sm">{item.desc}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Settings Tab */}
                    {activeTab === 'settings' && (
                      <div className="max-w-2xl mx-auto space-y-6">
                        <div>
                          <h3 className="text-white font-bold mb-4">Profile Settings</h3>
                          <div className="space-y-4">
                            <div>
                              <label className="text-[#a290cb] text-sm mb-2 block">Username</label>
                              <input
                                type="text"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                className="w-full bg-[#161023] border border-white/20 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-primary"
                              />
                            </div>
                            <div>
                              <label className="text-[#a290cb] text-sm mb-2 block">Avatar URL</label>
                              <input
                                type="url"
                                value={avatarUrl}
                                onChange={(e) => setAvatarUrl(e.target.value)}
                                className="w-full bg-[#161023] border border-white/20 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-primary"
                                placeholder="https://example.com/avatar.png"
                              />
                            </div>
                            <Button
                              variant="primary"
                              size="lg"
                              fullWidth
                              disabled={saving}
                              onClick={async () => {
                                setSaving(true);
                                try {
                                  if (username) {
                                    await apiClient.updateUsername(username);
                                  }
                                  if (avatarUrl) {
                                    await apiClient.updateAvatar({ avatarUrl });
                                  }
                                  await refreshUser();
                                  await loadProfile();
                                } catch (err: any) {
                                  console.error('Profile update failed', err);
                                  alert(err?.response?.data?.error?.message || 'Failed to update profile');
                                } finally {
                                  setSaving(false);
                                }
                              }}
                            >
                              {saving ? 'Saving...' : 'Save Changes'}
                            </Button>
                          </div>
                        </div>

                        <div>
                          <h3 className="text-white font-bold mb-4">Preferences</h3>
                          <div className="space-y-4">
                            <div className="flex items-center justify-between bg-[#161023]/50 rounded-lg p-4">
                              <div>
                                <div className="text-white font-bold">Email Notifications</div>
                                <div className="text-[#a290cb] text-sm">Receive updates about your games</div>
                              </div>
                              <label className="relative inline-flex items-center cursor-pointer">
                                <input type="checkbox" className="sr-only peer" defaultChecked />
                                <div className="w-11 h-6 bg-white/10 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                              </label>
                            </div>
                            <div className="flex items-center justify-between bg-[#161023]/50 rounded-lg p-4">
                              <div>
                                <div className="text-white font-bold">Sound Effects</div>
                                <div className="text-[#a290cb] text-sm">Play sounds during gameplay</div>
                              </div>
                              <label className="relative inline-flex items-center cursor-pointer">
                                <input type="checkbox" className="sr-only peer" defaultChecked />
                                <div className="w-11 h-6 bg-white/10 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                              </label>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Security Tab */}
                    {activeTab === 'security' && (
                      <div className="max-w-2xl mx-auto space-y-6">
                        <div>
                          <h3 className="text-white font-bold mb-4">Change Password</h3>
                          <div className="space-y-4">
                            <div>
                              <label className="text-[#a290cb] text-sm mb-2 block">Current Password</label>
                              <input
                                type="password"
                                className="w-full bg-[#161023] border border-white/20 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-primary"
                              />
                            </div>
                            <div>
                              <label className="text-[#a290cb] text-sm mb-2 block">New Password</label>
                              <input
                                type="password"
                                className="w-full bg-[#161023] border border-white/20 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-primary"
                              />
                            </div>
                            <div>
                              <label className="text-[#a290cb] text-sm mb-2 block">Confirm New Password</label>
                              <input
                                type="password"
                                className="w-full bg-[#161023] border border-white/20 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-primary"
                              />
                            </div>
                            <Button variant="primary" size="lg" fullWidth>
                              Update Password
                            </Button>
                          </div>
                        </div>

                        <div>
                          <h3 className="text-white font-bold mb-4">Two-Factor Authentication</h3>
                          <div className="bg-[#161023]/50 rounded-lg p-6">
                            <div className="flex items-start gap-4">
                              <div className="text-primary">
                                <span className="material-symbols-outlined text-3xl">shield</span>
                              </div>
                              <div className="flex-1">
                                <div className="text-white font-bold mb-2">Secure Your Account</div>
                                <div className="text-[#a290cb] text-sm mb-4">
                                  Add an extra layer of security to your account with two-factor authentication.
                                </div>
                                <Button variant="secondary" size="md">
                                  Enable 2FA
                                </Button>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div>
                          <h3 className="text-white font-bold mb-4 text-red-400">Danger Zone</h3>
                          <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-6">
                            <div className="flex items-start justify-between gap-4">
                              <div>
                                <div className="text-white font-bold mb-2">Delete Account</div>
                                <div className="text-[#a290cb] text-sm">
                                  Permanently delete your account and all associated data. This action cannot be undone.
                                </div>
                              </div>
                              <Button variant="destructive" size="md">
                                Delete Account
                              </Button>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </main>
          </div>
        </div>
      </div>
    </div>
  );
}


