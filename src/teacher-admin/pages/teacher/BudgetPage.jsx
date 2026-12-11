import { useState } from "react";
import { Info, Plus, Trash2, Wallet } from "lucide-react";
import PageHeader from "../../components/PageHeader";
import ProgressBar from "../../components/ProgressBar";
import { useToast } from "../../components/ToastContext";
import { useTeacherData } from "../../data/teacherContext";
import useNow from "../../hooks/useNow";
import { MONTHS, formatDate, toISO } from "../../utils/dates";
import {
  EXPENSE_CATEGORIES,
  categoryTotals,
  formatMoney,
  money,
  monthKeyOf,
  monthSpent,
} from "../../utils/budget";

export default function BudgetPage() {
  const { expenses, budgetLimit, actions } = useTeacherData();
  const { notify } = useToast();
  const now = useNow();
  const todayIso = toISO(now);
  const monthKey = monthKeyOf(todayIso);

  const [limitDraft, setLimitDraft] = useState(String(budgetLimit));
  const [form, setForm] = useState({ amount: "", description: "", category: "Stationery", date: "" });
  const setField = (key) => (event) => setForm((old) => ({ ...old, [key]: event.target.value }));

  const spent = monthSpent(expenses, monthKey);
  const remaining = money(budgetLimit - spent);
  const over = remaining < 0;
  const percent = budgetLimit > 0 ? (spent / budgetLimit) * 100 : spent > 0 ? 100 : 0;
  const categories = categoryTotals(expenses, monthKey);

  const sorted = [...expenses].sort((a, b) => b.date.localeCompare(a.date));

  async function saveLimit(event) {
    event.preventDefault();
    const value = money(Number(limitDraft));
    if (limitDraft.trim() === "" || !Number.isFinite(value) || value < 0) {
      setLimitDraft(String(budgetLimit));
      return notify("Enter a valid budget amount.", "warn");
    }
    if (value === budgetLimit) return;
    await actions.setBudgetLimit(value);
    notify("Budget updated");
  }

  async function addExpense(event) {
    event.preventDefault();
    const amount = money(Number(form.amount));
    if (!form.amount || !Number.isFinite(amount) || amount <= 0) {
      return notify("Enter a valid expense amount.", "warn");
    }
    if (amount > 100000000) return notify("Please enter a smaller expense amount.", "warn");

    await actions.addExpense({
      amount,
      description: form.description.trim().slice(0, 80) || form.category,
      category: form.category,
      date: form.date || todayIso,
    });
    setForm((old) => ({ ...old, amount: "", description: "" }));
    notify("Expense added");
  }

  async function remove(expense) {
    await actions.deleteExpense(expense.id);
    notify("Expense deleted");
  }

  return (
    <>
      <PageHeader
        eyebrow="SPEND SMART"
        title="Budget & Expenses"
        subtitle={`Track what you spend on teaching essentials in ${MONTHS[now.getMonth()]}.`}
        icon={Wallet}
      />

      <section className="budget-overview">
        <article className="card budget-main-card">
          <span>{over ? "Over budget by" : "Remaining this month"}</span>
          <h2>{formatMoney(Math.abs(remaining))}</h2>
          <p>
            {formatMoney(spent)} spent of {formatMoney(budgetLimit)}
          </p>
          <ProgressBar value={percent} over={over} label="Budget used" />
          <strong className={over ? "over-budget-text" : ""}>
            {Math.round(percent)}% used{over ? " — over your budget" : ""}
          </strong>
        </article>

        <article className="card">
          <h2>Monthly budget limit</h2>
          <form className="ta-budget-limit" onSubmit={saveLimit}>
            <label className="ta-field">
              <span>Limit (₹)</span>
              <input
                type="number"
                min="0"
                inputMode="decimal"
                value={limitDraft}
                onChange={(e) => setLimitDraft(e.target.value)}
                onBlur={saveLimit}
              />
            </label>
            <button className="add-btn" type="submit">
              Save
            </button>
          </form>
          <p className="ta-muted" style={{ marginTop: 10 }}>
            <Info size={12} style={{ verticalAlign: "-2px" }} /> The limit applies to the current month.
          </p>
        </article>
      </section>

      <div className="ta-grid-split">
        <section className="card page-card">
          <h2>Add an expense</h2>
          <form className="ta-form" onSubmit={addExpense}>
            <label className="ta-field">
              <span>Amount (₹)</span>
              <input
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={form.amount}
                onChange={setField("amount")}
                placeholder="0"
              />
            </label>
            <label className="ta-field ta-field-wide">
              <span>Description</span>
              <input value={form.description} onChange={setField("description")} placeholder="e.g. Lab printouts" maxLength={80} />
            </label>
            <label className="ta-field">
              <span>Category</span>
              <select value={form.category} onChange={setField("category")}>
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="ta-field">
              <span>Date</span>
              <input type="date" value={form.date || todayIso} onChange={setField("date")} />
            </label>
            <div className="ta-form-actions">
              <button className="add-btn" type="submit">
                <Plus size={16} /> Add expense
              </button>
            </div>
          </form>

          <h2>Expense history</h2>
          <div className="expense-list">
            {sorted.map((expense) => (
              <div className="expense-row" key={expense.id}>
                <div className="expense-info">
                  <strong>{expense.description}</strong>
                  <small>
                    {expense.category} · {formatDate(expense.date)}
                  </small>
                </div>
                <span className="expense-amount">−{formatMoney(expense.amount)}</span>
                <button
                  type="button"
                  className="delete-btn"
                  onClick={() => remove(expense)}
                  aria-label={`Delete expense ${expense.description}`}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
            {sorted.length === 0 && <p className="empty-message">No expenses yet.</p>}
          </div>
        </section>

        <section className="card page-card">
          <h2>This month by category</h2>
          {categories.length === 0 && <p className="empty-message">No spending this month.</p>}
          {categories.map(({ category, total }) => (
            <div className="ta-bar-row" key={category}>
              <div className="ta-bar-label">
                <span>{category}</span>
                <span>{formatMoney(total)}</span>
              </div>
              <ProgressBar value={spent ? (total / spent) * 100 : 0} label={`${category} share of spending`} />
            </div>
          ))}
        </section>
      </div>
    </>
  );
}
