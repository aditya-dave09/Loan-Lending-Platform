import { useEffect, useState } from "react";
import { ShieldCheck, RefreshCw } from "lucide-react";
import { getPendingDemoKyc, reviewDemoKyc, type DemoKycQueue } from "./api";

const reason = "Demo workflow test: please resubmit";
export default function AdminKycPanel({ token }: { token: string }) {
  const [data, setData] = useState<DemoKycQueue | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    setData(null); setError("");
    getPendingDemoKyc(token, page).then(r => { if (active) setData(r); })
      .catch(e => { if (active) setError(e instanceof Error ? e.message : "Unable to load review queue"); });
    return () => { active = false; };
  }, [token, page, refresh]);
  async function review(id: string, reviewVersion: string, status: "VERIFIED" | "REJECTED") {
    setBusy(true); setError(""); setMessage("");
    try {
      await reviewDemoKyc(token, id, { status, reviewVersion, ...(status === "REJECTED" ? { rejectionReason: reason } : {}) });
      setMessage(status === "VERIFIED" ? "Demo eligibility approved." : "Demo request rejected; user may resubmit.");
      setPage(1); setRefresh(n => n + 1);
    } catch (e) { setError(e instanceof Error ? e.message : "Review failed"); }
    finally { setBusy(false); }
  }
  return <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="flex items-center gap-2 text-xl font-bold text-slate-900"><ShieldCheck className="text-teal-600" /> Admin · Demo review queue</h2>
      <button disabled={busy} onClick={() => setRefresh(n => n + 1)} className="inline-flex items-center gap-2 text-sm font-semibold text-teal-700"><RefreshCw size={16} /> Refresh</button></div>
    <p className="mt-2 text-sm text-slate-600">Review synthetic eligibility requests only. No real identity documents are collected.</p>
    {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {message && <p role="status" className="mt-4 text-sm text-teal-700">{message}</p>}
    {!data && !error && <p className="mt-4 text-sm text-slate-500">Loading…</p>}
    {data && <><p className="mt-4 text-sm font-semibold text-slate-600">{data.total} pending requests</p>
      {data.submissions.length === 0 && <p className="mt-3 text-slate-500">No requests on this page.</p>}
      <div className="mt-4 space-y-3">{data.submissions.map(item => <div key={item.id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 p-4">
        <div className="min-w-0"><p className="font-semibold text-slate-900">{item.user.firstName} {item.user.lastName}</p><p className="break-all text-sm text-slate-600">{item.user.email}</p><p className="text-xs text-slate-500">Submitted {new Date(item.submittedAt).toLocaleString()}</p></div>
        <div className="flex flex-wrap gap-2"><button disabled={busy} onClick={() => review(item.id, item.reviewVersion, "VERIFIED")} className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Approve demo</button><button disabled={busy} onClick={() => review(item.id, item.reviewVersion, "REJECTED")} className="rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 disabled:opacity-50">Reject</button></div>
      </div>)}</div>
      <div className="mt-4 flex items-center gap-3 text-sm"><button disabled={busy || page <= 1} onClick={() => setPage(n => n - 1)} className="rounded border px-3 py-1 disabled:opacity-40">Previous</button><span>Page {page}</span><button disabled={busy || page * data.limit >= data.total} onClick={() => setPage(n => n + 1)} className="rounded border px-3 py-1 disabled:opacity-40">Next</button></div>
    </>}
  </section>;
}
