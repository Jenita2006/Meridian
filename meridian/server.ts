import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  createDemoBudgets,
  createDemoTransactions,
  getExchangeRates,
  loadState,
  updatePreferences,
  updateState,
} from './server/store.ts';
import type {
  Budget,
  BudgetTarget,
  CurrencyCode,
  ThemeMode,
  Transaction,
  TransactionCategory,
  TransactionType,
} from './src/types/finance.ts';
import {
  CURRENCY_OPTIONS,
  EXPENSE_CATEGORIES,
  TRANSACTION_CATEGORIES,
} from './src/types/finance.ts';

const PORT = 3000;

function isValidCurrency(val: unknown): val is CurrencyCode {
  return typeof val === 'string' && CURRENCY_OPTIONS.some((c) => c.code === val);
}

function isValidCategory(val: unknown): val is TransactionCategory {
  return typeof val === 'string' && (TRANSACTION_CATEGORIES as string[]).includes(val);
}

function isValidBudgetTarget(val: unknown): val is BudgetTarget {
  return (
    val === 'Overall' ||
    (typeof val === 'string' && (EXPENSE_CATEGORIES as string[]).includes(val))
  );
}

function isValidDate(val: unknown): val is string {
  return typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val);
}

function isValidMonth(val: unknown): val is string {
  return typeof val === 'string' && /^\d{4}-\d{2}$/.test(val);
}

function sanitizeText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Load persisted data
  app.get('/api/data', (_req: Request, res: Response) => {
    const state = loadState();
    res.json(state);
  });

  // Live Exchange Rates
  app.get('/api/exchange-rates', async (req: Request, res: Response) => {
    const force = req.query.refresh === '1' || req.query.refresh === 'true';
    const info = await getExchangeRates(force);
    res.json(info);
  });

  // Preferences (Currency & Theme)
  app.put('/api/preferences', (req: Request, res: Response) => {
    const currency = req.body?.currency;
    const theme = req.body?.theme as ThemeMode | undefined;

    if (currency !== undefined && !isValidCurrency(currency)) {
      res.status(400).json({ error: 'Unsupported currency selection.' });
      return;
    }
    if (theme !== undefined && theme !== 'light' && theme !== 'dark') {
      res.status(400).json({ error: 'Invalid theme mode.' });
      return;
    }

    const updated = updatePreferences({
      ...(currency ? { currency } : {}),
      ...(theme ? { theme } : {}),
    });
    res.json({ preferences: updated.preferences });
  });

  // Add Transaction
  app.post('/api/transactions', (req: Request, res: Response) => {
    const type: TransactionType = req.body?.type === 'income' ? 'income' : 'expense';
    const amount = Number(req.body?.amount);
    const currency = req.body?.currency;
    const category = req.body?.category;
    const date = req.body?.date;
    const description = sanitizeText(req.body?.description, 120);

    if (!Number.isFinite(amount) || amount <= 0 || amount > 100_000_000) {
      res.status(400).json({ error: 'Please enter an amount greater than zero.' });
      return;
    }
    if (!isValidCurrency(currency)) {
      res.status(400).json({ error: 'Please select a valid currency.' });
      return;
    }
    if (!isValidCategory(category)) {
      res.status(400).json({ error: 'Please select a valid category.' });
      return;
    }
    if (!isValidDate(date)) {
      res.status(400).json({ error: 'Please select a valid date.' });
      return;
    }
    if (!description) {
      res.status(400).json({ error: 'Please enter a short description.' });
      return;
    }

    const tx: Transaction = {
      id: `tx_${crypto.randomUUID().slice(0, 10)}`,
      type,
      amount: Math.round(amount * 100) / 100,
      currency,
      category,
      date,
      description,
      createdAt: new Date().toISOString(),
    };

    const next = updateState((s) => ({
      ...s,
      transactions: [tx, ...s.transactions],
    }));

    res.status(201).json({ transaction: tx, transactions: next.transactions });
  });

  // Edit Transaction
  app.put('/api/transactions/:id', (req: Request, res: Response) => {
    const id = req.params.id;
    const type: TransactionType = req.body?.type === 'income' ? 'income' : 'expense';
    const amount = Number(req.body?.amount);
    const currency = req.body?.currency;
    const category = req.body?.category;
    const date = req.body?.date;
    const description = sanitizeText(req.body?.description, 120);

    if (
      !Number.isFinite(amount) ||
      amount <= 0 ||
      amount > 100_000_000 ||
      !isValidCurrency(currency) ||
      !isValidCategory(category) ||
      !isValidDate(date) ||
      !description
    ) {
      res.status(400).json({ error: 'Please provide valid transaction details.' });
      return;
    }

    let updatedTx: Transaction | null = null;
    updateState((s) => ({
      ...s,
      transactions: s.transactions.map((t) => {
        if (t.id !== id) return t;
        updatedTx = {
          ...t,
          type,
          amount: Math.round(amount * 100) / 100,
          currency,
          category,
          date,
          description,
        };
        return updatedTx;
      }),
    }));

    if (!updatedTx) {
      res.status(404).json({ error: 'Transaction not found.' });
      return;
    }
    res.json({ transaction: updatedTx });
  });

  // Delete Transaction
  app.delete('/api/transactions/:id', (req: Request, res: Response) => {
    const id = req.params.id;
    let removed = false;
    updateState((s) => {
      const filtered = s.transactions.filter((t) => t.id !== id);
      removed = filtered.length !== s.transactions.length;
      return { ...s, transactions: filtered };
    });
    if (!removed) {
      res.status(404).json({ error: 'Transaction not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // Save / Update Budget
  app.post('/api/budgets', (req: Request, res: Response) => {
    const category = req.body?.category;
    const limit = Number(req.body?.limit);
    const currency = req.body?.currency;
    const month = req.body?.month;

    if (!isValidBudgetTarget(category)) {
      res.status(400).json({ error: 'Invalid budget category.' });
      return;
    }
    if (!Number.isFinite(limit) || limit <= 0 || limit > 100_000_000) {
      res.status(400).json({ error: 'Budget limit must be greater than zero.' });
      return;
    }
    if (!isValidCurrency(currency)) {
      res.status(400).json({ error: 'Invalid currency.' });
      return;
    }
    if (!isValidMonth(month)) {
      res.status(400).json({ error: 'Invalid month.' });
      return;
    }

    let savedBudget: Budget | null = null;
    updateState((s) => {
      const existing = s.budgets.find((b) => b.category === category && b.month === month);
      if (existing) {
        savedBudget = {
          ...existing,
          limit: Math.round(limit * 100) / 100,
          currency,
        };
        return {
          ...s,
          budgets: s.budgets.map((b) => (b.id === existing.id ? savedBudget! : b)),
        };
      }
      savedBudget = {
        id: `bdg_${crypto.randomUUID().slice(0, 10)}`,
        category,
        limit: Math.round(limit * 100) / 100,
        currency,
        month,
      };
      return {
        ...s,
        budgets: [...s.budgets, savedBudget],
      };
    });

    res.status(201).json({ budget: savedBudget });
  });

  // Delete Budget
  app.delete('/api/budgets/:id', (req: Request, res: Response) => {
    const id = req.params.id;
    let removed = false;
    updateState((s) => {
      const next = s.budgets.filter((b) => b.id !== id);
      removed = next.length !== s.budgets.length;
      return { ...s, budgets: next };
    });
    if (!removed) {
      res.status(404).json({ error: 'Budget not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // Clear all user data (replace demo with empty slate)
  app.post('/api/data/clear', (_req: Request, res: Response) => {
    const next = updateState((s) => ({
      ...s,
      transactions: [],
      budgets: [],
      isDemoData: false,
    }));
    res.json(next);
  });

  // Restore initial demo data
  app.post('/api/data/reset-demo', (_req: Request, res: Response) => {
    const next = updateState((s) => ({
      ...s,
      transactions: createDemoTransactions(),
      budgets: createDemoBudgets(),
      isDemoData: true,
    }));
    res.json(next);
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SpendWise server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SpendWise server:', err);
  process.exit(1);
});
