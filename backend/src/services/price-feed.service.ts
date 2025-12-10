/**
 * Price Feed Service
 * Fetches CC (Canton Coin) price from CoinMarketCap (primary) and CoinGecko (fallback)
 * Canton Network CMC ID: 37263
 * CMC URL: https://coinmarketcap.com/currencies/canton-network/
 * MANDATORY: Must fail stake creation if both feeds are unavailable
 */

import axios from 'axios';
import Decimal from 'decimal.js';

// Configure Decimal.js for 10 decimal places
Decimal.set({ precision: 50, rounding: Decimal.ROUND_DOWN });

// Canton Network CMC ID
const CANTON_CMC_ID = '37263';
const CANTON_COINGECKO_ID = 'canton-network';

export interface PriceResponse {
  priceUsdPerCC: string; // Decimal(10) as string
  source: 'CMC' | 'COINGECKO';
  timestamp: number;
  change24h?: number;
  marketCap?: number;
}

export class PriceFeedService {
  private cmcApiKey: string;
  private cmcApiUrl: string;
  private coinGeckoApiUrl: string;
  private priceCache: PriceResponse | null = null;
  private cacheExpiry: number = 0;
  private readonly CACHE_TTL_MS = 30000; // 30 seconds for more real-time pricing

  constructor() {
    this.cmcApiKey = process.env.CMC_API_KEY || '';
    this.cmcApiUrl = 'https://pro-api.coinmarketcap.com/v1/cryptocurrency/quotes/latest';
    this.coinGeckoApiUrl = 'https://api.coingecko.com/api/v3/simple/price';
  }

  /**
   * Get current CC price in USD
   * Tries CMC first, falls back to CoinGecko
   * Returns cached price if within TTL window
   */
  async getCCPrice(): Promise<PriceResponse> {
    const now = Date.now();

    // Return cached price if still valid
    if (this.priceCache && now < this.cacheExpiry) {
      console.log('Returning cached CC price:', this.priceCache.priceUsdPerCC);
      return this.priceCache;
    }

    // Try CoinMarketCap first
    try {
      const priceData = await this.fetchFromCMC();
      this.updateCache(priceData.price, 'CMC', now, priceData.change24h, priceData.marketCap);
      console.log('CC price fetched from CMC:', this.priceCache!.priceUsdPerCC);
      return this.priceCache!;
    } catch (cmcError: any) {
      console.warn('CMC price fetch failed:', cmcError.message);

      // Fallback to CoinGecko
      try {
        const priceData = await this.fetchFromCoinGecko();
        this.updateCache(priceData.price, 'COINGECKO', now, priceData.change24h, priceData.marketCap);
        console.log('CC price fetched from CoinGecko:', this.priceCache!.priceUsdPerCC);
        return this.priceCache!;
      } catch (geckoError: any) {
        console.error('CoinGecko price fetch failed:', geckoError.message);
        throw new Error('CC_PRICE_FEED_UNAVAILABLE');
      }
    }
  }

  /**
   * Fetch price from CoinMarketCap
   * Canton Network CMC ID: 37263
   */
  private async fetchFromCMC(): Promise<{ price: string; change24h?: number; marketCap?: number }> {
    if (!this.cmcApiKey) {
      throw new Error('CMC_API_KEY not configured');
    }

    const response = await axios.get(this.cmcApiUrl, {
      params: {
        id: CANTON_CMC_ID, // Use CMC ID for Canton Network
        convert: 'USD',
      },
      headers: {
        'X-CMC_PRO_API_KEY': this.cmcApiKey,
        'Accept': 'application/json',
      },
      timeout: 10000,
    });

    const data = response.data.data;
    const ccData = data[CANTON_CMC_ID];

    if (!ccData || !ccData.quote || !ccData.quote.USD) {
      console.error('CMC Response:', JSON.stringify(response.data, null, 2));
      throw new Error('Invalid CMC response structure');
    }

    const quote = ccData.quote.USD;
    return {
      price: this.formatPrice(quote.price),
      change24h: quote.percent_change_24h,
      marketCap: quote.market_cap,
    };
  }

  /**
   * Fetch price from CoinGecko
   */
  private async fetchFromCoinGecko(): Promise<{ price: string; change24h?: number; marketCap?: number }> {
    const response = await axios.get(this.coinGeckoApiUrl, {
      params: {
        ids: CANTON_COINGECKO_ID,
        vs_currencies: 'usd',
        include_24hr_change: 'true',
        include_market_cap: 'true',
      },
      timeout: 10000,
    });

    const data = response.data[CANTON_COINGECKO_ID];

    if (!data || !data.usd) {
      console.error('CoinGecko Response:', JSON.stringify(response.data, null, 2));
      throw new Error('Invalid CoinGecko response structure');
    }

    return {
      price: this.formatPrice(data.usd),
      change24h: data.usd_24h_change,
      marketCap: data.usd_market_cap,
    };
  }

  /**
   * Format price to Decimal(10) string
   */
  private formatPrice(price: number | string): string {
    const decimal = new Decimal(price);
    return decimal.toFixed(10);
  }

  /**
   * Update price cache
   */
  private updateCache(
    price: string,
    source: 'CMC' | 'COINGECKO',
    timestamp: number,
    change24h?: number,
    marketCap?: number
  ): void {
    this.priceCache = {
      priceUsdPerCC: price,
      source,
      timestamp,
      change24h,
      marketCap,
    };
    this.cacheExpiry = timestamp + this.CACHE_TTL_MS;
  }

  /**
   * Calculate CC amount needed for USD tier
   */
  calculateCCForUSD(usdAmount: number, priceUsdPerCC: string): string {
    const price = new Decimal(priceUsdPerCC);
    const usd = new Decimal(usdAmount);
    const cc = usd.dividedBy(price);
    return cc.toFixed(10);
  }

  /**
   * Calculate USD value of CC amount
   */
  calculateUSDForCC(ccAmount: string, priceUsdPerCC: string): string {
    const price = new Decimal(priceUsdPerCC);
    const cc = new Decimal(ccAmount);
    const usd = cc.times(price);
    return usd.toFixed(2);
  }

  /**
   * Clear cache (for testing purposes)
   */
  clearCache(): void {
    this.priceCache = null;
    this.cacheExpiry = 0;
  }

  /**
   * Calculate CC amount for a given USD amount
   */
  calculateCCForUSD(usdAmount: number, priceUsdPerCC: string): string {
    const usd = new Decimal(usdAmount);
    const price = new Decimal(priceUsdPerCC);
    const ccAmount = usd.dividedBy(price);
    return ccAmount.toFixed(10);
  }
}

export const priceFeedService = new PriceFeedService();



 * Fetches CC (Canton Coin) price from CoinMarketCap (primary) and CoinGecko (fallback)
 * Canton Network CMC ID: 37263
 * CMC URL: https://coinmarketcap.com/currencies/canton-network/
 * MANDATORY: Must fail stake creation if both feeds are unavailable
 */

import axios from 'axios';
import Decimal from 'decimal.js';

// Configure Decimal.js for 10 decimal places
Decimal.set({ precision: 50, rounding: Decimal.ROUND_DOWN });

// Canton Network CMC ID
const CANTON_CMC_ID = '37263';
const CANTON_COINGECKO_ID = 'canton-network';

export interface PriceResponse {
  priceUsdPerCC: string; // Decimal(10) as string
  source: 'CMC' | 'COINGECKO';
  timestamp: number;
  change24h?: number;
  marketCap?: number;
}

export class PriceFeedService {
  private cmcApiKey: string;
  private cmcApiUrl: string;
  private coinGeckoApiUrl: string;
  private priceCache: PriceResponse | null = null;
  private cacheExpiry: number = 0;
  private readonly CACHE_TTL_MS = 30000; // 30 seconds for more real-time pricing

  constructor() {
    this.cmcApiKey = process.env.CMC_API_KEY || '';
    this.cmcApiUrl = 'https://pro-api.coinmarketcap.com/v1/cryptocurrency/quotes/latest';
    this.coinGeckoApiUrl = 'https://api.coingecko.com/api/v3/simple/price';
  }

  /**
   * Get current CC price in USD
   * Tries CMC first, falls back to CoinGecko
   * Returns cached price if within TTL window
   */
  async getCCPrice(): Promise<PriceResponse> {
    const now = Date.now();

    // Return cached price if still valid
    if (this.priceCache && now < this.cacheExpiry) {
      console.log('Returning cached CC price:', this.priceCache.priceUsdPerCC);
      return this.priceCache;
    }

    // Try CoinMarketCap first
    try {
      const priceData = await this.fetchFromCMC();
      this.updateCache(priceData.price, 'CMC', now, priceData.change24h, priceData.marketCap);
      console.log('CC price fetched from CMC:', this.priceCache!.priceUsdPerCC);
      return this.priceCache!;
    } catch (cmcError: any) {
      console.warn('CMC price fetch failed:', cmcError.message);

      // Fallback to CoinGecko
      try {
        const priceData = await this.fetchFromCoinGecko();
        this.updateCache(priceData.price, 'COINGECKO', now, priceData.change24h, priceData.marketCap);
        console.log('CC price fetched from CoinGecko:', this.priceCache!.priceUsdPerCC);
        return this.priceCache!;
      } catch (geckoError: any) {
        console.error('CoinGecko price fetch failed:', geckoError.message);
        throw new Error('CC_PRICE_FEED_UNAVAILABLE');
      }
    }
  }

  /**
   * Fetch price from CoinMarketCap
   * Canton Network CMC ID: 37263
   */
  private async fetchFromCMC(): Promise<{ price: string; change24h?: number; marketCap?: number }> {
    if (!this.cmcApiKey) {
      throw new Error('CMC_API_KEY not configured');
    }

    const response = await axios.get(this.cmcApiUrl, {
      params: {
        id: CANTON_CMC_ID, // Use CMC ID for Canton Network
        convert: 'USD',
      },
      headers: {
        'X-CMC_PRO_API_KEY': this.cmcApiKey,
        'Accept': 'application/json',
      },
      timeout: 10000,
    });

    const data = response.data.data;
    const ccData = data[CANTON_CMC_ID];

    if (!ccData || !ccData.quote || !ccData.quote.USD) {
      console.error('CMC Response:', JSON.stringify(response.data, null, 2));
      throw new Error('Invalid CMC response structure');
    }

    const quote = ccData.quote.USD;
    return {
      price: this.formatPrice(quote.price),
      change24h: quote.percent_change_24h,
      marketCap: quote.market_cap,
    };
  }

  /**
   * Fetch price from CoinGecko
   */
  private async fetchFromCoinGecko(): Promise<{ price: string; change24h?: number; marketCap?: number }> {
    const response = await axios.get(this.coinGeckoApiUrl, {
      params: {
        ids: CANTON_COINGECKO_ID,
        vs_currencies: 'usd',
        include_24hr_change: 'true',
        include_market_cap: 'true',
      },
      timeout: 10000,
    });

    const data = response.data[CANTON_COINGECKO_ID];

    if (!data || !data.usd) {
      console.error('CoinGecko Response:', JSON.stringify(response.data, null, 2));
      throw new Error('Invalid CoinGecko response structure');
    }

    return {
      price: this.formatPrice(data.usd),
      change24h: data.usd_24h_change,
      marketCap: data.usd_market_cap,
    };
  }

  /**
   * Format price to Decimal(10) string
   */
  private formatPrice(price: number | string): string {
    const decimal = new Decimal(price);
    return decimal.toFixed(10);
  }

  /**
   * Update price cache
   */
  private updateCache(
    price: string,
    source: 'CMC' | 'COINGECKO',
    timestamp: number,
    change24h?: number,
    marketCap?: number
  ): void {
    this.priceCache = {
      priceUsdPerCC: price,
      source,
      timestamp,
      change24h,
      marketCap,
    };
    this.cacheExpiry = timestamp + this.CACHE_TTL_MS;
  }

  /**
   * Calculate CC amount needed for USD tier
   */
  calculateCCForUSD(usdAmount: number, priceUsdPerCC: string): string {
    const price = new Decimal(priceUsdPerCC);
    const usd = new Decimal(usdAmount);
    const cc = usd.dividedBy(price);
    return cc.toFixed(10);
  }

  /**
   * Calculate USD value of CC amount
   */
  calculateUSDForCC(ccAmount: string, priceUsdPerCC: string): string {
    const price = new Decimal(priceUsdPerCC);
    const cc = new Decimal(ccAmount);
    const usd = cc.times(price);
    return usd.toFixed(2);
  }

  /**
   * Clear cache (for testing purposes)
   */
  clearCache(): void {
    this.priceCache = null;
    this.cacheExpiry = 0;
  }

  /**
   * Calculate CC amount for a given USD amount
   */
  calculateCCForUSD(usdAmount: number, priceUsdPerCC: string): string {
    const usd = new Decimal(usdAmount);
    const price = new Decimal(priceUsdPerCC);
    const ccAmount = usd.dividedBy(price);
    return ccAmount.toFixed(10);
  }
}

export const priceFeedService = new PriceFeedService();


