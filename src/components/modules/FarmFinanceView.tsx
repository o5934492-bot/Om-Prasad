import React, { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Download, Plus, Trash2 } from 'lucide-react';
import type { ExpenseCategory, ExpenseRecord, RevenueRecord } from '../../types/agri';
import { calculateFinanceSummary, validateExpenseInput } from '../../utils/agriLogic';
import { AnimatedCounter } from '../animations/AnimatedCounter';
import { apiFetch } from '../../utils/apiClient';

interface FarmFinanceViewProps {
  expenses: ExpenseRecord[];
  revenues: RevenueRecord[];
  onAddExpense: (e: ExpenseRecord) => void;
  onDeleteExpense: (id: string) => void;
  onAddRevenue: (r: RevenueRecord) => void;
  onDeleteRevenue: (id: string) => void;
}

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Seeds',
  'Fertilizers',
  'Pesticides',
  'Labour',
  'Irrigation',
  'Electricity',
  'Equipment',
  'Transportation',
  'Storage',
  'Other',
];

export const FarmFinanceView: React.FC<FarmFinanceViewProps> = ({
  expenses,
  revenues,
  onAddExpense,
  onDeleteExpense,
  onAddRevenue,
  onDeleteRevenue,
}) => {
  const prefersReduced = useReducedMotion();
  const summary = calculateFinanceSummary(expenses, revenues);

  const [expForm, setExpForm] = useState({
    category: 'Seeds' as ExpenseCategory,
    crop: 'Wheat',
    amount: '',
    date: new Date().toISOString().slice(0, 10),
    notes: '',
  });
  const [expError, setExpError] = useState<string | null>(null);
  const [savingExp, setSavingExp] = useState(false);

  const [revForm, setRevForm] = useState({
    crop: 'Wheat',
    expectedQuantityQuintals: '',
    expectedPricePerQuintal: '',
    date: new Date().toISOString().slice(0, 10),
    status: 'estimated' as 'estimated' | 'realized',
  });
  const [revError, setRevError] = useState<string | null>(null);
  const [savingRev, setSavingRev] = useState(false);

  const handleAddExp = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(expForm.amount);
    const err = validateExpenseInput({
      crop: expForm.crop,
      amount: numericAmount,
      date: expForm.date,
    });
    if (err) {
      setExpError(err);
      return;
    }
    setExpError(null);
    setSavingExp(true);
    try {
      const res = await apiFetch<{ item: ExpenseRecord }>('/api/expenses', {
        method: 'POST',
        body: JSON.stringify({
          category: expForm.category,
          crop: expForm.crop.trim(),
          amount: numericAmount,
          date: expForm.date,
          notes: expForm.notes.trim(),
        }),
      });
      onAddExpense(res.item);
      setExpForm((p) => ({ ...p, amount: '', notes: '' }));
    } catch (errObj: any) {
      setExpError(errObj.message);
    } finally {
      setSavingExp(false);
    }
  };

  const handleAddRev = async (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(revForm.expectedQuantityQuintals);
    const price = Number(revForm.expectedPricePerQuintal);
    if (!revForm.crop.trim() || qty <= 0 || price <= 0) {
      setRevError('Crop, positive quantity, and positive price per quintal are required.');
      return;
    }
    setRevError(null);
    setSavingRev(true);
    try {
      const res = await apiFetch<{ item: RevenueRecord }>('/api/revenues', {
        method: 'POST',
        body: JSON.stringify({
          crop: revForm.crop.trim(),
          expectedQuantityQuintals: qty,
          expectedPricePerQuintal: price,
          date: revForm.date,
          status: revForm.status,
        }),
      });
      onAddRevenue(res.item);
      setRevForm((p) => ({ ...p, expectedQuantityQuintals: '', expectedPricePerQuintal: '' }));
    } catch (errObj: any) {
      setRevError(errObj.message || 'Unable to add revenue projection.');
    } finally {
      setSavingRev(false);
    }
  };

  const handleDownloadCsv = () => {
    const rows = [
      ['Type', 'Category/Status', 'Crop', 'Amount (INR)', 'Date', 'Notes'],
      ...expenses.map((e) => ['Expense', e.category, e.crop, String(e.amount), e.date, e.notes]),
      ...revenues.map((r) => [
        'Revenue',
        r.status,
        r.crop,
        String(Math.round(r.expectedQuantityQuintals * r.expectedPricePerQuintal)),
        r.date,
        `${r.expectedQuantityQuintals} qtl @ ₹${r.expectedPricePerQuintal}/qtl`,
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kisansetu-farm-finance-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const maxCatVal = Math.max(1, ...Object.values(summary.byCategory));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1F4D3A]">Farm Finance & Profit Calculator</h1>
          <p className="text-sm text-[#27332C]/75">
            Transparent accounting: Profit = (Expected harvest × Sale price) − Sum of recorded expenses.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadCsv}
          className="inline-flex items-center gap-2 rounded-lg border border-[#1F4D3A]/25 bg-white px-4 py-2 text-xs font-semibold text-[#1F4D3A] hover:bg-[#DCE8D5]/50 transition-colors cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>Download CSV Report</span>
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-[#1F4D3A]/15 bg-white p-5">
          <p className="text-xs font-medium text-[#8B674A]">Total Recorded Expenses</p>
          <p className="mt-1 text-2xl font-bold text-[#1F4D3A]" data-testid="finance-total-expenses">
            <AnimatedCounter value={summary.totalExpenses} prefix="₹" />
          </p>
        </div>
        <div className="rounded-xl border border-[#1F4D3A]/15 bg-white p-5">
          <p className="text-xs font-medium text-[#8B674A]">Estimated Gross Revenue</p>
          <p className="mt-1 text-2xl font-bold text-[#1F4D3A]" data-testid="finance-total-revenue">
            <AnimatedCounter value={summary.estimatedRevenue} prefix="₹" />
          </p>
        </div>
        <div className="rounded-xl border border-[#1F4D3A]/15 bg-white p-5">
          <p className="text-xs font-medium text-[#8B674A]">Estimated Net Profit</p>
          <p
            className={`mt-1 text-2xl font-bold ${summary.estimatedProfit >= 0 ? 'text-[#1F4D3A]' : 'text-[#C9784A]'}`}
            data-testid="finance-net-profit"
          >
            <AnimatedCounter value={summary.estimatedProfit} prefix="₹" />
          </p>
        </div>
      </div>

      {/* Category Chart + Crop-wise Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 rounded-2xl border border-[#1F4D3A]/15 bg-white p-5">
          <h2 className="font-display text-base font-bold text-[#1F4D3A]">Expenses by Category</h2>
          <div className="mt-4 space-y-2.5">
            {EXPENSE_CATEGORIES.filter((c) => summary.byCategory[c] > 0).map((cat) => {
              const val = summary.byCategory[cat];
              const pct = Math.round((val / maxCatVal) * 100);
              return (
                <div key={cat}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium text-[#1F4D3A]">{cat}</span>
                    <span className="font-mono text-[#27332C]/80 tabular-nums">₹{val.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[#DCE8D5]">
                    <motion.div
                      initial={prefersReduced ? false : { width: 0 }}
                      animate={{ width: `${pct}%` }}
                      transition={{ duration: 0.6 }}
                      className="h-full rounded-full bg-[#1F4D3A]"
                    />
                  </div>
                </div>
              );
            })}
            {expenses.length === 0 && (
              <p className="text-xs text-[#27332C]/70">No expenses logged yet.</p>
            )}
          </div>
        </div>

        <div className="lg:col-span-6 rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 overflow-x-auto">
          <h2 className="font-display text-base font-bold text-[#1F4D3A]">Crop-Wise Profit & Loss</h2>
          <table className="mt-3 w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[#1F4D3A]/15 text-[#8B674A]">
                <th className="py-2">Crop</th>
                <th className="py-2 text-right">Expenses</th>
                <th className="py-2 text-right">Est. Revenue</th>
                <th className="py-2 text-right">Est. Profit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F4D3A]/10">
              {summary.byCrop.map((row) => (
                <tr key={row.crop}>
                  <td className="py-2.5 font-semibold text-[#1F4D3A]">{row.crop}</td>
                  <td className="py-2.5 text-right font-mono tabular-nums">₹{row.expenses.toLocaleString('en-IN')}</td>
                  <td className="py-2.5 text-right font-mono tabular-nums">₹{row.revenue.toLocaleString('en-IN')}</td>
                  <td className={`py-2.5 text-right font-mono font-bold tabular-nums ${row.profit >= 0 ? 'text-[#1F4D3A]' : 'text-[#C9784A]'}`}>
                    ₹{row.profit.toLocaleString('en-IN')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Forms & Ledgers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#1F4D3A]">Record Expense</h2>
          <form onSubmit={handleAddExp} className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label htmlFor="exp-cat" className="block font-semibold text-[#1F4D3A] mb-1">Category</label>
              <select
                id="exp-cat"
                value={expForm.category}
                onChange={(e) => setExpForm((p) => ({ ...p, category: e.target.value as ExpenseCategory }))}
                className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="exp-crop" className="block font-semibold text-[#1F4D3A] mb-1">Crop</label>
              <input
                id="exp-crop"
                type="text"
                required
                value={expForm.crop}
                onChange={(e) => setExpForm((p) => ({ ...p, crop: e.target.value }))}
                className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="exp-amt" className="block font-semibold text-[#1F4D3A] mb-1">Amount (₹)</label>
              <input
                id="exp-amt"
                type="number"
                required
                min="1"
                value={expForm.amount}
                onChange={(e) => setExpForm((p) => ({ ...p, amount: e.target.value }))}
                placeholder="e.g. 1500"
                className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label htmlFor="exp-date" className="block font-semibold text-[#1F4D3A] mb-1">Date</label>
              <input
                id="exp-date"
                type="date"
                required
                value={expForm.date}
                onChange={(e) => setExpForm((p) => ({ ...p, date: e.target.value }))}
                className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
              />
            </div>
            <div className="col-span-2">
              <label htmlFor="exp-notes" className="block font-semibold text-[#1F4D3A] mb-1">Notes</label>
              <input
                id="exp-notes"
                type="text"
                value={expForm.notes}
                onChange={(e) => setExpForm((p) => ({ ...p, notes: e.target.value }))}
                placeholder="Optional supplier or activity note"
                className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
              />
            </div>
            {expError && <p className="col-span-2 text-xs text-[#C9784A]">{expError}</p>}
            <button
              type="submit"
              disabled={savingExp}
              className="col-span-2 inline-flex items-center justify-center gap-2 rounded-lg bg-[#1F4D3A] py-2.5 text-sm font-semibold text-white hover:bg-[#163829] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{savingExp ? 'Adding...' : 'Add Expense'}</span>
            </button>
          </form>

          <div className="divide-y divide-[#1F4D3A]/10 max-h-64 overflow-y-auto">
            {expenses.map((exp) => (
              <div key={exp.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-semibold text-[#1F4D3A]">
                    {exp.category} · {exp.crop}
                  </p>
                  <p className="text-[#8B674A]">
                    {exp.date} {exp.notes ? `· ${exp.notes}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-[#1F4D3A] tabular-nums">
                    ₹{exp.amount.toLocaleString('en-IN')}
                  </span>
                  <button
                    type="button"
                    aria-label={`Delete expense ${exp.category} ${exp.amount}`}
                    onClick={async () => {
                      setExpError(null);
                      try {
                        await apiFetch(`/api/expenses/${exp.id}`, { method: 'DELETE' });
                        onDeleteExpense(exp.id);
                      } catch (errObj: any) {
                        setExpError(errObj.message || 'Unable to delete expense.');
                      }
                    }}
                    className="p-1 text-[#27332C]/55 hover:text-[#C9784A] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#1F4D3A]">Expected / Realized Harvest Revenue</h2>
          <form onSubmit={handleAddRev} className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-[#1F4D3A] mb-1">Crop</label>
              <input
                type="text"
                required
                value={revForm.crop}
                onChange={(e) => setRevForm((p) => ({ ...p, crop: e.target.value }))}
                className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#1F4D3A] mb-1">Status</label>
              <select
                value={revForm.status}
                onChange={(e) => setRevForm((p) => ({ ...p, status: e.target.value as any }))}
                className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
              >
                <option value="estimated">Estimated</option>
                <option value="realized">Realized Sale</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#1F4D3A] mb-1">Quantity (Quintals)</label>
              <input
                type="number"
                required
                min="0.5"
                step="0.5"
                value={revForm.expectedQuantityQuintals}
                onChange={(e) => setRevForm((p) => ({ ...p, expectedQuantityQuintals: e.target.value }))}
                className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#1F4D3A] mb-1">Price (₹ / Quintal)</label>
              <input
                type="number"
                required
                min="1"
                value={revForm.expectedPricePerQuintal}
                onChange={(e) => setRevForm((p) => ({ ...p, expectedPricePerQuintal: e.target.value }))}
                className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm font-mono"
              />
            </div>
            {revError && <p className="col-span-2 text-xs text-[#C9784A]">{revError}</p>}
            <button
              type="submit"
              disabled={savingRev}
              className="col-span-2 inline-flex items-center justify-center gap-2 rounded-lg bg-[#6DAB72] py-2.5 text-sm font-semibold text-[#143326] hover:bg-[#5b9a60] disabled:opacity-60 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{savingRev ? 'Adding...' : 'Add Revenue Projection'}</span>
            </button>
          </form>

          <div className="divide-y divide-[#1F4D3A]/10 max-h-64 overflow-y-auto">
            {revenues.map((rev) => (
              <div key={rev.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-semibold text-[#1F4D3A]">
                    {rev.crop} ({rev.status})
                  </p>
                  <p className="text-[#8B674A] font-mono tabular-nums">
                    {rev.expectedQuantityQuintals} qtl × ₹{rev.expectedPricePerQuintal.toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-[#1F4D3A] tabular-nums">
                    ₹{Math.round(rev.expectedQuantityQuintals * rev.expectedPricePerQuintal).toLocaleString('en-IN')}
                  </span>
                  <button
                    type="button"
                    aria-label={`Delete revenue ${rev.crop}`}
                    onClick={async () => {
                      setRevError(null);
                      try {
                        await apiFetch(`/api/revenues/${rev.id}`, { method: 'DELETE' });
                        onDeleteRevenue(rev.id);
                      } catch (errObj: any) {
                        setRevError(errObj.message || 'Unable to delete revenue projection.');
                      }
                    }}
                    className="p-1 text-[#27332C]/55 hover:text-[#C9784A] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
