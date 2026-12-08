
import { useEffect, useState } from "react";


import {
  Sparkles,
  X,
  RefreshCw,
  AlertCircle,
  CheckCircle,
  FileText,
  BookOpen,
  MessageCircle,
  Database,
  ShieldAlert,
} from "lucide-react";

import {
  getSavedSummary,
  generateReportSummary,
} from "../../services/aiReportService";

import { ApiError } from "../../services/api";
import AIReportChat from "./AIReportChat";

import type {
  AIReportResponse,
} from "../../types/aiReports";


interface Props {
  recordId: number;
  recordTitle: string;
  onClose: () => void;
  onUnauthorized: () => void;
  onSummarySaved: () => void;
}


function AIReportSummary({
  recordId,
  recordTitle,
  onClose,
  onUnauthorized,
  onSummarySaved,
}: Props) {

  const [result, setResult] =
    useState<AIReportResponse | null>(null);

  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] =
  useState<"summary" | "chat">("summary");

const [chatBusy, setChatBusy] =
  useState(false);

  const [generating, setGenerating] =
    useState(false);

  const [error, setError] = useState("");

  const [confirmed, setConfirmed] =
    useState(false);

  const [reloadCount, setReloadCount] =
    useState(0);

  const [loadFailed, setLoadFailed] =
    useState(false);


  // Load existing saved summary
  useEffect(() => {

    let cancelled = false;

    const loadSummary = async () => {

      setLoading(true);
      setError("");
      setResult(null);
      setConfirmed(false);
      setLoadFailed(false);

      try {

        const data = await getSavedSummary(recordId);

        if (!cancelled) {
          setResult(data);
        }

      } catch (err) {

        if (cancelled) return;

        if (
          err instanceof ApiError &&
          err.status === 404
        ) {

          // No saved summary yet
          setResult(null);

        } else if (
          err instanceof ApiError &&
          err.status === 401
        ) {

          onUnauthorized();

        } else {

          setLoadFailed(true);

          setError(
            err instanceof Error
              ? err.message
              : "Unable to retrieve AI summary."
          );

        }

      } finally {

        if (!cancelled) {
          setLoading(false);
        }

      }

    };

    void loadSummary();

    return () => {
      cancelled = true;
    };

  }, [recordId, onUnauthorized, reloadCount]);


  // Generate or regenerate summary
  const handleGenerate = async (
    regenerate: boolean = false
  ) => {

    if (generating || !confirmed) {
      return;
    }

    if (regenerate) {

      const proceed = window.confirm(
        "Regenerate this AI summary? " +
        "The existing saved summary will be replaced."
      );

      if (!proceed) return;

    }

    setGenerating(true);
    setError("");

    try {

      const data = await generateReportSummary(
        recordId,
        confirmed,
        regenerate
      );

      setResult(data);
      setConfirmed(false);

      onSummarySaved();

    } catch (err) {

      if (
        err instanceof ApiError &&
        err.status === 401
      ) {

        onUnauthorized();
        return;

      }

      if (
        err instanceof ApiError &&
        err.status === 409
      ) {

        setReloadCount((previous) => previous + 1);
        return;

      }

      setError(
        err instanceof Error
          ? err.message
          : "AI summarization failed."
      );

    } finally {

      setGenerating(false);

    }

  };


  const summary = result?.summary;


  // Reusable list section
  const renderList = (
    items: string[],
    emptyMessage: string
  ) => {

    if (items.length === 0) {

      return (
        <p className="text-sm text-slate-500">
          {emptyMessage}
        </p>
      );

    }

    return (

      <ul className="space-y-3">

        {items.map((item, index) => (

          <li
            key={index}
            className="flex gap-3 text-sm leading-relaxed text-slate-700"
          >

            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />

            <span>{item}</span>

          </li>

        ))}

      </ul>

    );

  };


  return (

    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">

      <div
        role="dialog"
        aria-modal="true"
        aria-label="AI medical report summary"
        className="flex h-[94dvh] min-h-0 w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
      >

        {/* Header */}

        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-2" >

          <div className="flex min-w-0 items-center gap-4">

            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-purple-100 text-purple-600">

              <Sparkles size={24} />

            </div>

            <div className="min-w-0">

              <h2 className="text-xl font-bold text-slate-900">
                AI Report Analysis
              </h2>

              <p className="truncate text-sm text-slate-500">
                {recordTitle}
              </p>

            </div>

          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={generating || chatBusy}
            aria-label="Close AI report analysis"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-40"
          >

            <X size={24} />

          </button>

        </div>

        {/* AI Analysis Tabs */}

<div className="flex shrink-0 gap-2 border-b border-slate-200 bg-white px-3 py-2">

  <button
    type="button"
    disabled={generating || chatBusy}
    onClick={() => setActiveTab("summary")}
    aria-pressed={activeTab === "summary"}
    className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition disabled:opacity-50 ${
      activeTab === "summary"
        ? "bg-purple-600 text-white"
        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
    }`}
  >

    <FileText size={18} />

    Report Summary

  </button>

  <button
    type="button"
    disabled={generating || chatBusy}
    onClick={() => setActiveTab("chat")}
    aria-pressed={activeTab === "chat"}
    className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition disabled:opacity-50 ${
      activeTab === "chat"
        ? "bg-purple-600 text-white"
        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
    }`}
  >

    <MessageCircle size={18} />

    Chat with Report

  </button>

</div>

{/* Chat Content */}

{activeTab === "chat" && (

  <AIReportChat
    key={recordId}
    recordId={recordId}
    recordTitle={recordTitle}
    onUnauthorized={onUnauthorized}
    onBusyChange={setChatBusy}
  />

)}
        {/* Content */}

          {activeTab === "summary" && (

          <div className="min-h-0 flex-1 overflow-y-auto bg-slate-50 p-6">


          {/* Loading saved summary */}

          {loading && (

            <div className="py-16 text-center">

              <RefreshCw
                size={32}
                className="mx-auto animate-spin text-purple-600"
              />

              <p className="mt-4 text-sm text-slate-500">
                Checking for a saved AI summary...
              </p>

            </div>

          )}


          {/* Error */}

          {error && (

            <div
              role="alert"
              className="mb-5 flex gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700"
            >

              <AlertCircle
                size={20}
                className="shrink-0"
              />

              <p className="text-sm">{error}</p>

            </div>

          )}


          {/* Retry failed retrieval */}

          {!loading && loadFailed && (

            <button
              type="button"
              onClick={() =>
                setReloadCount((previous) => previous + 1)
              }
              className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white"
            >
              Retry
            </button>

          )}


          {/* No saved summary */}

          {!loading && !loadFailed && !summary && (

            <div className="rounded-2xl border border-purple-100 bg-white p-8 text-center">

              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-purple-100 text-purple-600">

                <Sparkles size={32} />

              </div>

              <h3 className="mt-5 text-xl font-bold text-slate-900">
                Understand your medical report
              </h3>

              <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-slate-500">

                Gemini AI can explain medical terminology,
                summarize key findings and suggest questions
                to discuss with a healthcare professional.

              </p>

              <p className="mt-4 text-xs text-slate-400">

                Supports PDF reports, scanned PDFs, JPG, JPEG
and PNG images. Document text must be readable.

              </p>

            </div>

          )}


          {/* Generating indicator */}

          {generating && (

            <div
              role="status"
              className="my-5 rounded-xl border border-purple-200 bg-purple-50 p-6 text-center"
            >

              <RefreshCw
                size={30}
                className="mx-auto animate-spin text-purple-600"
              />

              <h3 className="mt-4 font-semibold text-purple-800">
                Analysing your report...
              </h3>

              <p className="mt-2 text-sm text-purple-600">

                Extracting and explaining medical information.
                Please wait.

              </p>

            </div>

          )}


          {/* AI results */}

          {!loading && summary && (

            <div className="space-y-5">


              {/* Source information */}

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">

                <div className="flex items-center gap-2 text-sm text-emerald-600">

                  <Database size={17} />

                  {result?.source === "database"
                    ? "Retrieved saved summary"
                    : "New summary generated and saved"}

                </div>

                <span className="text-xs text-slate-500">
                  Powered by {summary.model}
                </span>

                {result?.updated_at && (

                  <p className="w-full text-xs text-slate-500">

                    Last updated:{" "}

                    {new Date(
                      result.updated_at.endsWith("Z") ||
                      /[+-]\d{2}:\d{2}$/.test(result.updated_at)
                        ? result.updated_at
                        : `${result.updated_at}Z`
                    ).toLocaleString("en-IN")}

                  </p>

                )}

              </div>


              {/* Overall summary */}

              <section className="rounded-2xl border border-slate-200 bg-white p-6">

                <div className="mb-4 flex items-center gap-2">

                  <FileText
                    size={21}
                    className="text-blue-600"
                  />

                  <h3 className="font-semibold text-slate-900">
                    Overall Summary
                  </h3>

                </div>

                <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-blue-600">
                  {summary.report_type}
                </p>

                <p className="text-sm leading-relaxed text-slate-700">
                  {summary.overall_summary}
                </p>

              </section>


              {/* Key findings */}

              <section className="rounded-2xl border border-slate-200 bg-white p-6">

                <h3 className="mb-4 font-semibold text-slate-900">
                  Key Findings
                </h3>

                {renderList(
                  summary.key_findings,
                  "No key findings were identified."
                )}

              </section>


              {/* Abnormal findings */}

              <section className="rounded-2xl border border-amber-200 bg-white p-6">

                <div className="mb-4 flex items-center gap-2">

                  <AlertCircle
                    size={21}
                    className="text-amber-600"
                  />

                  <h3 className="font-semibold text-slate-900">
                    Abnormal Findings
                  </h3>

                </div>

                {summary.abnormal_findings.length === 0 ? (

                  <p className="text-sm text-slate-500">

                    No explicitly marked abnormal findings
                    were identified by the AI.

                    This does not establish that the report
                    is medically normal.

                  </p>

                ) : (

                  <div className="space-y-4">

                    {summary.abnormal_findings.map(
                      (finding, index) => (

                        <div
                          key={index}
                          className="rounded-xl border border-amber-100 bg-amber-50/50 p-4"
                        >

                          <div className="flex flex-wrap items-center justify-between gap-3">

                            <h4 className="font-semibold text-slate-900">
                              {finding.parameter}
                            </h4>

                            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
                              {finding.status}
                            </span>

                          </div>

                          <div className="mt-4 grid gap-3 sm:grid-cols-2">

                            <div>

                              <p className="text-xs text-slate-500">
                                Reported result
                              </p>

                              <p className="mt-1 font-semibold text-slate-900">
                                {finding.result}
                              </p>

                            </div>

                            <div>

                              <p className="text-xs text-slate-500">
                                Reference range
                              </p>

                              <p className="mt-1 text-sm font-medium text-slate-700">
                                {finding.reference_range}
                              </p>

                            </div>

                          </div>

                          <p className="mt-4 text-sm leading-relaxed text-slate-700">
                            {finding.explanation}
                          </p>

                        </div>

                      )
                    )}

                  </div>

                )}

              </section>


              {/* Normal findings */}

              <section className="rounded-2xl border border-emerald-200 bg-white p-6">

                <div className="mb-4 flex items-center gap-2">

                  <CheckCircle
                    size={21}
                    className="text-emerald-600"
                  />

                  <h3 className="font-semibold text-slate-900">
                    Normal Findings
                  </h3>

                </div>

                {renderList(
                  summary.normal_findings,
                  "No normal findings were identified."
                )}

              </section>


              {/* Medical terminology */}

              <section className="rounded-2xl border border-slate-200 bg-white p-6">

                <div className="mb-4 flex items-center gap-2">

                  <BookOpen
                    size={21}
                    className="text-purple-600"
                  />

                  <h3 className="font-semibold text-slate-900">
                    Medical Terms Explained
                  </h3>

                </div>

                {renderList(
                  summary.medical_terms_explained,
                  "No medical terminology was identified."
                )}

              </section>


              {/* Questions for doctor */}

              <section className="rounded-2xl border border-blue-200 bg-white p-6">

                <div className="mb-4 flex items-center gap-2">

                  <MessageCircle
                    size={21}
                    className="text-blue-600"
                  />

                  <h3 className="font-semibold text-slate-900">
                    Questions to Ask Your Doctor
                  </h3>

                </div>

                {renderList(
                  summary.questions_for_doctor,
                  "No questions were generated."
                )}

              </section>


              {/* Medical disclaimer */}

              <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">

                <ShieldAlert
                  size={22}
                  className="shrink-0 text-amber-600"
                />

                <div>

                  <p className="text-sm font-semibold text-amber-900">
                    Important Medical Disclaimer
                  </p>

                  <p className="mt-2 text-xs leading-relaxed text-amber-800">
                    {summary.disclaimer}
                  </p>

                  <p className="mt-2 text-xs leading-relaxed text-amber-800">

                    Always compare AI-generated findings
                    against the original report.

                  </p>

                </div>

              </div>

            </div>

          )}

        </div>

        )}

        {/* Footer */}

        {activeTab === "summary" && !loading && !loadFailed && (

          <div className="border-t border-slate-200 bg-white p-5">

            <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-4">

              <label className="flex cursor-pointer items-start gap-3">

                <input
                  type="checkbox"
                  checked={confirmed}
                  disabled={generating}
                  onChange={(event) =>
                    setConfirmed(event.target.checked)
                  }
                  className="mt-1 h-4 w-4 accent-purple-600"
                />

                <span className="text-xs leading-relaxed text-slate-600">

                  I confirm that this is a fictional test
                  report containing no real patient data.

                  I understand that extracted report text and
document images may be sent to Google Gemini
for analysis.

                </span>

              </label>

            </div>

            <div className="flex flex-wrap justify-end gap-3">

              <button
                type="button"
                onClick={onClose}
                disabled={generating}
                className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              >
                Close
              </button>

              <button
                type="button"
                disabled={!confirmed || generating}
                onClick={() =>
                  void handleGenerate(Boolean(summary))
                }
                className="flex items-center gap-2 rounded-xl bg-purple-600 px-5 py-3 text-sm font-semibold text-white hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50"
              >

                {generating ? (

                  <RefreshCw
                    size={18}
                    className="animate-spin"
                  />

                ) : (

                  <Sparkles size={18} />

                )}

                {generating
                  ? "Analysing..."
                  : summary
                    ? "Regenerate Summary"
                    : "Generate AI Summary"}

              </button>

            </div>

          </div>

        )}

      </div>

    </div>

  );

}

export default AIReportSummary;
