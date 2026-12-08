import {
  useCallback,
  useEffect,
  useState,
  useRef,
} from "react";

import type { FormEvent } from "react";

import {
  ArrowLeft,
  Bell,
  Clock,
  Plus,
  Trash2,
  Pencil,
  Pill,
  CheckCircle,
  RefreshCw,
  AlertCircle,
  CalendarDays,
  History,
  X,
  Check,
} from "lucide-react";

import { useNavigate } from "react-router-dom";

import {
  getMedicines,
  addMedicine,
  updateMedicine,
  deleteMedicine,
  getMedicineDoses,
  getTodayReminders,
  getTodayProgress,
  updateDoseStatus,
} from "../../services/medicineService";

import { ApiError } from "../../services/api";
import { logout } from "../../services/authService";

import type {
  Medicine,
  MedicineRequest,
  MedicineDose,
  MedicineReminder,
  MedicineProgress,
  DoseStatus,
} from "../../types/medicines";


// ------------------------------------
// Helper functions
// ------------------------------------

type Tab = "today" | "medicines" | "history";

function getLocalDate() {
  const date = new Date();

  const year = date.getFullYear();

  const month = String(
    date.getMonth() + 1
  ).padStart(2, "0");

  const day = String(
    date.getDate()
  ).padStart(2, "0");

  return `${year}-${month}-${day}`;
}


function formatTime(value: string) {
  const [hours, minutes] = value.split(":");

  const hour = Number(hours);

  const period = hour >= 12 ? "PM" : "AM";

  return `${hour % 12 || 12}:${minutes} ${period}`;
}


function formatDate(value: string | null) {
  if (!value) return "Not set";

  return new Date(
    `${value}T00:00:00`
  ).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}


function getStatusClass(status: string) {
  switch (status) {
    case "Taken":
    case "Active":
      return "bg-emerald-50 text-emerald-700";

    case "Missed":
    case "Overdue":
      return "bg-red-50 text-red-700";

    case "Due":
    case "Pending":
      return "bg-amber-50 text-amber-700";

    case "Upcoming":
      return "bg-blue-50 text-blue-700";

    default:
      return "bg-slate-100 text-slate-600";
  }
}


function getMedicineStatus(
  medicine: Medicine,
  today: string
) {
  if (medicine.status !== "Active") {
    return medicine.status;
  }

  if (!medicine.start_date || !medicine.end_date) {
    return "Incomplete schedule";
  }

  if (medicine.start_date > today) {
    return "Upcoming";
  }

  if (medicine.end_date < today) {
    return "Completed";
  }

  return "Active";
}


const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100";


// ------------------------------------
// Main component
// ------------------------------------

function MedicinesPage() {
  const navigate = useNavigate();

  const medicineFormRef =
    useRef<HTMLFormElement>(null);

  const [activeTab, setActiveTab] =
    useState<Tab>("today");

  const [medicines, setMedicines] =
    useState<Medicine[]>([]);

  const [reminders, setReminders] =
    useState<MedicineReminder[]>([]);

  const [progress, setProgress] =
    useState<MedicineProgress | null>(null);

  const [serverDate, setServerDate] =
    useState(getLocalDate);

  const [history, setHistory] =
    useState<MedicineDose[]>([]);

  const [historyDate, setHistoryDate] =
    useState(getLocalDate);

  const [loading, setLoading] =
    useState(true);

  const [historyLoading, setHistoryLoading] =
    useState(false);

  const [historyError, setHistoryError] =
    useState("");

  const [loadFailed, setLoadFailed] =
    useState(false);

  const [saving, setSaving] =
    useState(false);

  const [busyDose, setBusyDose] =
    useState<string | null>(null);

  const [deletingId, setDeletingId] =
    useState<number | null>(null);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const [showForm, setShowForm] =
    useState(false);

  const [editingId, setEditingId] =
    useState<number | null>(null);

  const [scrollRequest, setScrollRequest] =
    useState(0);


  // Form states

  const [name, setName] =
    useState("");

  const [dosage, setDosage] =
    useState("");

  const [times, setTimes] =
    useState<string[]>([""]);

  const [startDate, setStartDate] =
    useState(getLocalDate);

  const [endDate, setEndDate] =
    useState(getLocalDate);


  const mutationBusy =
    saving ||
    busyDose !== null ||
    deletingId !== null;


  // ------------------------------------
  // Automatically scroll to medicine form
  // ------------------------------------

  useEffect(() => {
    if (showForm && activeTab === "medicines") {
      const frame = window.requestAnimationFrame(() => {
        medicineFormRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      });

      return () => {
        window.cancelAnimationFrame(frame);
      };
    }
  }, [
    showForm,
    activeTab,
    editingId,
    scrollRequest,
  ]);


  // ------------------------------------
  // Error handling
  // ------------------------------------

  const handleError = useCallback(
    (err: unknown) => {
      if (
        err instanceof ApiError &&
        err.status === 401
      ) {
        logout();

        navigate("/login", {
          replace: true,
        });

        return;
      }

      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    },
    [navigate]
  );


  // ------------------------------------
  // Fetch main data
  // ------------------------------------

  const fetchData = useCallback(async () => {
    setLoading(true);
    setLoadFailed(false);

    try {
      const [
        medicineData,
        reminderData,
        progressData,
      ] = await Promise.all([
        getMedicines(),
        getTodayReminders(),
        getTodayProgress(),
      ]);

      setMedicines(medicineData);

      setReminders(reminderData.reminders);

      setProgress(progressData);

      setServerDate(reminderData.date);

    } catch (err) {
      setLoadFailed(true);
      handleError(err);

    } finally {
      setLoading(false);
    }
  }, [handleError]);


  useEffect(() => {
    void fetchData();
  }, [fetchData]);


  // ------------------------------------
  // Refresh reminders every minute
  // ------------------------------------

  useEffect(() => {
    if (mutationBusy || loading) return;

    let cancelled = false;

    const timer = window.setInterval(async () => {
      try {
        const [
          reminderData,
          progressData,
        ] = await Promise.all([
          getTodayReminders(),
          getTodayProgress(),
        ]);

        if (cancelled) return;

        setReminders(reminderData.reminders);

        setProgress(progressData);

        setServerDate(reminderData.date);

      } catch (err) {
        if (!cancelled) {
          handleError(err);
        }
      }
    }, 60000);

    return () => {
      cancelled = true;

      window.clearInterval(timer);
    };
  }, [
    handleError,
    mutationBusy,
    loading,
  ]);


  // ------------------------------------
  // Fetch selected date history
  // ------------------------------------

  const fetchHistory = useCallback(async () => {
    setHistoryLoading(true);
    setHistoryError("");

    try {
      const data = await getMedicineDoses(
        historyDate
      );

      setHistory(data);

    } catch (err) {
      setHistory([]);

      setHistoryError(
        "Unable to load dose history."
      );

      handleError(err);

    } finally {
      setHistoryLoading(false);
    }
  }, [historyDate, handleError]);


  useEffect(() => {
    if (activeTab !== "history") return;

    let cancelled = false;

    setHistoryLoading(true);
    setHistoryError("");
    setHistory([]);

    getMedicineDoses(historyDate)
      .then((data) => {
        if (!cancelled) {
          setHistory(data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setHistoryError(
            "Unable to load dose history."
          );

          handleError(err);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setHistoryLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    activeTab,
    historyDate,
    handleError,
  ]);


  // ------------------------------------
  // Medicine form functions
  // ------------------------------------

  const resetForm = () => {
    setName("");
    setDosage("");
    setTimes([""]);
    setStartDate(serverDate);
    setEndDate(serverDate);
    setEditingId(null);
  };


  const openAddForm = () => {
    resetForm();

    setError("");
    setSuccess("");

    setActiveTab("medicines");

    setShowForm(true);

    setScrollRequest(
      (current) => current + 1
    );
  };


  const closeForm = () => {
    setShowForm(false);

    resetForm();
  };


  const openEditForm = (medicine: Medicine) => {
    setEditingId(medicine.id);

    setName(medicine.name);

    setDosage(medicine.dosage);

    const savedTimes = medicine.times.length
      ? medicine.times
      : medicine.time
        ? [medicine.time]
        : [""];

    setTimes(savedTimes);

    setStartDate(
      medicine.start_date || serverDate
    );

    setEndDate(
      medicine.end_date || serverDate
    );

    setError("");
    setSuccess("");

    setShowForm(true);

    setActiveTab("medicines");

    setScrollRequest(
      (current) => current + 1
    );
  };


  const changeTime = (
    index: number,
    value: string
  ) => {
    setTimes((current) =>
      current.map((time, i) =>
        i === index ? value : time
      )
    );
  };


  const addTime = () => {
    setTimes((current) => [
      ...current,
      "",
    ]);
  };


  const removeTime = (index: number) => {
    setTimes((current) =>
      current.filter((_, i) => i !== index)
    );
  };


  // ------------------------------------
  // Save medicine
  // ------------------------------------

  const handleSaveMedicine = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (mutationBusy) return;

    setError("");
    setSuccess("");

    if (!name.trim() || !dosage.trim()) {
      setError(
        "Medicine name and dosage are required."
      );

      return;
    }

    if (!startDate || !endDate) {
      setError(
        "Please select start and end dates."
      );

      return;
    }

    if (endDate < startDate) {
      setError(
        "End date cannot be before start date."
      );

      return;
    }

    if (
      times.length === 0 ||
      times.some((time) => !time)
    ) {
      setError(
        "Please enter all scheduled timings."
      );

      return;
    }

    const normalizedTimes = times.map((time) =>
      time.length === 5
        ? `${time}:00`
        : time
    );

    if (
      new Set(normalizedTimes).size !==
      normalizedTimes.length
    ) {
      setError(
        "Duplicate timings are not allowed."
      );

      return;
    }

    const frequency =
      normalizedTimes.length === 1
        ? "Once daily"
        : normalizedTimes.length === 2
          ? "Twice daily"
          : normalizedTimes.length === 3
            ? "Three times daily"
            : `${normalizedTimes.length} times daily`;

    const payload: MedicineRequest = {
      name: name.trim(),
      dosage: dosage.trim(),
      frequency,
      times: normalizedTimes.sort(),
      start_date: startDate,
      end_date: endDate,
    };

    setSaving(true);

    try {
      if (editingId !== null) {
        await updateMedicine(
          editingId,
          payload
        );

        setSuccess(
          "Medicine updated successfully."
        );

      } else {
        await addMedicine(payload);

        setSuccess(
          "Medicine added successfully."
        );
      }

      closeForm();

      await fetchData();

    } catch (err) {
      handleError(err);

    } finally {
      setSaving(false);
    }
  };


  // ------------------------------------
  // Delete medicine
  // ------------------------------------

  const handleDeleteMedicine = async (
    medicine: Medicine
  ) => {
    if (mutationBusy) return;

    const confirmed = window.confirm(
      `Delete ${medicine.name}? This will permanently remove the medicine, its scheduled timings and all associated dose history.`
    );

    if (!confirmed) return;

    setDeletingId(medicine.id);
    setError("");
    setSuccess("");

    try {
      await deleteMedicine(medicine.id);

      setSuccess(
        "Medicine deleted successfully."
      );

      if (editingId === medicine.id) {
        closeForm();
      }

      await fetchData();

    } catch (err) {
      handleError(err);

    } finally {
      setDeletingId(null);
    }
  };


  // ------------------------------------
  // Update dose status
  // ------------------------------------

  const handleDoseStatus = async (
    dose: MedicineDose,
    status: DoseStatus
  ) => {
    if (mutationBusy) return;

    if (dose.dose_date > serverDate) {
      setError(
        "Future doses cannot be recorded yet."
      );

      return;
    }

    if (dose.status === status) return;

    const key =
      `${dose.medicine_id}-${dose.dose_date}-${dose.dose_time}`;

    setBusyDose(key);
    setError("");
    setSuccess("");

    try {
      await updateDoseStatus(
        dose.medicine_id,
        dose.dose_date,
        dose.dose_time,
        status
      );

      setSuccess(
        `Dose status updated to ${status}.`
      );

      await fetchData();

      if (activeTab === "history") {
        await fetchHistory();
      }

    } catch (err) {
      handleError(err);

    } finally {
      setBusyDose(null);
    }
  };


  // ------------------------------------
  // Derived data
  // ------------------------------------

  const activeMedicines = medicines.filter(
    (medicine) =>
      getMedicineStatus(
        medicine,
        serverDate
      ) === "Active"
  ).length;

  const completion =
    progress?.completion_percentage ?? 0;

  const historyTaken = history.filter(
    (dose) => dose.status === "Taken"
  ).length;

  const historyMissed = history.filter(
    (dose) => dose.status === "Missed"
  ).length;

  const historyPending = history.filter(
    (dose) => dose.status === "Pending"
  ).length;


  // ------------------------------------
  // Render individual dose
  // ------------------------------------

  const renderDose = (
    dose: MedicineDose | MedicineReminder
  ) => {
    const key =
      `${dose.medicine_id}-${dose.dose_date}-${dose.dose_time}`;

    const displayStatus =
      "reminder_status" in dose
        ? dose.reminder_status
        : dose.status;

    const disabled =
      mutationBusy ||
      loading ||
      loadFailed ||
      historyLoading ||
      dose.dose_date > serverDate;

    return (
      <div
        key={key}
        className="flex flex-col gap-4 px-5 py-5 transition hover:bg-slate-50 lg:flex-row lg:items-center lg:justify-between"
      >
        <div className="flex items-center gap-4">

          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Pill size={23} />
          </div>

          <div>
            <h3 className="font-semibold text-slate-900">
              {dose.medicine_name}
            </h3>

            <p className="mt-1 text-sm text-slate-500">
              {dose.dosage}
            </p>

            <p className="mt-1 flex items-center gap-1 text-sm text-slate-500">
              <Clock size={14} />

              {formatTime(dose.dose_time)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">

          <span
            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${getStatusClass(displayStatus)}`}
          >
            {displayStatus}
          </span>

          {busyDose === key ? (
            <RefreshCw
              size={18}
              className="animate-spin text-blue-600"
            />
          ) : (
            <>
              {dose.status !== "Taken" && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    handleDoseStatus(dose, "Taken")
                  }
                  className="flex items-center gap-1 rounded-lg border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-40"
                >
                  <Check size={15} />

                  Mark taken
                </button>
              )}

              {dose.status !== "Missed" && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    handleDoseStatus(dose, "Missed")
                  }
                  className="flex items-center gap-1 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-40"
                >
                  <X size={15} />

                  Mark missed
                </button>
              )}

              {dose.status !== "Pending" && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() =>
                    handleDoseStatus(dose, "Pending")
                  }
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                >
                  Reset
                </button>
              )}
            </>
          )}
        </div>
      </div>
    );
  };


  // ------------------------------------
  // Page UI
  // ------------------------------------

  return (
    <div className="min-h-screen bg-slate-50">

      {/* Header */}

      <header className="border-b border-slate-200 bg-white">

        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6">

          <div className="flex items-center gap-4">

            <button
              type="button"
              onClick={() => navigate("/dashboard")}
              aria-label="Back to dashboard"
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100"
            >
              <ArrowLeft size={20} />
            </button>

            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                Medicines
              </h1>

              <p className="text-sm text-slate-500">
                Manage your medicines and reminders
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">

            <button
              type="button"
              disabled={loading || mutationBusy}
              onClick={() => {
                setError("");

                void fetchData();

                if (activeTab === "history") {
                  void fetchHistory();
                }
              }}
              aria-label="Refresh medicines"
              title="Refresh"
              className="rounded-xl border border-slate-200 p-3 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                size={18}
                className={
                  loading ? "animate-spin" : ""
                }
              />
            </button>

            <button
              type="button"
              disabled={mutationBusy}
              onClick={openAddForm}
              className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Plus size={18} />

              Add Medicine
            </button>
          </div>
        </div>
      </header>


      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">

        {/* Error message */}

        {error && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            <AlertCircle
              size={20}
              className="shrink-0"
            />

            <p className="flex-1">
              {error}
            </p>

            <button
              type="button"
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
            className="mb-5 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700"
          >
            <CheckCircle size={20} />

            <p className="flex-1">
              {success}
            </p>

            <button
              type="button"
              onClick={() => setSuccess("")}
              aria-label="Dismiss message"
            >
              <X size={18} />
            </button>
          </div>
        )}


        {/* Loading and failed states */}

        {loading && (
          <div className="mb-5 flex items-center gap-2 text-sm text-slate-500">
            <RefreshCw
              size={16}
              className="animate-spin"
            />

            Loading medication data...
          </div>
        )}

        {loadFailed && (
          <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            Medication data could not be refreshed.
            Displayed values may be outdated.

            <button
              type="button"
              disabled={loading || mutationBusy}
              onClick={() => void fetchData()}
              className="ml-3 font-semibold underline"
            >
              Retry
            </button>
          </div>
        )}


        {/* Summary cards */}

        <div className="grid gap-5 sm:grid-cols-3">

          <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Pill size={22} />
            </div>

            <p className="mt-4 text-sm text-slate-500">
              Active Medicines
            </p>

            <p className="mt-1 text-3xl font-bold text-slate-900">
              {loading || loadFailed
                ? "—"
                : activeMedicines}
            </p>
          </div>


          <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
              <Clock size={22} />
            </div>

            <p className="mt-4 text-sm text-slate-500">
              Today's Doses
            </p>

            <p className="mt-1 text-3xl font-bold text-slate-900">
              {loading || loadFailed
                ? "—"
                : progress?.total_doses ?? 0}
            </p>
          </div>


          <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">

            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle size={22} />
            </div>

            <p className="mt-4 text-sm text-slate-500">
              Taken Today
            </p>

            <p className="mt-1 text-3xl font-bold text-slate-900">
              {loading || loadFailed
                ? "—"
                : progress?.taken ?? 0}
            </p>
          </div>
        </div>


        {/* Daily progress */}

        <section className="mt-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">

          <div className="flex flex-wrap items-center justify-between gap-3">

            <div>
              <h2 className="font-semibold text-slate-900">
                Today's Medication Progress
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                {formatDate(serverDate)}
              </p>
            </div>

            <span className="text-2xl font-bold text-blue-600">
              {loading || loadFailed
                ? "—"
                : `${completion}%`}
            </span>
          </div>

          <div
            role="progressbar"
            aria-label="Daily medication completion"
            aria-valuenow={
              loading || loadFailed
                ? undefined
                : completion
            }
            aria-valuemin={0}
            aria-valuemax={100}
            className="mt-5 h-3 overflow-hidden rounded-full bg-slate-100"
          >
            <div
              className="h-full rounded-full bg-blue-600 transition-all duration-500"
              style={{
                width: `${
                  loading || loadFailed
                    ? 0
                    : Math.min(
                        100,
                        Math.max(0, completion)
                      )
                }%`,
              }}
            />
          </div>

          <p className="mt-3 text-sm text-slate-500">
            {loading || loadFailed
              ? "Progress unavailable"
              : `${progress?.taken ?? 0} of ${progress?.total_doses ?? 0} doses recorded as taken`}
          </p>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">

            {[
              {
                label: "Taken",
                value: progress?.taken,
                style: "bg-emerald-50 text-emerald-700",
              },
              {
                label: "Missed",
                value: progress?.missed,
                style: "bg-red-50 text-red-700",
              },
              {
                label: "Upcoming",
                value: progress?.upcoming,
                style: "bg-blue-50 text-blue-700",
              },
              {
                label: "Due",
                value: progress?.due,
                style: "bg-amber-50 text-amber-700",
              },
              {
                label: "Overdue",
                value: progress?.overdue,
                style: "bg-orange-50 text-orange-700",
              },
            ].map((item) => (
              <div
                key={item.label}
                className={`rounded-xl p-3 ${item.style}`}
              >
                <p className="text-xs font-medium">
                  {item.label}
                </p>

                <p className="mt-1 text-xl font-bold">
                  {loading || loadFailed
                    ? "—"
                    : item.value ?? 0}
                </p>
              </div>
            ))}
          </div>
        </section>


        {/* Navigation tabs */}

        <div className="mt-8 flex gap-2 overflow-x-auto rounded-xl border border-slate-200 bg-white p-2">

          {[
            {
              id: "today" as const,
              label: "Today's Doses",
              icon: Bell,
            },
            {
              id: "medicines" as const,
              label: "My Medicines",
              icon: Pill,
            },
            {
              id: "history" as const,
              label: "History",
              icon: History,
            },
          ].map((tab) => {
            const Icon = tab.icon;

            return (
              <button
                type="button"
                key={tab.id}
                disabled={mutationBusy || historyLoading}
                onClick={() => {
                  setActiveTab(tab.id);
                  setError("");
                  setSuccess("");
                }}
                className={`flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 py-3 text-sm font-semibold transition disabled:opacity-50 ${
                  activeTab === tab.id
                    ? "bg-blue-600 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <Icon size={17} />

                {tab.label}
              </button>
            );
          })}
        </div>


        {/* Today's doses tab */}

        {activeTab === "today" && (
          <section className="mt-6 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-100">

            <div className="border-b border-slate-100 px-6 py-5">

              <h2 className="font-semibold text-slate-900">
                Today's Reminders
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Record your medication doses.
                Reminder statuses refresh every minute.
              </p>
            </div>

            {loading ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Loading today's doses...
              </div>

            ) : loadFailed ? (
              <div className="p-10 text-center text-sm text-slate-500">
                Unable to load today's doses.
              </div>

            ) : reminders.length === 0 ? (
              <div className="p-12 text-center">

                <Bell
                  size={40}
                  className="mx-auto text-slate-300"
                />

                <p className="mt-4 font-medium text-slate-700">
                  No doses scheduled today
                </p>

                <p className="mt-1 text-sm text-slate-500">
                  Your scheduled medication doses will appear here.
                </p>
              </div>

            ) : (
              <div className="divide-y divide-slate-100">
                {reminders.map(renderDose)}
              </div>
            )}
          </section>
        )}


        {/* My medicines tab */}

        {activeTab === "medicines" && (
          <>

            {/* Add/Edit form */}

            {showForm && (
              <form
                ref={medicineFormRef}
                onSubmit={handleSaveMedicine}
                className="mt-6 scroll-mt-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100"
              >

                <div className="flex items-center justify-between">

                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">
                      {editingId !== null
                        ? "Edit Medicine"
                        : "Add Medicine"}
                    </h2>

                    <p className="mt-1 text-sm text-slate-500">
                      Enter your existing prescribed medication schedule.
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={closeForm}
                    aria-label="Close medicine form"
                    className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                  >
                    <X size={20} />
                  </button>
                </div>


                {/* Form error */}

                {error && (
                  <div
                    role="alert"
                    className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                  >
                    <AlertCircle
                      size={18}
                      className="shrink-0"
                    />

                    <p>{error}</p>
                  </div>
                )}


                <div className="mt-6 grid gap-5 md:grid-cols-2">

                  <label className="block">

                    <span className="mb-2 block text-sm font-medium text-slate-700">
                      Medicine name
                    </span>

                    <input
                      required
                      type="text"
                      placeholder="Enter medicine name"
                      value={name}
                      disabled={saving}
                      onChange={(event) =>
                        setName(event.target.value)
                      }
                      className={inputClass}
                    />
                  </label>


                  <label className="block">

                    <span className="mb-2 block text-sm font-medium text-slate-700">
                      Prescribed dosage
                    </span>

                    <input
                      required
                      type="text"
                      placeholder="Enter prescribed dosage"
                      value={dosage}
                      disabled={saving}
                      onChange={(event) =>
                        setDosage(event.target.value)
                      }
                      className={inputClass}
                    />
                  </label>


                  <label className="block">

                    <span className="mb-2 block text-sm font-medium text-slate-700">
                      Start date
                    </span>

                    <input
                      required
                      type="date"
                      value={startDate}
                      disabled={saving}
                      onChange={(event) =>
                        setStartDate(event.target.value)
                      }
                      className={inputClass}
                    />
                  </label>


                  <label className="block">

                    <span className="mb-2 block text-sm font-medium text-slate-700">
                      End date
                    </span>

                    <input
                      required
                      type="date"
                      min={startDate}
                      value={endDate}
                      disabled={saving}
                      onChange={(event) =>
                        setEndDate(event.target.value)
                      }
                      className={inputClass}
                    />
                  </label>
                </div>


                {/* Multiple timings */}

                <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4">

                  <div className="flex flex-wrap items-center justify-between gap-3">

                    <div>
                      <h3 className="text-sm font-semibold text-slate-800">
                        Daily Medication Timings
                      </h3>

                      <p className="mt-1 text-xs text-slate-500">
                        {times.length} scheduled dose(s) per day
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={saving}
                      onClick={addTime}
                      className="flex items-center gap-1 rounded-lg bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-600 hover:bg-blue-100"
                    >
                      <Plus size={16} />

                      Add timing
                    </button>
                  </div>


                  <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">

                    {times.map((time, index) => (
                      <div
                        key={index}
                        className="flex items-end gap-2"
                      >
                        <label className="flex-1">

                          <span className="mb-1 block text-xs font-medium text-slate-500">
                            Dose {index + 1}
                          </span>

                          <input
                            required
                            type="time"
                            step="1"
                            value={time}
                            disabled={saving}
                            onChange={(event) =>
                              changeTime(
                                index,
                                event.target.value
                              )
                            }
                            className={inputClass}
                          />
                        </label>

                        {times.length > 1 && (
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() =>
                              removeTime(index)
                            }
                            aria-label={`Remove timing ${index + 1}`}
                            className="rounded-lg p-3 text-red-500 hover:bg-red-50"
                          >
                            <Trash2 size={18} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>


                <p className="mt-4 text-xs text-slate-500">
                  This tracker records your prescribed schedule.
                  It does not recommend medication or dosage changes.
                </p>

                <div className="mt-6 flex flex-wrap gap-3">

                  <button
                    type="submit"
                    disabled={
                      mutationBusy ||
                      loading ||
                      loadFailed
                    }
                    className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    {saving && (
                      <RefreshCw
                        size={16}
                        className="animate-spin"
                      />
                    )}

                    {saving
                      ? "Saving..."
                      : editingId !== null
                        ? "Update Medicine"
                        : "Save Medicine"}
                  </button>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={closeForm}
                    className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}


            {/* Medicine list */}

            <section className="mt-6 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-100">

              <div className="border-b border-slate-100 px-6 py-5">

                <h2 className="font-semibold text-slate-900">
                  Your Medicines
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Manage your medication schedules.
                </p>
              </div>


              {loading ? (
                <div className="p-12 text-center text-sm text-slate-500">
                  Loading medicines...
                </div>

              ) : loadFailed ? (
                <div className="p-12 text-center text-sm text-slate-500">
                  Unable to load medicines.
                </div>

              ) : medicines.length === 0 ? (
                <div className="p-12 text-center">

                  <Pill
                    size={40}
                    className="mx-auto text-slate-300"
                  />

                  <p className="mt-4 font-medium text-slate-700">
                    No medicines added
                  </p>

                  <button
                    type="button"
                    disabled={mutationBusy}
                    onClick={openAddForm}
                    className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                  >
                    Add your first medicine
                  </button>
                </div>

              ) : (
                <div className="divide-y divide-slate-100">

                  {medicines.map((medicine) => {
                    const status = getMedicineStatus(
                      medicine,
                      serverDate
                    );

                    const medicineTimes =
                      medicine.times.length
                        ? medicine.times
                        : medicine.time
                          ? [medicine.time]
                          : [];

                    return (
                      <div
                        key={medicine.id}
                        className="flex flex-col gap-5 px-6 py-5 hover:bg-slate-50 md:flex-row md:items-center md:justify-between"
                      >

                        <div className="flex items-start gap-4">

                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                            <Pill size={23} />
                          </div>

                          <div>
                            <h3 className="font-semibold text-slate-900">
                              {medicine.name}
                            </h3>

                            <p className="mt-1 text-sm text-slate-500">
                              {medicine.dosage}
                              {" • "}
                              {medicine.frequency}
                            </p>

                            <div className="mt-3 flex flex-wrap gap-2">

                              {medicineTimes.map((time) => (
                                <span
                                  key={time}
                                  className="flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-medium text-blue-700"
                                >
                                  <Clock size={13} />

                                  {formatTime(time)}
                                </span>
                              ))}
                            </div>

                            <p className="mt-3 flex flex-wrap items-center gap-1 text-xs text-slate-500">
                              <CalendarDays size={14} />

                              {formatDate(medicine.start_date)}
                              {" — "}
                              {formatDate(medicine.end_date)}
                            </p>
                          </div>
                        </div>


                        <div className="flex flex-wrap items-center gap-3">

                          <span
                            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${getStatusClass(status)}`}
                          >
                            {status}
                          </span>

                          <button
                            type="button"
                            disabled={mutationBusy}
                            onClick={() =>
                              openEditForm(medicine)
                            }
                            aria-label={`Edit ${medicine.name}`}
                            title="Edit medicine"
                            className="rounded-lg p-2 text-slate-500 hover:bg-blue-50 hover:text-blue-600 disabled:opacity-50"
                          >
                            <Pencil size={18} />
                          </button>

                          <button
                            type="button"
                            disabled={mutationBusy}
                            onClick={() =>
                              handleDeleteMedicine(medicine)
                            }
                            aria-label={`Delete ${medicine.name}`}
                            title="Delete medicine"
                            className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                          >
                            {deletingId === medicine.id ? (
                              <RefreshCw
                                size={18}
                                className="animate-spin"
                              />
                            ) : (
                              <Trash2 size={18} />
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}


        {/* History tab */}

        {activeTab === "history" && (
          <section className="mt-6 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-100">

            <div className="border-b border-slate-100 p-6">

              <div className="flex flex-wrap items-center justify-between gap-4">

                <div>
                  <h2 className="font-semibold text-slate-900">
                    Medication History
                  </h2>

                  <p className="mt-1 text-sm text-slate-500">
                    View dose statuses for a selected date.
                  </p>
                </div>

                <label>

                  <span className="mb-1 block text-xs font-medium text-slate-500">
                    Select date
                  </span>

                  <input
                    type="date"
                    value={historyDate}
                    max={serverDate}
                    disabled={
                      mutationBusy ||
                      historyLoading
                    }
                    onChange={(event) => {
                      if (
                        event.target.value &&
                        event.target.value <= serverDate
                      ) {
                        setHistoryDate(event.target.value);
                      }
                    }}
                    className={inputClass}
                  />
                </label>
              </div>


              <div className="mt-5 grid grid-cols-3 gap-3">

                <div className="rounded-xl bg-emerald-50 p-4 text-emerald-700">

                  <p className="text-xs font-medium">
                    Taken
                  </p>

                  <p className="mt-1 text-2xl font-bold">
                    {historyLoading || historyError
                      ? "—"
                      : historyTaken}
                  </p>
                </div>

                <div className="rounded-xl bg-red-50 p-4 text-red-700">

                  <p className="text-xs font-medium">
                    Missed
                  </p>

                  <p className="mt-1 text-2xl font-bold">
                    {historyLoading || historyError
                      ? "—"
                      : historyMissed}
                  </p>
                </div>

                <div className="rounded-xl bg-amber-50 p-4 text-amber-700">

                  <p className="text-xs font-medium">
                    Pending
                  </p>

                  <p className="mt-1 text-2xl font-bold">
                    {historyLoading || historyError
                      ? "—"
                      : historyPending}
                  </p>
                </div>
              </div>
            </div>


            {historyLoading ? (
              <div className="p-12 text-center text-sm text-slate-500">
                Loading dose history...
              </div>

            ) : historyError ? (
              <div className="p-12 text-center">

                <p className="text-sm text-red-600">
                  {historyError}
                </p>

                <button
                  type="button"
                  onClick={() => void fetchHistory()}
                  className="mt-3 text-sm font-semibold text-blue-600"
                >
                  Try again
                </button>
              </div>

            ) : history.length === 0 ? (
              <div className="p-12 text-center">

                <History
                  size={40}
                  className="mx-auto text-slate-300"
                />

                <p className="mt-4 font-medium text-slate-700">
                  No doses found
                </p>

                <p className="mt-1 text-sm text-slate-500">
                  No medication doses found for {formatDate(historyDate)}.
                </p>
              </div>

            ) : (
              <div className="divide-y divide-slate-100">
                {history.map(renderDose)}
              </div>
            )}

            <div className="border-t border-slate-100 bg-slate-50 px-6 py-4 text-xs text-slate-500">
              Pending doses may reflect the current medication
              schedule. Previous schedule versions are not
              retained.
            </div>
          </section>
        )}


        {/* Footer note */}

        <div className="mt-6 flex items-start gap-2 rounded-xl border border-blue-100 bg-blue-50 p-4 text-xs leading-relaxed text-blue-800">

          <AlertCircle
            size={17}
            className="shrink-0"
          />

          <p>
            MedVaultAI provides medication tracking and in-app
            reminders only. Follow your healthcare professional's
            instructions. A missed or overdue status does not
            mean you should take an extra dose. Automatic
            background notifications are not currently enabled.
          </p>
        </div>

      </main>
    </div>
  );
}

export default MedicinesPage;