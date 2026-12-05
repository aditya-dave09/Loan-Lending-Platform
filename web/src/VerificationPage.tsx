
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  Landmark,
  ShieldCheck,
  ShieldAlert,
  LoaderCircle,
  ArrowLeft,
} from "lucide-react";

import { verifyAgreement } from "./api";
import type { AgreementVerification } from "./api";

export default function VerificationPage() {
  const { loanId } = useParams<{ loanId: string }>();

  const [result, setResult] =
    useState<AgreementVerification | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError("");
    setResult(null);

    if (!loanId) {
      setError("Invalid verification link.");
      setLoading(false);
      return;
    }

    verifyAgreement(loanId)
      .then((data) => {
        if (active) setResult(data);
      })
      .catch(() => {
        if (active) {
          setError(
            "Unable to verify this agreement. Check the link or try again later."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [loanId]);

  return (
    <main className="min-h-screen bg-slate-50 px-5 py-12">
      <div className="mx-auto max-w-lg">

        <Link
          to="/"
          className="mb-8 flex items-center justify-center gap-3"
        >
          <span className="rounded-xl bg-teal-600 p-3 text-white">
            <Landmark size={25} />
          </span>

          <span className="text-2xl font-bold text-slate-900">
            LoanForge
          </span>
        </Link>

        <section className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">

          <p className="mb-7 text-xs font-bold uppercase tracking-widest text-slate-500">
            Agreement Verification
          </p>

          {loading && (
            <div role="status">
              <LoaderCircle
                className="mx-auto animate-spin text-teal-600"
                size={42}
              />

              <p className="mt-5 text-slate-600">
                Checking agreement integrity...
              </p>
            </div>
          )}

          {error && (
            <div role="alert">
              <ShieldAlert
                className="mx-auto text-amber-600"
                size={56}
              />

              <h1 className="mt-5 text-2xl font-bold">
                Verification unavailable
              </h1>

              <p className="mt-3 text-slate-600">
                {error}
              </p>
            </div>
          )}

          {result && (
            <>
              {result.valid ? (
                <ShieldCheck
                  className="mx-auto text-green-600"
                  size={64}
                />
              ) : (
                <ShieldAlert
                  className="mx-auto text-red-600"
                  size={64}
                />
              )}

              <h1
                className={`mt-5 text-3xl font-bold ${
                  result.valid
                    ? "text-green-700"
                    : "text-red-700"
                }`}
              >
                {result.valid
                  ? "Integrity Verified"
                  : "Integrity Check Failed"}
              </h1>

              <p className="mt-3 text-sm text-slate-500">
                {result.valid
                  ? "The stored agreement fields match their recorded integrity hash."
                  : "The integrity check did not match the stored record."}
              </p>

              <div className="mt-8 space-y-5 rounded-2xl bg-slate-50 p-6 text-left">

                <div>
                  <p className="text-sm text-slate-500">
                    Agreement number
                  </p>

                  <p className="mt-1 font-bold text-slate-900">
                    {result.agreementNumber}
                  </p>
                </div>

                <div>
                  <p className="text-sm text-slate-500">
                    Agreement status
                  </p>

                  <span className="mt-2 inline-block rounded-full bg-slate-200 px-4 py-1 text-sm font-semibold">
                    {result.status.replaceAll("_", " ")}
                  </span>
                </div>
              </div>
            </>
          )}

          <p className="mt-8 text-xs leading-6 text-slate-500">
            This check verifies selected stored agreement fields.
            It does not authenticate the scanned PDF, certify
            identities, or guarantee legal enforceability.
          </p>

          <Link
            to="/"
            className="mt-7 inline-flex items-center gap-2 font-semibold text-teal-700"
          >
            <ArrowLeft size={17} />
            Return to LoanForge
          </Link>

        </section>
      </div>
    </main>
  );
}
