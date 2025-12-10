/**
 * API Client
 * Handles all HTTP requests to the backend
 */

import axios, { AxiosInstance } from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';

class ApiClient {
  private client: AxiosInstance;
  private _token: string | null = null;

  constructor() {
    this.client = axios.create({
      baseURL: `${API_URL}/api`,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Load token from localStorage if available
    if (typeof window !== 'undefined') {
      this._token = localStorage.getItem('sessionToken');
      if (this._token) {
        this.setAuthHeader(this._token);
      }
    }
  }

  // Public getter for token
  get token(): string | null {
    return this._token;
  }

  private setAuthHeader(token: string) {
    this.client.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  }

  setToken(token: string) {
    this._token = token;
    this.setAuthHeader(token);
    if (typeof window !== 'undefined') {
      localStorage.setItem('sessionToken', token);
    }
  }

  clearToken() {
    this._token = null;
    delete this.client.defaults.headers.common['Authorization'];
    if (typeof window !== 'undefined') {
      localStorage.removeItem('sessionToken');
    }
  }

  // Generic GET request
  async get<T = any>(url: string): Promise<T> {
    const response = await this.client.get(url);
    return response.data;
  }

  // Profile endpoints
  async getProfile() {
    const response = await this.client.get('/profile/me');
    return response.data;
  }

  async updateUsername(username: string) {
    const response = await this.client.post('/profile/update-username', { username });
    return response.data;
  }

  async updateAvatar(data: { avatarBase64?: string; avatarUrl?: string }) {
    const response = await this.client.post('/profile/update-avatar', data);
    return response.data;
  }

  // Generic POST request
  async post<T = any>(url: string, data?: any): Promise<T> {
    const response = await this.client.post(url, data);
    return response.data;
  }

  // Auth endpoints
  async register(email: string, password: string, publicKey: string) {
    const response = await this.client.post('/auth/register', {
      email,
      password,
      publicKey,
    });
    return response.data;
  }

  async login(email: string, password: string, privateKey?: string) {
    const response = await this.client.post('/auth/login', {
      email,
      password,
      privateKey,
    });
    return response.data;
  }

  async logout() {
    const response = await this.client.post('/auth/logout');
    this.clearToken();
    return response.data;
  }

  async getNonce() {
    const response = await this.client.get('/auth/nonce');
    return response.data;
  }

  // Stats endpoints
  async getStats() {
    const response = await this.client.get('/auth/stats');
    return response.data;
  }

  // Price endpoints
  async getCCPrice() {
    const response = await this.client.get('/price/cc');
    return response.data;
  }

  async getPriceTiers() {
    const response = await this.client.get('/price/tiers');
    return response.data;
  }

  async calculateCCForTier(usdTier: number) {
    const response = await this.client.get(`/price/calculate?usdTier=${usdTier}`);
    return response.data;
  }

  // Vault endpoints
  async getVault() {
    const response = await this.client.get('/vault/me');
    return response.data;
  }

  async deposit(amountCC: string) {
    const response = await this.client.post('/vault/deposit', { amountCC });
    return response.data;
  }

  async withdraw(amountCC: string, nonce?: string, signature?: string) {
    const response = await this.client.post('/vault/withdraw', {
      amountCC,
      nonce,
      signature,
    });
    return response.data;
  }

  // Stake endpoints
  async createStakeIntent(usdTier: number) {
    const response = await this.client.post('/stake-intent/create', { usdTier });
    return response.data;
  }

  async authorizeStakeIntent(stakeIntentId: string, nonce: string, signature: string) {
    const response = await this.client.post('/stake-intent/authorize', {
      stakeIntentId,
      nonce,
      signature,
    });
    return response.data;
  }

  async getStakeIntent(stakeIntentId: string) {
    const response = await this.client.get(`/stake-intent/${stakeIntentId}`);
    return response.data;
  }

  // Matchmaking endpoints
  async enterMatchmaking(betAmountUSD: number, betAmountCC: string) {
    const response = await this.client.post('/matchmaking/enter', {
      betAmountUSD,
      betAmountCC,
    });
    return response.data;
  }

  async cancelMatchmaking() {
    const response = await this.client.post('/matchmaking/cancel');
    return response.data;
  }

  async getMatchmakingState() {
    const response = await this.client.get('/matchmaking/state');
    return response.data;
  }

  // Game endpoints
  async getGameState(matchId: string) {
    const response = await this.client.get(`/game/state/${matchId}`);
    return response.data;
  }

  async submitMove(
    matchId: string,
    globalRow: number,
    globalCol: number,
    localRow: number,
    localCol: number
  ) {
    const response = await this.client.post('/game/move', {
      matchId,
      globalRow,
      globalCol,
      localRow,
      localCol,
    });
    return response.data;
  }
}

export const apiClient = new ApiClient();



 * Handles all HTTP requests to the backend
 */

import axios, { AxiosInstance } from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080';

class ApiClient {
  private client: AxiosInstance;
  private _token: string | null = null;

  constructor() {
    this.client = axios.create({
      baseURL: `${API_URL}/api`,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Load token from localStorage if available
    if (typeof window !== 'undefined') {
      this._token = localStorage.getItem('sessionToken');
      if (this._token) {
        this.setAuthHeader(this._token);
      }
    }
  }

  // Public getter for token
  get token(): string | null {
    return this._token;
  }

  private setAuthHeader(token: string) {
    this.client.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  }

  setToken(token: string) {
    this._token = token;
    this.setAuthHeader(token);
    if (typeof window !== 'undefined') {
      localStorage.setItem('sessionToken', token);
    }
  }

  clearToken() {
    this._token = null;
    delete this.client.defaults.headers.common['Authorization'];
    if (typeof window !== 'undefined') {
      localStorage.removeItem('sessionToken');
    }
  }

  // Generic GET request
  async get<T = any>(url: string): Promise<T> {
    const response = await this.client.get(url);
    return response.data;
  }

  // Profile endpoints
  async getProfile() {
    const response = await this.client.get('/profile/me');
    return response.data;
  }

  async updateUsername(username: string) {
    const response = await this.client.post('/profile/update-username', { username });
    return response.data;
  }

  async updateAvatar(data: { avatarBase64?: string; avatarUrl?: string }) {
    const response = await this.client.post('/profile/update-avatar', data);
    return response.data;
  }

  // Generic POST request
  async post<T = any>(url: string, data?: any): Promise<T> {
    const response = await this.client.post(url, data);
    return response.data;
  }

  // Auth endpoints
  async register(email: string, password: string, publicKey: string) {
    const response = await this.client.post('/auth/register', {
      email,
      password,
      publicKey,
    });
    return response.data;
  }

  async login(email: string, password: string, privateKey?: string) {
    const response = await this.client.post('/auth/login', {
      email,
      password,
      privateKey,
    });
    return response.data;
  }

  async logout() {
    const response = await this.client.post('/auth/logout');
    this.clearToken();
    return response.data;
  }

  async getNonce() {
    const response = await this.client.get('/auth/nonce');
    return response.data;
  }

  // Stats endpoints
  async getStats() {
    const response = await this.client.get('/auth/stats');
    return response.data;
  }

  // Price endpoints
  async getCCPrice() {
    const response = await this.client.get('/price/cc');
    return response.data;
  }

  async getPriceTiers() {
    const response = await this.client.get('/price/tiers');
    return response.data;
  }

  async calculateCCForTier(usdTier: number) {
    const response = await this.client.get(`/price/calculate?usdTier=${usdTier}`);
    return response.data;
  }

  // Vault endpoints
  async getVault() {
    const response = await this.client.get('/vault/me');
    return response.data;
  }

  async deposit(amountCC: string) {
    const response = await this.client.post('/vault/deposit', { amountCC });
    return response.data;
  }

  async withdraw(amountCC: string, nonce?: string, signature?: string) {
    const response = await this.client.post('/vault/withdraw', {
      amountCC,
      nonce,
      signature,
    });
    return response.data;
  }

  // Stake endpoints
  async createStakeIntent(usdTier: number) {
    const response = await this.client.post('/stake-intent/create', { usdTier });
    return response.data;
  }

  async authorizeStakeIntent(stakeIntentId: string, nonce: string, signature: string) {
    const response = await this.client.post('/stake-intent/authorize', {
      stakeIntentId,
      nonce,
      signature,
    });
    return response.data;
  }

  async getStakeIntent(stakeIntentId: string) {
    const response = await this.client.get(`/stake-intent/${stakeIntentId}`);
    return response.data;
  }

  // Matchmaking endpoints
  async enterMatchmaking(betAmountUSD: number, betAmountCC: string) {
    const response = await this.client.post('/matchmaking/enter', {
      betAmountUSD,
      betAmountCC,
    });
    return response.data;
  }

  async cancelMatchmaking() {
    const response = await this.client.post('/matchmaking/cancel');
    return response.data;
  }

  async getMatchmakingState() {
    const response = await this.client.get('/matchmaking/state');
    return response.data;
  }

  // Game endpoints
  async getGameState(matchId: string) {
    const response = await this.client.get(`/game/state/${matchId}`);
    return response.data;
  }

  async submitMove(
    matchId: string,
    globalRow: number,
    globalCol: number,
    localRow: number,
    localCol: number
  ) {
    const response = await this.client.post('/game/move', {
      matchId,
      globalRow,
      globalCol,
      localRow,
      localCol,
    });
    return response.data;
  }
}

export const apiClient = new ApiClient();


