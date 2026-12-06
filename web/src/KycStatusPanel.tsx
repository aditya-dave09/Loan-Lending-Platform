import { useEffect, useState } from "react";
import { ShieldCheck, AlertCircle, RefreshCw } from "lucide-react";
import { getKycStatus, submitDemoKyc, type KycStatusResponse } from "./api";

export default function KycStatusPanel({ token }: { token: string }) {
  const [kyc, setKyc] = useState<KycStatusResponse | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [consent, setConsent] = useState(false);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    let active = true;
    getKycStatus(token).then(r => { if (active) { setKyc(r); setError(""); } })
      .catch(e => { if (active) setError(e instanceof Error ? e.message : "Unable to load status"); });
    return () => { active = false; };
  }, [token, refresh]);
  async function submit() {
    setBusy(true); setError("");
    try { await submitDemoKyc(token); setKyc(await getKycStatus(token)); setConsent(false); }
    catch (e) { setError(e instanceof Error ? e.message : "Submission failed"); }
    finally { setBusy(false); }
  }
  const verified = kyc?.status === "VERIFIED";
  const title = !kyc ? "Checking eligibility…" : verified ? "Demo eligibility approved" :
    kyc.status === "PENDING" ? "Review pending" : kyc.status === "REJECTED" ? "Review rejected" : "Demo eligibility required";
  return <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6">
    <div className="flex items-start gap-4">
      <div className={`rounded-xl p-3 ${verified ? "bg-teal-50 text-teal-700" : "bg-amber-50 text-amber-700"}`}>
        {verified ? <ShieldCheck size={25} /> : <AlertCircle size={25} />}
      </div>
      <div className="min-w-0 flex-1">
        <h2 className="text-lg font-bold text-slate-900">{title}</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">{verified ? "You may participate in fictional agreements." : kyc?.status === "PENDING" ? "An administrator must review your request." : "Submit a synthetic eligibility request to test the onboarding workflow."} No real identity verification is performed. Do not upload identity documents.</p>
        {kyc && !kyc.demoEnabled && !verified && <p className="mt-2 text-sm text-slate-500">Demo submission is not enabled on this server.</p>}
        {kyc?.status === "REJECTED" && kyc.rejectionReason && <p className="mt-2 text-sm text-red-700">Reason: {kyc.rejectionReason}</p>}
        {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
        {kyc?.canSubmit && <div className="mt-4 space-y-3">
          <label className="flex items-start gap-2 text-sm text-slate-700"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} className="mt-1" /> I understand this is a fictional workflow, not identity verification.</label>
          <button type="button" disabled={!consent || busy} onClick={submit} className="rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Submitting…" : "Submit demo request"}</button>
        </div>}
        <button type="button" disabled={busy} onClick={() => setRefresh(n => n + 1)} className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-teal-700"><RefreshCw size={15} /> Refresh status</button>
      </div>
    </div>
  </section>;
}
