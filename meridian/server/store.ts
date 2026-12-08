import fs from 'node:fs';
import path from 'node:path';
import type {
  Budget,
  CurrencyCode,
  ExchangeRatesInfo,
  SpendWiseState,
  Transaction,
  UserPreferences,
} from '../src/types/finance.ts';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_PATH = path.join(DATA_DIR, 'spendwise.json');
const RATES_CACHE_PATH = path.join(DATA_DIR, 'rates-cache.json');

// Reference fallback rates (USD base) used strictly when live exchange rates cannot be fetched
export const FALLBACK_USD_RATES: Record<CurrencyCode, number> = {
  USD: 1,
  EUR: 0.92,
  INR: 84.5,
  GBP: 0.79,
  JPY: 150.2,
  CAD: 1.4,
};

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function createDemoTransactions(): Transaction[] {
  return [
    // December 2026 (up to 2026-12-05)
    {
      id: 'tx_demo_01',
      type: 'income',
      amount: 3200,
      currency: 'USD',
      category: 'Salary',
      date: '2026-12-01',
      description: 'Monthly Salary Deposit',
      createdAt: '2026-12-01T09:00:00.000Z',
    },
    {
      id: 'tx_demo_02',
      type: 'expense',
      amount: 1150,
      currency: 'USD',
      category: 'Bills',
      date: '2026-12-01',
      description: 'Apartment Rent & Utilities',
      createdAt: '2026-12-01T10:30:00.000Z',
    },
    {
      id: 'tx_demo_03',
      type: 'expense',
      amount: 94.5,
      currency: 'USD',
      category: 'Food',
      date: '2026-12-02',
      description: 'Fresh Market Groceries',
      createdAt: '2026-12-02T17:45:00.000Z',
    },
    {
      id: 'tx_demo_04',
      type: 'expense',
      amount: 46.2,
      currency: 'USD',
      category: 'Travel',
      date: '2026-12-03',
      description: 'Metro & Commuter Pass',
      createdAt: '2026-12-03T08:30:00.000Z',
    },
    {
      id: 'tx_demo_05',
      type: 'expense',
      amount: 68.0,
      currency: 'USD',
      category: 'Education',
      date: '2026-12-04',
      description: 'Online Design Course Subscription',
      createdAt: '2026-12-04T14:20:00.000Z',
    },
    {
      id: 'tx_demo_06',
      type: 'expense',
      amount: 34.8,
      currency: 'USD',
      category: 'Food',
      date: '2026-12-04',
      description: 'Lunch & Coffee with Colleagues',
      createdAt: '2026-12-04T13:15:00.000Z',
    },
    {
      id: 'tx_demo_07',
      type: 'expense',
      amount: 82.0,
      currency: 'USD',
      category: 'Shopping',
      date: '2026-12-05',
      description: 'Winter Jacket & Accessories',
      createdAt: '2026-12-05T11:10:00.000Z',
    },
    {
      id: 'tx_demo_08',
      type: 'expense',
      amount: 28.0,
      currency: 'USD',
      category: 'Entertainment',
      date: '2026-12-05',
      description: 'Cinema Tickets & Snacks',
      createdAt: '2026-12-05T19:00:00.000Z',
    },

    // November 2026
    {
      id: 'tx_demo_09',
      type: 'income',
      amount: 3200,
      currency: 'USD',
      category: 'Salary',
      date: '2026-11-01',
      description: 'Monthly Salary Deposit',
      createdAt: '2026-11-01T09:00:00.000Z',
    },
    {
      id: 'tx_demo_10',
      type: 'expense',
      amount: 1140,
      currency: 'USD',
      category: 'Bills',
      date: '2026-11-02',
      description: 'Rent, Electric & Fiber Internet',
      createdAt: '2026-11-02T10:00:00.000Z',
    },
    {
      id: 'tx_demo_11',
      type: 'expense',
      amount: 218.4,
      currency: 'USD',
      category: 'Food',
      date: '2026-11-09',
      description: 'Weekly Groceries & Takeout',
      createdAt: '2026-11-09T18:20:00.000Z',
    },
    {
      id: 'tx_demo_12',
      type: 'expense',
      amount: 145.0,
      currency: 'USD',
      category: 'Shopping',
      date: '2026-11-14',
      description: 'Home Desk Lamp & Supplies',
      createdAt: '2026-11-14T15:30:00.000Z',
    },
    {
      id: 'tx_demo_13',
      type: 'income',
      amount: 420,
      currency: 'USD',
      category: 'Other',
      date: '2026-11-18',
      description: 'Freelance Weekend Project',
      createdAt: '2026-11-18T16:00:00.000Z',
    },
    {
      id: 'tx_demo_14',
      type: 'expense',
      amount: 190.0,
      currency: 'USD',
      category: 'Travel',
      date: '2026-11-22',
      description: 'Train Tickets for Family Visit',
      createdAt: '2026-11-22T11:00:00.000Z',
    },
    {
      id: 'tx_demo_15',
      type: 'expense',
      amount: 64.0,
      currency: 'USD',
      category: 'Entertainment',
      date: '2026-11-27',
      description: 'Concert & Streaming Bundle',
      createdAt: '2026-11-27T20:00:00.000Z',
    },

    // October 2026
    {
      id: 'tx_demo_16',
      type: 'income',
      amount: 3200,
      currency: 'USD',
      category: 'Salary',
      date: '2026-10-01',
      description: 'Monthly Salary Deposit',
      createdAt: '2026-10-01T09:00:00.000Z',
    },
    {
      id: 'tx_demo_17',
      type: 'expense',
      amount: 1125,
      currency: 'USD',
      category: 'Bills',
      date: '2026-10-02',
      description: 'Apartment Rent & Utilities',
      createdAt: '2026-10-02T10:00:00.000Z',
    },
    {
      id: 'tx_demo_18',
      type: 'expense',
      amount: 245.0,
      currency: 'USD',
      category: 'Food',
      date: '2026-10-12',
      description: 'Monthly Groceries & Dining',
      createdAt: '2026-10-12T18:00:00.000Z',
    },
    {
      id: 'tx_demo_19',
      type: 'expense',
      amount: 110.0,
      currency: 'USD',
      category: 'Education',
      date: '2026-10-20',
      description: 'Textbooks & Study Materials',
      createdAt: '2026-10-20T14:00:00.000Z',
    },
  ];
}

export function createDemoBudgets(): Budget[] {
  return [
    { id: 'bdg_demo_overall', category: 'Overall', limit: 2200, currency: 'USD', month: '2026-12' },
    { id: 'bdg_demo_food', category: 'Food', limit: 400, currency: 'USD', month: '2026-12' },
    { id: 'bdg_demo_shopping', category: 'Shopping', limit: 250, currency: 'USD', month: '2026-12' },
    { id: 'bdg_demo_bills', category: 'Bills', limit: 1200, currency: 'USD', month: '2026-12' },
    { id: 'bdg_demo_travel', category: 'Travel', limit: 200, currency: 'USD', month: '2026-12' },
  ];
}

export function createInitialState(): SpendWiseState {
  return {
    transactions: createDemoTransactions(),
    budgets: createDemoBudgets(),
    preferences: {
      currency: 'USD',
      theme: 'light',
    },
    isDemoData: true,
  };
}

export function loadState(): SpendWiseState {
  ensureDataDir();
  if (fs.existsSync(STORE_PATH)) {
    try {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as SpendWiseState;
      if (parsed && Array.isArray(parsed.transactions) && Array.isArray(parsed.budgets) && parsed.preferences) {
        return parsed;
      }
    } catch {
      // Recreate if invalid JSON
    }
  }
  const initial = createInitialState();
  saveState(initial);
  return initial;
}

export function saveState(state: SpendWiseState): void {
  ensureDataDir();
  const tmp = `${STORE_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2));
  fs.renameSync(tmp, STORE_PATH);
}

export function updateState(updater: (current: SpendWiseState) => SpendWiseState): SpendWiseState {
  const current = loadState();
  const next = updater(current);
  saveState(next);
  return next;
}

export function updatePreferences(partial: Partial<UserPreferences>): SpendWiseState {
  return updateState((s) => ({
    ...s,
    preferences: { ...s.preferences, ...partial },
  }));
}

// Live Exchange Rates with 1-hour cache + explicit stale/unavailable handling
let memoryRatesCache: { fetchedAtMs: number; info: ExchangeRatesInfo } | null = null;
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour
const STALE_AFTER_MS = 24 * 60 * 60 * 1000; // 24 hours

function readDiskRatesCache(): { fetchedAtMs: number; info: ExchangeRatesInfo } | null {
  try {
    if (!fs.existsSync(RATES_CACHE_PATH)) return null;
    const raw = fs.readFileSync(RATES_CACHE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as { fetchedAtMs: number; info: ExchangeRatesInfo };
    if (parsed && parsed.info && parsed.info.rates) return parsed;
  } catch {
    return null;
  }
  return null;
}

function writeDiskRatesCache(entry: { fetchedAtMs: number; info: ExchangeRatesInfo }): void {
  try {
    ensureDataDir();
    fs.writeFileSync(RATES_CACHE_PATH, JSON.stringify(entry, null, 2));
  } catch {
    // Ignore cache write errors
  }
}

export async function getExchangeRates(forceRefresh = false): Promise<ExchangeRatesInfo> {
  const now = Date.now();
  if (!forceRefresh && memoryRatesCache && now - memoryRatesCache.fetchedAtMs < CACHE_TTL_MS) {
    return memoryRatesCache.info;
  }

  const diskCache = memoryRatesCache ?? readDiskRatesCache();
  if (!forceRefresh && diskCache && now - diskCache.fetchedAtMs < CACHE_TTL_MS) {
    memoryRatesCache = diskCache;
    return diskCache.info;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const response = await fetch('https://open.er-api.com/v6/latest/USD', {
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const json = (await response.json()) as {
      result?: string;
      time_last_update_utc?: string;
      rates?: Record<string, number>;
    };

    const r = json?.rates;
    if (!r || typeof r.EUR !== 'number' || typeof r.INR !== 'number' || typeof r.GBP !== 'number' || typeof r.JPY !== 'number' || typeof r.CAD !== 'number') {
      throw new Error('Incomplete exchange rate payload');
    }

    const info: ExchangeRatesInfo = {
      base: 'USD',
      rates: {
        USD: 1,
        EUR: r.EUR,
        INR: r.INR,
        GBP: r.GBP,
        JPY: r.JPY,
        CAD: r.CAD,
      },
      updatedAt: new Date().toISOString(),
      status: 'live',
      message: 'Live mid-market rates active',
    };

    const entry = { fetchedAtMs: now, info };
    memoryRatesCache = entry;
    writeDiskRatesCache(entry);
    return info;
  } catch {
    if (diskCache) {
      const ageMs = now - diskCache.fetchedAtMs;
      const isOutdated = ageMs > STALE_AFTER_MS;
      return {
        ...diskCache.info,
        status: isOutdated ? 'outdated' : 'outdated',
        message: isOutdated
          ? 'Live exchange rates unavailable — using outdated cached rates.'
          : 'Live refresh failed — using previously cached rates.',
      };
    }

    return {
      base: 'USD',
      rates: { ...FALLBACK_USD_RATES },
      updatedAt: null,
      status: 'unavailable',
      message: 'Live exchange rates unavailable — showing offline reference rates.',
    };
  }
}
