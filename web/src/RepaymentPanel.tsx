import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { CreditCard, RefreshCw } from "lucide-react";
import { getRepaymentSchedule, recordRepayment, reviewRepayment, inr } from "./api";
import type { LoanDetails, PaymentMethod, RepaymentData, Session } from "./api";

interface Props { loan: LoanDetails; session: Session; onChanged: () => void; }
const labels: Record<string, string> = { LEGACY_RECORDED: "Previously recorded · not lender-confirmed", PENDING: "Awaiting lender review", APPROVED: "Lender acknowledged", REJECTED: "Rejected" };
const field = "mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 focus:border-teal-600";
const button = "rounded-xl bg-teal-600 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50";
const errText = (err: unknown) => err instanceof Error ? err.message : "Request failed";
export default function RepaymentPanel({ loan, session, onChanged }: Props) {
  const [data, setData] = useState<RepaymentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("UPI");
  const [reference, setReference] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const role = loan.participants.find(p => p.user.id === session.user.id)?.role;
  useEffect(() => {
    let active = true;
    setLoading(true);
    getRepaymentSchedule(session.accessToken, loan.id).then(result => { if (active) setData(result); }).catch(err => { if (active) { setData(null); setError(errText(err)); } }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [session.accessToken, loan.id, reload]);
  const first = data?.schedule.find(row => row.status !== "PAID");
  const payable = first && ["DUE", "PARTIALLY_PAID", "OVERDUE"].includes(first.status) ? first : undefined;
  const balance = payable ? (Math.round(Number(payable.amountDue) * 100) - Math.round(Number(payable.paidAmount) * 100)) / 100 : 0;
  const pending = payable?.transactions.some(t => t.reviewStatus === "PENDING");
  const refresh = () => { setReload(n => n + 1); onChanged(); };
  async function report(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!payable || pending || busy || loading) return;
    const value = Number(amount);
    if (!/^\d+(\.\d{1,2})?$/.test(amount.trim()) || !Number.isFinite(value) || value <= 0 || value > balance) { setError("Enter a valid amount within the installment balance."); return; }
    if (!window.confirm("Submit a fictional repayment report for lender review? No funds are transferred.")) return;
    setBusy(true); setError(""); setMessage("");
    try { await recordRepayment(session.accessToken, payable.id, { amountPaid: value, paymentMethod: method, transactionRef: reference.trim(), notes: "" }); setAmount(""); setReference(""); setMessage("Report submitted. The balance is unchanged until the lender acknowledges it."); refresh(); }
    catch (err) { setError(errText(err)); } finally { setBusy(false); }
  }
  async function review(id: string, decision: "APPROVED" | "REJECTED") {
    if (busy || loading) return;
    if (!window.confirm(decision === "APPROVED" ? "Acknowledge this fictional repayment and update the recorded balance?" : "Reject this repayment report? The balance will remain unchanged.")) return;
    setBusy(true); setError(""); setMessage("");
    try { await reviewRepayment(session.accessToken, id, decision); setMessage(decision === "APPROVED" ? "Repayment acknowledged." : "Report rejected. Balance unchanged."); refresh(); }
    catch (err) { setError(errText(err)); } finally { setBusy(false); }
  }
  return <section className="mt-7 rounded-2xl border border-slate-200 bg-white p-6 sm:p-7">
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3"><div className="rounded-xl bg-teal-50 p-3 text-teal-700"><CreditCard size={25}/></div><div><h2 className="text-xl font-bold text-slate-900">Repayment tracking</h2><p className="text-sm text-slate-500">Report, review and track installment payments.</p></div></div>
      <button type="button" disabled={loading || busy} onClick={() => { setError(""); refresh(); }} className="flex items-center gap-2 text-sm font-semibold text-teal-700 disabled:opacity-50"><RefreshCw size={16}/>Refresh</button>
    </div>
    <p className="mb-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Demo only. Use fictional payment references. Lender acknowledgment is not independent proof of receipt; no funds are transferred.</p>
    {loading && <p role="status" className="mb-4 text-sm text-slate-500">Loading repayments…</p>}
    {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
    {message && <p role="status" className="mb-4 rounded-xl bg-teal-50 p-4 text-sm text-teal-800">{message}</p>}
    {data && <>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[["Total scheduled", data.summary.totalRepayable], ["Recorded as paid", data.summary.totalPaid], ["Outstanding", data.summary.totalRemaining], ["Pending review", data.summary.pendingAmount]].map(([label,value]) => <div key={label} className="rounded-xl bg-slate-50 p-4"><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-xl font-bold text-slate-900">{inr(value)}</p></div>)}</div>
      {loan.status === "ACTIVE" && role === "BORROWER" && pending && <p className="mt-5 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">A report for this installment is awaiting lender review. You can submit another after it is reviewed.</p>}
      {loan.status === "ACTIVE" && role === "BORROWER" && payable && !pending && <form onSubmit={report} className="mt-6 border-t border-slate-100 pt-6"><h3 className="font-bold text-slate-900">Report installment #{payable.installment}</h3><p className="mt-1 text-sm text-slate-500">Remaining: {inr(balance)}</p><div className="mt-4 grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium">Amount (INR)<input type="number" min="0.01" max={balance} step="0.01" required className={field} value={amount} onChange={e => setAmount(e.target.value)}/></label><label className="text-sm font-medium">Payment method<select className={field} value={method} onChange={e => setMethod(e.target.value as PaymentMethod)}>{["UPI","BANK_TRANSFER","CASH","CHEQUE","OTHER"].map(m => <option key={m} value={m}>{m.replace("_", " ")}</option>)}</select></label><label className="text-sm font-medium sm:col-span-2">Fictional reference (optional)<input maxLength={100} className={field} value={reference} onChange={e => setReference(e.target.value)} placeholder="DEMO-TXN-001"/></label></div><button disabled={busy || loading} className={button + " mt-4"}>Submit repayment report</button></form>}
      <h3 className="mt-7 text-lg font-bold text-slate-900">Repayment history</h3>
      {!data.schedule.some(row => row.transactions.length) && <p className="mt-2 text-sm text-slate-500">No repayment reports yet.</p>}
      <div className="mt-3 space-y-3">{data.schedule.flatMap(row => row.transactions.map(t => <div key={t.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4"><div><p className="font-semibold">{inr(t.amountPaid)} · Installment #{row.installment}</p><p className="mt-1 text-sm text-slate-600">{labels[t.reviewStatus] || "Previously recorded"} · {t.paymentMethod.replace("_", " ")}</p><p className="text-xs text-slate-500">Reported {new Date(t.paidAt).toLocaleString("en-IN")}{t.transactionRef ? ` · ${t.transactionRef}` : ""}</p>{t.rejectionReason && <p className="text-sm text-red-700">{t.rejectionReason}</p>}</div>{loan.status === "ACTIVE" && role === "LENDER" && t.reviewStatus === "PENDING" && <div className="flex gap-2"><button type="button" disabled={busy || loading} className={button} onClick={() => review(t.id,"APPROVED")}>Acknowledge</button><button type="button" disabled={busy || loading} className="rounded-xl border border-red-200 px-4 py-3 text-sm font-semibold text-red-700 disabled:opacity-50" onClick={() => review(t.id,"REJECTED")}>Reject</button></div>}</div>))}</div>
      {loan.status === "COMPLETED" && <p className="mt-5 rounded-xl bg-green-50 p-4 text-sm text-green-800">All installments are recorded as paid.</p>}
      <p className="mt-4 text-xs text-slate-500">Previously recorded payments are retained in the balance and are not represented as newly acknowledged.</p>
    </>}
  </section>;
}
