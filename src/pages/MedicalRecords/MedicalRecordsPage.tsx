
import { useCallback, useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";

import {
  ArrowLeft,
  Download,
  Eye,
  FileText,
  Search,
  Upload,
  Trash2,
  RefreshCw,
  AlertCircle,
  CheckCircle,
  X,
  Sparkles,
} from "lucide-react";

import { useNavigate } from "react-router-dom";

import {
  getMedicalRecords,
  uploadMedicalRecord,
  viewMedicalRecord,
  downloadMedicalRecord,
  deleteMedicalRecord,
} from "../../services/medicalRecordsService";

import { ApiError } from "../../services/api";
import { logout } from "../../services/authService";
import type { MedicalRecord } from "../../types/medicalRecords";
import AIReportSummary from "../../components/medical/AIReportSummary";


function MedicalRecordsPage() {
  const navigate = useNavigate();

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [records, setRecords] = useState<MedicalRecord[]>([]);
  const [selectedAIRecord, setSelectedAIRecord] =
  useState<MedicalRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadType, setUploadType] = useState("Blood Test");
  const [uploadDate, setUploadDate] = useState("");

  const [uploading, setUploading] = useState(false);

  const [busyRecordId, setBusyRecordId] =
    useState<number | null>(null);

  const [preview, setPreview] = useState<{
    url: string;
    title: string;
    type: string;
  } | null>(null);


  // Handle API errors
  const handleError = useCallback((err: unknown) => {
    if (err instanceof ApiError && err.status === 401) {
      logout();
      navigate("/login", { replace: true });
      return;
    }

    setError(
      err instanceof Error
        ? err.message
        : "Something went wrong. Please try again."
    );
  }, [navigate]);

const handleAIUnauthorized = useCallback(() => {
  logout();
  navigate("/login", { replace: true });
}, [navigate]);

  // Fetch medical records
  const fetchRecords = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await getMedicalRecords();
      setRecords(data);

    } catch (err) {
      handleError(err);

    } finally {
      setLoading(false);
    }
  }, [handleError]);


  useEffect(() => {
    void fetchRecords();
  }, [fetchRecords]);


  // Release preview URL when closed or replaced
  useEffect(() => {
    const url = preview?.url;

    return () => {
      if (url) {
        URL.revokeObjectURL(url);
      }
    };
  }, [preview]);


  // Select document
  const handleFileUpload = (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    setError("");
    setSuccess("");

    const file = event.target.files?.[0];

    setSelectedFile(null);

    if (!file) return;

    const allowedTypes = [
      "application/pdf",
      "image/jpeg",
      "image/png",
    ];

    if (!allowedTypes.includes(file.type)) {
      setError("Please select a PDF, JPG or PNG file.");
      event.target.value = "";
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError("File size must not exceed 10 MB.");
      event.target.value = "";
      return;
    }

    if (file.size === 0) {
      setError("The selected file is empty.");
      event.target.value = "";
      return;
    }

    setSelectedFile(file);

    if (!uploadTitle.trim()) {
      setUploadTitle(
        file.name.replace(/\.[^/.]+$/, "")
      );
    }
  };


  // Remove selected document
  const removeSelectedFile = () => {
    setSelectedFile(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };


  // Reset form
  const resetForm = () => {
    removeSelectedFile();
    setUploadTitle("");
    setUploadType("Blood Test");
    setUploadDate("");
  };


  // Save or upload medical record

const saveRecord = async () => {
  setError("");
  setSuccess("");

  if (!uploadTitle.trim()) {
    setError("Please enter a record title.");
    return;
  }

  if (!uploadDate) {
    setError("Please select a record date.");
    return;
  }

  if (!selectedFile) {
    setError("Please attach a medical document.");
    return;
  }

  setUploading(true);

  try {
    await uploadMedicalRecord({
      title: uploadTitle.trim(),
      record_type: uploadType,
      record_date: uploadDate,
      file: selectedFile,
    });

    setSuccess("Medical document uploaded successfully!");

    resetForm();

    await fetchRecords();

  } catch (err) {
    handleError(err);

  } finally {
    setUploading(false);
  }
};



  // View protected document
  const viewRecord = async (record: MedicalRecord) => {
    if (!record.file_name) return;

    setError("");
    setSuccess("");
    setBusyRecordId(record.id);

    try {
      const blob = await viewMedicalRecord(record.id);

      const allowedTypes = [
        "application/pdf",
        "image/jpeg",
        "image/png",
      ];

      if (!allowedTypes.includes(blob.type)) {
        throw new Error(
          "This file cannot be previewed. Try downloading it instead."
        );
      }

      const url = URL.createObjectURL(blob);

      setPreview({
        url,
        title: record.title,
        type: blob.type,
      });

    } catch (err) {
      handleError(err);

    } finally {
      setBusyRecordId(null);
    }
  };


  // Download protected document
  const downloadRecord = async (record: MedicalRecord) => {
    if (!record.file_name) return;

    setError("");
    setSuccess("");
    setBusyRecordId(record.id);

    try {
      const blob = await downloadMedicalRecord(record.id);

      const url = URL.createObjectURL(blob);

      const extension =
        record.file_name.split(".").pop() || "pdf";

      const safeTitle = record.title.replace(
        /[<>:"/\\|?*\u0000-\u001F]/g,
        "_"
      );

      const link = document.createElement("a");

      link.href = url;
      link.download = `${safeTitle}.${extension}`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 1000);

      setSuccess("Document download started.");

    } catch (err) {
      handleError(err);

    } finally {
      setBusyRecordId(null);
    }
  };


  // Delete medical record
  const deleteRecord = async (record: MedicalRecord) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${record.title}"?\n\n` +
      "This will also delete its saved AI summary, if one exists. " +
      "This action cannot be undone."
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");
    setBusyRecordId(record.id);

    try {
      await deleteMedicalRecord(record.id);

      setRecords((previousRecords) =>
        previousRecords.filter(
          (item) => item.id !== record.id
        )
      );

      setSuccess("Medical record deleted successfully!");

    } catch (err) {
      handleError(err);

    } finally {
      setBusyRecordId(null);
    }
  };


  // Search medical records
  const filteredRecords = records.filter((record) => {
    const search = searchTerm.trim().toLowerCase();

    return (
      record.title.toLowerCase().includes(search) ||
      record.record_type.toLowerCase().includes(search) ||
      (record.record_date || "").includes(search)
    );
  });


  const summaryCards = [
    {
      label: "Total Records",
      value: records.length,
      icon: FileText,
      color: "bg-blue-50 text-blue-600",
    },
    {
      label: "Blood Tests",
      value: records.filter(
        (record) =>
          record.record_type.toLowerCase() === "blood test"
      ).length,
      icon: FileText,
      color: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Attached Documents",
      value: records.filter(
        (record) => Boolean(record.file_name)
      ).length,
      icon: Upload,
      color: "bg-purple-50 text-purple-600",
    },
  ];


  return (
    <div className="min-h-screen bg-slate-50">

      {/* Header */}
      <header className="border-b border-slate-200 bg-white">

        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">

          <div className="flex items-center gap-4">

            <button
              type="button"
              onClick={() => navigate("/dashboard")}
              aria-label="Back to dashboard"
              className="rounded-xl p-2 text-slate-600 transition hover:bg-slate-100"
            >
              <ArrowLeft size={20} />
            </button>

            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                Medical Records
              </h1>

              <p className="text-sm text-slate-500">
                Manage and access your medical documents
              </p>
            </div>

          </div>

          <button
            type="button"
            onClick={() => void fetchRecords()}
            disabled={loading || uploading || busyRecordId !== null}
            aria-label="Refresh medical records"
            className="rounded-xl border border-slate-200 p-3 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              size={18}
              className={loading ? "animate-spin" : ""}
            />
          </button>

        </div>

      </header>


      <main className="mx-auto max-w-7xl px-6 py-8">

        {/* Error message */}
        {error && (
          <div
            role="alert"
            className="mb-6 flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700"
          >
            <AlertCircle size={20} className="shrink-0" />

            <p className="flex-1 text-sm">{error}</p>

            <button
              onClick={() => setError("")}
              aria-label="Dismiss error"
            >
              <X size={18} />
            </button>
          </div>
        )}


        {/* Success message */}
        {success && (
          <div
            role="status"
            className="mb-6 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-700"
          >
            <CheckCircle size={20} className="shrink-0" />

            <p className="flex-1 text-sm">{success}</p>

            <button
              onClick={() => setSuccess("")}
              aria-label="Dismiss message"
            >
              <X size={18} />
            </button>
          </div>
        )}


        {/* Search */}
        <div className="relative w-full md:max-w-md">

          <Search
            size={19}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
          />

          <input
            type="text"
            aria-label="Search medical records"
            placeholder="Search medical records..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-11 pr-4 outline-none transition focus:border-blue-500"
          />

        </div>


        {/* Summary cards */}
        <div className="mt-8 grid gap-5 sm:grid-cols-3">

          {summaryCards.map((card) => {
            const Icon = card.icon;

            return (
              <div
                key={card.label}
                className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100"
              >

                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-xl ${card.color}`}
                >
                  <Icon size={22} />
                </div>

                <p className="mt-4 text-sm text-slate-500">
                  {card.label}
                </p>

                <p className="mt-1 text-3xl font-bold text-slate-900">
                  {loading ? "—" : card.value}
                </p>

              </div>
            );
          })}

        </div>


        {/* Medical Records List */}
        <div className="mt-8 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-100">

          <div className="border-b border-slate-100 px-6 py-5">

            <h2 className="font-semibold text-slate-900">
              Your Medical Records
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              View and manage your personal medical documents.
            </p>

          </div>


          {loading ? (

            <div className="px-6 py-12 text-center text-slate-500">

              <RefreshCw
                size={28}
                className="mx-auto mb-3 animate-spin text-blue-600"
              />

              Loading medical records...

            </div>

          ) : filteredRecords.length === 0 ? (

            <div className="px-6 py-12 text-center">

              <FileText
                size={40}
                className="mx-auto text-slate-300"
              />

              <p className="mt-4 font-medium text-slate-700">
                {searchTerm
                  ? "No matching medical records"
                  : "No medical records found"}
              </p>

              <p className="mt-1 text-sm text-slate-500">
                {searchTerm
                  ? "Try searching for a different title or type."
                  : "Add your first medical record to get started."}
              </p>

            </div>

          ) : (

            <div className="divide-y divide-slate-100">

              {filteredRecords.map((record) => (

                <div
                  key={record.id}
                  className="flex flex-col gap-4 px-6 py-5 transition hover:bg-slate-50 md:flex-row md:items-center md:justify-between"
                >

                  <div className="flex min-w-0 items-center gap-4">

                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                      <FileText size={22} />
                    </div>

                    <div className="min-w-0">

                      <h3 className="font-medium text-slate-900">
                        {record.title}
                      </h3>

                      <p className="mt-1 text-sm text-slate-500">
                        {record.record_type} ·{" "}
                        {record.record_date || "No date"}
                      </p>

                      <p className="mt-1 text-xs text-slate-400">
                        {record.file_name
                          ? "Document attached"
                          : "No document attached"}
                      </p>

                    </div>

                  </div>


                  {/* Record actions */}
                  <div className="flex flex-wrap items-center gap-3">

                    <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-600">
                      {record.status}
                    </span>


                    {/* AI Report Analysis */}

                    {record.file_name &&/\.(pdf|jpg|jpeg|png)$/i.test(record.file_name) && (

                      <button
                        type="button"
                        title="AI Report Analysis"
                        aria-label={`Analyse ${record.title} with AI`}
                        onClick={() => setSelectedAIRecord(record)}
                        disabled={
                          busyRecordId !== null || uploading
                        }
                        className="flex items-center gap-2 rounded-lg bg-purple-50 px-3 py-2 text-sm font-medium text-purple-600 transition hover:bg-purple-100 disabled:opacity-40"
                      >

                        <Sparkles size={17} />

                        AI Summary

                      </button>

                    )}


                    {/* View */}
                    <button
                      type="button"
                      title="View record"
                      aria-label={`View ${record.title}`}
                      onClick={() => void viewRecord(record)}
                      disabled={
                        !record.file_name ||
                        busyRecordId !== null
                      }
                      className="rounded-lg p-2 text-slate-500 transition hover:bg-blue-50 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Eye size={19} />
                    </button>


                    {/* Download */}
                    <button
                      type="button"
                      title="Download record"
                      aria-label={`Download ${record.title}`}
                      onClick={() => void downloadRecord(record)}
                      disabled={
                        !record.file_name ||
                        busyRecordId !== null
                      }
                      className="rounded-lg p-2 text-slate-500 transition hover:bg-blue-50 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Download size={19} />
                    </button>


                    {/* Delete */}
                    <button
                      type="button"
                      title="Delete record"
                      aria-label={`Delete ${record.title}`}
                      onClick={() => void deleteRecord(record)}
                      disabled={
                        busyRecordId !== null || uploading
                      }
                      className="rounded-lg p-2 text-slate-500 transition hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Trash2 size={19} />
                    </button>

                    {busyRecordId === record.id && (
                      <RefreshCw
                        size={16}
                        className="animate-spin text-blue-600"
                      />
                    )}

                  </div>

                </div>

              ))}

            </div>

          )}

        </div>


        {/* Upload / Create Form */}
        <div className="mt-8 rounded-2xl bg-white p-8 shadow-sm ring-1 ring-slate-100">

          <div className="flex items-center gap-3">

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Upload size={22} />
            </div>

            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Upload a Medical Record
              </h2>

              <p className="text-sm text-slate-500">
                Upload your medical reports, prescriptions and health documents.
              </p>
            </div>

          </div>


          <div className="mt-6 grid gap-5 md:grid-cols-2">

            {/* Title */}
            <div>

              <label
                htmlFor="recordTitle"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Record Title
              </label>

              <input
                id="recordTitle"
                type="text"
                placeholder="e.g. Complete Blood Count"
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                disabled={uploading}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
              />

            </div>


            {/* Record Type */}
            <div>

              <label
                htmlFor="recordType"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Record Type
              </label>

              <select
                id="recordType"
                value={uploadType}
                onChange={(e) => setUploadType(e.target.value)}
                disabled={uploading}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-blue-500"
              >
                <option>Blood Test</option>
                <option>Lab Report</option>
                <option>Consultation</option>
                <option>Imaging</option>
                <option>Prescription</option>
                <option>Other</option>
              </select>

            </div>


            {/* Date */}
            <div>

              <label
                htmlFor="recordDate"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Record Date
              </label>

              <input
                id="recordDate"
                type="date"
                value={uploadDate}
                onChange={(e) => setUploadDate(e.target.value)}
                disabled={uploading}
                className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
              />

            </div>


            {/* Document */}
            <div>

              <label
                htmlFor="medicalFile"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Medical Document <span className="text-red-500">*</span>
              </label>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-dashed border-slate-300 px-4 py-3 transition hover:border-blue-400 hover:bg-blue-50">

                <span className="truncate text-sm text-slate-600">
                  {selectedFile
                    ? selectedFile.name
                    : "Choose a PDF, JPG or PNG"}
                </span>

                <span className="ml-4 shrink-0 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-600">
                  Browse
                </span>

                <input
                  ref={fileInputRef}
                  id="medicalFile"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  className="sr-only"
                  disabled={uploading}
                  onChange={handleFileUpload}
                />

              </label>

              {selectedFile && (

                <div className="mt-2 flex items-center justify-between">

                  <p className="text-xs text-slate-500">
                    {(selectedFile.size / 1024).toFixed(1)} KB
                  </p>

                  <button
                    type="button"
                    disabled={uploading}
                    onClick={removeSelectedFile}
                    className="text-xs font-medium text-red-600"
                  >
                    Remove file
                  </button>

                </div>

              )}

            </div>

          </div>


          {/* Save Button */}

{/* Upload Button */}
<div className="mt-6 flex justify-end">

  <button
    type="button"
    onClick={() => void saveRecord()}
    disabled={
      uploading ||
      loading ||
      busyRecordId !== null ||
      !uploadTitle.trim() ||
      !uploadDate ||
      !selectedFile
    }
    className="flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
  >
    {uploading ? (
      <RefreshCw size={18} className="animate-spin" />
    ) : (
      <Upload size={18} />
    )}

    {uploading ? "Uploading..." : "Upload Record"}

  </button>

</div>


          <p className="mt-3 text-right text-xs text-slate-400">
            PDF, JPG, PNG — Maximum 10 MB
          </p>

        </div>

      </main>

{/* AI Report Summary Modal */}

{selectedAIRecord && (

  <AIReportSummary
    key={selectedAIRecord.id}
    recordId={selectedAIRecord.id}
    recordTitle={selectedAIRecord.title}
    onClose={() => setSelectedAIRecord(null)}
    onUnauthorized={handleAIUnauthorized}
    onSummarySaved={() => {
      setSuccess("AI report summary saved successfully!");
    }}
  />

)}

      {/* Document Preview */}
      {preview && (

        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">

          <div
            role="dialog"
            aria-modal="true"
            aria-label="Medical document preview"
            className="flex h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >

            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">

              <div className="min-w-0">

                <h2 className="truncate text-lg font-semibold text-slate-900">
                  {preview.title}
                </h2>

                <p className="text-sm text-slate-500">
                  Medical Document Preview
                </p>

              </div>

              <button
                type="button"
                onClick={() => setPreview(null)}
                aria-label="Close preview"
                className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={24} />
              </button>

            </div>


            <div className="min-h-0 flex-1 overflow-auto bg-slate-100">

              {preview.type === "application/pdf" ? (

                <iframe
                  src={preview.url}
                  title={preview.title}
                  className="h-full w-full border-0"
                />

              ) : (

                <div className="flex min-h-full items-center justify-center p-6">

                  <img
                    src={preview.url}
                    alt={preview.title}
                    className="max-h-[75vh] max-w-full rounded-xl object-contain"
                  />

                </div>

              )}

            </div>

          </div>

        </div>

      )}

    </div>
  );
}

export default MedicalRecordsPage;
