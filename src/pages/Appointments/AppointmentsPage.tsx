import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import type { FormEvent } from "react";

import {
  ArrowLeft,
  CalendarDays,
  CalendarX,
  CheckCircle,
  Clock,
  MapPin,
  Plus,
  Pencil,
  Trash2,
  RefreshCw,
  AlertCircle,
  X,
  Search,
  Stethoscope,
} from "lucide-react";

import { useNavigate } from "react-router-dom";

import {
  getAppointments,
  getUpcomingAppointments,
  addAppointment,
  updateAppointment,
  updateAppointmentStatus,
  deleteAppointment,
} from "../../services/appointmentService";

import { ApiError } from "../../services/api";
import { logout } from "../../services/authService";

import type {
  Appointment,
  AppointmentRequest,
  AppointmentStatus,
} from "../../types/appointments";


type Filter =
  | "Upcoming"
  | "All"
  | "Completed"
  | "Cancelled"
  | "Past scheduled";


function getLocalDate() {
  const now = new Date();

  return `${now.getFullYear()}-${String(
    now.getMonth() + 1
  ).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
}


function formatDate(value: string) {
  return new Date(
    `${value}T00:00:00`
  ).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}


function formatTime(value: string) {
  const [hours, minutes] = value
    .split(":")
    .map(Number);

  return `${hours % 12 || 12}:${String(
    minutes
  ).padStart(2, "0")} ${
    hours >= 12 ? "PM" : "AM"
  }`;
}


function getStatusColor(status: string) {
  switch (status) {
    case "Scheduled":
      return "bg-blue-50 text-blue-700";

    case "Completed":
      return "bg-emerald-50 text-emerald-700";

    case "Cancelled":
      return "bg-red-50 text-red-700";

    default:
      return "bg-amber-50 text-amber-700";
  }
}


const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

const buttonClass =
  "rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold transition hover:bg-slate-50 disabled:opacity-40";


function AppointmentsPage() {
  const navigate = useNavigate();

  const formRef =
    useRef<HTMLFormElement>(null);

  const [appointments, setAppointments] =
    useState<Appointment[]>([]);

  const [upcoming, setUpcoming] =
    useState<Appointment[]>([]);

  const [filter, setFilter] =
    useState<Filter>("Upcoming");

  const [search, setSearch] =
    useState("");

  const [loading, setLoading] =
    useState(true);

  const [loadFailed, setLoadFailed] =
    useState(false);

  const [saving, setSaving] =
    useState(false);

  const [busyId, setBusyId] =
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


  // Form fields

  const [doctorName, setDoctorName] =
    useState("");

  const [specialization, setSpecialization] =
    useState("");

  const [hospitalName, setHospitalName] =
    useState("");

  const [appointmentDate, setAppointmentDate] =
    useState(getLocalDate);

  const [appointmentTime, setAppointmentTime] =
    useState("");

  const [reason, setReason] =
    useState("");

  const [notes, setNotes] =
    useState("");


  const mutationBusy =
    saving || busyId !== null;


  // Error handling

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
          : "Something went wrong."
      );
    },
    [navigate]
  );


  // Fetch appointments

  const fetchAppointments =
    useCallback(async () => {
      setLoading(true);
      setLoadFailed(false);

      try {
        const [allData, upcomingData] =
          await Promise.all([
            getAppointments(),
            getUpcomingAppointments(),
          ]);

        setAppointments(allData);
        setUpcoming(upcomingData);

      } catch (err) {
        setLoadFailed(true);
        handleError(err);

      } finally {
        setLoading(false);
      }
    }, [handleError]);


  useEffect(() => {
    void fetchAppointments();
  }, [fetchAppointments]);


  // Automatically refresh upcoming appointments

  useEffect(() => {
    if (mutationBusy || loading) return;

    let cancelled = false;

    const timer = window.setInterval(
      async () => {
        try {
          const data =
            await getUpcomingAppointments();

          if (!cancelled) {
            setUpcoming(data);
          }

        } catch (err) {
          if (!cancelled) {
            handleError(err);
          }
        }
      },
      60000
    );

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [
    mutationBusy,
    loading,
    handleError,
  ]);


  // Automatic scrolling

  useEffect(() => {
    if (!showForm) return;

    const frame = window.requestAnimationFrame(
      () => {
        formRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }
    );

    return () => {
      window.cancelAnimationFrame(frame);
    };
  }, [
    showForm,
    editingId,
    scrollRequest,
  ]);


  // Form functions

  const resetForm = () => {
    setDoctorName("");
    setSpecialization("");
    setHospitalName("");
    setAppointmentDate(getLocalDate());
    setAppointmentTime("");
    setReason("");
    setNotes("");
    setEditingId(null);
  };


  const openAddForm = () => {
    resetForm();

    setError("");
    setSuccess("");
    setShowForm(true);

    setScrollRequest(
      (current) => current + 1
    );
  };


  const closeForm = () => {
    setShowForm(false);
    resetForm();
    setError("");
  };


  const openEditForm = (
    appointment: Appointment
  ) => {
    setEditingId(appointment.id);

    setDoctorName(
      appointment.doctor_name
    );

    setSpecialization(
      appointment.specialization
    );

    setHospitalName(
      appointment.hospital_name
    );

    setAppointmentDate(
      appointment.appointment_date
    );

    setAppointmentTime(
      appointment.appointment_time
    );

    setReason(
      appointment.reason || ""
    );

    setNotes(
      appointment.notes || ""
    );

    setError("");
    setSuccess("");
    setShowForm(true);

    setScrollRequest(
      (current) => current + 1
    );
  };


  // Save appointment

  const handleSaveAppointment = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (mutationBusy) return;

    setError("");
    setSuccess("");

    if (
      !doctorName.trim() ||
      !specialization.trim() ||
      !hospitalName.trim()
    ) {
      setError(
        "Doctor, specialization and hospital are required."
      );

      return;
    }

    if (
      !appointmentDate ||
      !appointmentTime
    ) {
      setError(
        "Please select an appointment date and time."
      );

      return;
    }

    const selectedDateTime = new Date(
      `${appointmentDate}T${appointmentTime}`
    );

    if (
      Number.isNaN(selectedDateTime.getTime()) ||
      selectedDateTime.getTime() < Date.now()
    ) {
      setError(
        "Please select a valid future date and time."
      );

      return;
    }

    const payload: AppointmentRequest = {
      doctor_name: doctorName.trim(),

      specialization:
        specialization.trim(),

      hospital_name:
        hospitalName.trim(),

      appointment_date:
        appointmentDate,

      appointment_time:
        appointmentTime.length === 5
          ? `${appointmentTime}:00`
          : appointmentTime,

      reason: reason.trim() || null,

      notes: notes.trim() || null,
    };

    setSaving(true);

    try {
      if (editingId !== null) {
        await updateAppointment(
          editingId,
          payload
        );

        setSuccess(
          "Appointment updated successfully."
        );

      } else {
        await addAppointment(payload);

        setSuccess(
          "Appointment added successfully."
        );
      }

      closeForm();

      setFilter("Upcoming");
      setSearch("");

      await fetchAppointments();

    } catch (err) {
      handleError(err);

    } finally {
      setSaving(false);
    }
  };


  // Update appointment status

  const handleStatusChange = async (
    appointment: Appointment,
    status: AppointmentStatus
  ) => {
    if (
      mutationBusy ||
      appointment.status === status
    ) {
      return;
    }

    if (
      status === "Cancelled" &&
      !window.confirm(
        `Mark your appointment with ${appointment.doctor_name} as cancelled? This does not notify the hospital.`
      )
    ) {
      return;
    }

    if (
      status === "Completed" &&
      !window.confirm(
        "Mark this appointment as completed?"
      )
    ) {
      return;
    }

    setBusyId(appointment.id);
    setError("");
    setSuccess("");

    try {
      await updateAppointmentStatus(
        appointment.id,
        status
      );

      if (editingId === appointment.id) {
        closeForm();
      }

      setSuccess(
        `Appointment marked as ${status.toLowerCase()}.`
      );

      await fetchAppointments();

    } catch (err) {
      handleError(err);

    } finally {
      setBusyId(null);
    }
  };


  // Delete appointment

  const handleDeleteAppointment = async (
    appointment: Appointment
  ) => {
    if (mutationBusy) return;

    const confirmed = window.confirm(
      `Permanently delete your appointment with ${appointment.doctor_name}?`
    );

    if (!confirmed) return;

    setBusyId(appointment.id);
    setError("");
    setSuccess("");

    try {
      await deleteAppointment(
        appointment.id
      );

      if (editingId === appointment.id) {
        closeForm();
      }

      setSuccess(
        "Appointment deleted successfully."
      );

      await fetchAppointments();

    } catch (err) {
      handleError(err);

    } finally {
      setBusyId(null);
    }
  };


  // Derived data

  const upcomingIds = new Set(
    upcoming.map((appointment) => appointment.id)
  );

  const completed = appointments.filter(
    (appointment) =>
      appointment.status === "Completed"
  );

  const cancelled = appointments.filter(
    (appointment) =>
      appointment.status === "Cancelled"
  );

  const pastScheduled = appointments.filter(
    (appointment) =>
      appointment.status === "Scheduled" &&
      !upcomingIds.has(appointment.id)
  );


  let filteredAppointments: Appointment[];

  switch (filter) {
    case "Upcoming":
      filteredAppointments = upcoming;
      break;

    case "Completed":
      filteredAppointments = completed;
      break;

    case "Cancelled":
      filteredAppointments = cancelled;
      break;

    case "Past scheduled":
      filteredAppointments = pastScheduled;
      break;

    default:
      filteredAppointments = appointments;
  }


  const searchTerm =
    search.trim().toLowerCase();

  const visibleAppointments =
    filteredAppointments
      .filter((appointment) =>
        [
          appointment.doctor_name,
          appointment.specialization,
          appointment.hospital_name,
          appointment.reason || "",
        ]
          .join(" ")
          .toLowerCase()
          .includes(searchTerm)
      )
      .sort((a, b) => {
        const first =
          `${a.appointment_date}T${a.appointment_time}`;

        const second =
          `${b.appointment_date}T${b.appointment_time}`;

        return filter === "Upcoming"
          ? first.localeCompare(second)
          : second.localeCompare(first);
      });


  const summaryCards = [
    {
      label: "Upcoming",
      value: upcoming.length,
      icon: CalendarDays,
      color: "bg-blue-50 text-blue-600",
    },
    {
      label: "Completed",
      value: completed.length,
      icon: CheckCircle,
      color: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Cancelled",
      value: cancelled.length,
      icon: CalendarX,
      color: "bg-red-50 text-red-600",
    },
    {
      label: "Past scheduled",
      value: pastScheduled.length,
      icon: Clock,
      color: "bg-amber-50 text-amber-600",
    },
  ];


  const filters: Filter[] = [
    "Upcoming",
    "All",
    "Completed",
    "Cancelled",
    "Past scheduled",
  ];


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
                Appointments
              </h1>

              <p className="text-sm text-slate-500">
                Manage your medical visits
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">

            <button
              type="button"
              disabled={loading || mutationBusy}
              onClick={() => {
                setError("");
                void fetchAppointments();
              }}
              aria-label="Refresh appointments"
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

              Add Appointment
            </button>

          </div>
        </div>
      </header>


      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">

        {/* Error banner */}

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


        {/* Success banner */}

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
              aria-label="Dismiss success message"
            >
              <X size={18} />
            </button>
          </div>
        )}


        {/* Summary cards */}

        <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">

          {summaryCards.map((card) => {
            const Icon = card.icon;

            return (
              <div
                key={card.label}
                className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100"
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
                  {loading || loadFailed
                    ? "—"
                    : card.value}
                </p>
              </div>
            );
          })}
        </section>


        {/* Add/Edit Appointment Form */}

        {showForm && (
          <form
            ref={formRef}
            onSubmit={handleSaveAppointment}
            className="mt-6 scroll-mt-6 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100"
          >

            <div className="flex items-start justify-between gap-3">

              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  {editingId !== null
                    ? "Edit Appointment"
                    : "Add Appointment"}
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Enter the details of your medical visit.
                </p>
              </div>

              <button
                type="button"
                disabled={mutationBusy}
                onClick={closeForm}
                aria-label="Close form"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>


            {error && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                {error}
              </div>
            )}


            <fieldset
              disabled={mutationBusy}
              className="mt-6 grid gap-5 md:grid-cols-2"
            >

              {/* Doctor name */}

              <label className="block">

                <span className="mb-2 block text-sm font-medium text-slate-700">
                  Doctor name *
                </span>

                <input
                  required
                  type="text"
                  placeholder="Enter doctor's name"
                  value={doctorName}
                  onChange={(event) =>
                    setDoctorName(event.target.value)
                  }
                  className={inputClass}
                />
              </label>


              {/* Specialization */}

              <label className="block">

                <span className="mb-2 block text-sm font-medium text-slate-700">
                  Specialization *
                </span>

                <input
                  required
                  type="text"
                  list="specializations"
                  placeholder="Select or enter specialization"
                  value={specialization}
                  onChange={(event) =>
                    setSpecialization(event.target.value)
                  }
                  className={inputClass}
                />

                <datalist id="specializations">
                  <option value="General Physician" />
                  <option value="Cardiologist" />
                  <option value="Dermatologist" />
                  <option value="Dentist" />
                  <option value="Gynecologist" />
                  <option value="Neurologist" />
                  <option value="Orthopedic" />
                  <option value="ENT Specialist" />
                  <option value="Ophthalmologist" />
                  <option value="Pediatrician" />
                  <option value="Psychiatrist" />
                  <option value="Gastroenterologist" />
                  <option value="Other" />
                </datalist>
              </label>


              {/* Hospital */}

              <label className="block md:col-span-2">

                <span className="mb-2 block text-sm font-medium text-slate-700">
                  Hospital or clinic *
                </span>

                <input
                  required
                  type="text"
                  placeholder="Enter hospital or clinic name"
                  value={hospitalName}
                  onChange={(event) =>
                    setHospitalName(event.target.value)
                  }
                  className={inputClass}
                />
              </label>


              {/* Appointment date */}

              <label className="block">

                <span className="mb-2 block text-sm font-medium text-slate-700">
                  Appointment date *
                </span>

                <input
                  required
                  type="date"
                  min={getLocalDate()}
                  value={appointmentDate}
                  onChange={(event) =>
                    setAppointmentDate(event.target.value)
                  }
                  className={inputClass}
                />
              </label>


              {/* Appointment time */}

              <label className="block">

                <span className="mb-2 block text-sm font-medium text-slate-700">
                  Appointment time *
                </span>

                <input
                  required
                  type="time"
                  step="1"
                  value={appointmentTime}
                  onChange={(event) =>
                    setAppointmentTime(event.target.value)
                  }
                  className={inputClass}
                />
              </label>


              {/* Reason */}

              <label className="block md:col-span-2">

                <span className="mb-2 block text-sm font-medium text-slate-700">
                  Reason for visit
                </span>

                <textarea
                  rows={2}
                  placeholder="Routine checkup, follow-up, consultation..."
                  value={reason}
                  onChange={(event) =>
                    setReason(event.target.value)
                  }
                  className={inputClass}
                />
              </label>


              {/* Notes */}

              <label className="block md:col-span-2">

                <span className="mb-2 block text-sm font-medium text-slate-700">
                  Additional notes
                </span>

                <textarea
                  rows={3}
                  placeholder="Documents to carry, questions to ask, instructions..."
                  value={notes}
                  onChange={(event) =>
                    setNotes(event.target.value)
                  }
                  className={inputClass}
                />
              </label>

            </fieldset>


            <p className="mt-4 text-xs text-slate-500">
              Adding an appointment here does not book
              or confirm an appointment with a hospital.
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
                    ? "Update Appointment"
                    : "Save Appointment"}
              </button>

              <button
                type="button"
                disabled={mutationBusy}
                onClick={closeForm}
                className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>

            </div>
          </form>
        )}


        {/* Appointment filters */}

        <section className="mt-8 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-100">

          <div className="flex gap-2 overflow-x-auto">

            {filters.map((item) => (
              <button
                key={item}
                type="button"
                disabled={mutationBusy}
                onClick={() => setFilter(item)}
                className={`whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
                  filter === item
                    ? "bg-blue-600 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {item}
              </button>
            ))}

          </div>


          {/* Search */}

          <div className="mt-4 flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-3">

            <Search
              size={18}
              className="shrink-0 text-slate-400"
            />

            <input
              type="search"
              aria-label="Search appointments"
              placeholder="Search doctor, specialization or hospital..."
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              className="w-full bg-transparent text-sm text-slate-700 outline-none"
            />

          </div>
        </section>


        {/* Appointment list */}

        <section className="mt-6">

          <div className="mb-4 flex items-center justify-between">

            <h2 className="text-lg font-semibold text-slate-900">
              {filter === "All"
                ? "All Appointments"
                : `${filter} Appointments`}
            </h2>

            {!loading && !loadFailed && (
              <span className="text-sm text-slate-500">
                {visibleAppointments.length} appointment(s)
              </span>
            )}

          </div>


          {loading ? (

            <div className="flex flex-col items-center gap-3 rounded-2xl bg-white p-12">

              <RefreshCw
                size={30}
                className="animate-spin text-blue-600"
              />

              <p className="text-sm text-slate-500">
                Loading appointments...
              </p>

            </div>

          ) : loadFailed ? (

            <div className="rounded-2xl bg-white p-12 text-center">

              <AlertCircle
                size={36}
                className="mx-auto text-red-400"
              />

              <p className="mt-3 text-slate-600">
                Unable to load appointments.
              </p>

              <button
                type="button"
                onClick={() => {
                  setError("");
                  void fetchAppointments();
                }}
                className="mt-4 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white"
              >
                Try again
              </button>

            </div>

          ) : visibleAppointments.length === 0 ? (

            <div className="rounded-2xl bg-white p-12 text-center shadow-sm ring-1 ring-slate-100">

              <CalendarDays
                size={44}
                className="mx-auto text-slate-300"
              />

              <h3 className="mt-4 font-semibold text-slate-700">
                No appointments found
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                {searchTerm
                  ? "Try searching with a different keyword."
                  : "Your appointments will appear here."}
              </p>

              {!searchTerm && (
                <button
                  type="button"
                  disabled={mutationBusy}
                  onClick={openAddForm}
                  className="mt-5 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  Add Appointment
                </button>
              )}

            </div>

          ) : (

            <div className="grid gap-5 lg:grid-cols-2">

              {visibleAppointments.map(
                (appointment) => {

                  const date = new Date(
                    `${appointment.appointment_date}T00:00:00`
                  );

                  const isPast =
                    appointment.status === "Scheduled" &&
                    !upcomingIds.has(appointment.id);

                  const displayStatus = isPast
                    ? "Past scheduled"
                    : appointment.status;

                  const isBusy =
                    busyId === appointment.id;

                  const disabled =
                    mutationBusy || loading || loadFailed;

                  return (
                    <article
                      key={appointment.id}
                      className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-100"
                    >

                      <div className="flex items-start gap-4">

                        {/* Date card */}

                        <div className="flex h-20 w-16 shrink-0 flex-col items-center justify-center rounded-xl bg-blue-50 text-blue-700">

                          <span className="text-xs font-semibold uppercase">
                            {date.toLocaleDateString(
                              "en-IN",
                              { month: "short" }
                            )}
                          </span>

                          <span className="text-3xl font-bold">
                            {date.getDate()}
                          </span>

                          <span className="text-xs">
                            {date.getFullYear()}
                          </span>

                        </div>


                        {/* Doctor information */}

                        <div className="min-w-0 flex-1">

                          <div className="flex flex-wrap items-start justify-between gap-2">

                            <h3 className="break-words font-semibold text-slate-900">
                              {appointment.doctor_name}
                            </h3>

                            <span
                              className={`rounded-full px-3 py-1 text-xs font-semibold ${getStatusColor(
                                displayStatus
                              )}`}
                            >
                              {displayStatus}
                            </span>

                          </div>

                          <p className="mt-1 flex items-center gap-2 text-sm text-slate-500">
                            <Stethoscope
                              size={15}
                              className="shrink-0"
                            />

                            {appointment.specialization}
                          </p>

                          <p className="mt-2 flex items-center gap-2 text-sm text-slate-600">
                            <MapPin
                              size={15}
                              className="shrink-0"
                            />

                            {appointment.hospital_name}
                          </p>

                          <p className="mt-2 flex items-center gap-2 text-sm font-medium text-blue-600">
                            <Clock
                              size={15}
                              className="shrink-0"
                            />

                            {formatTime(
                              appointment.appointment_time
                            )}
                          </p>

                          <p className="mt-1 text-xs text-slate-500">
                            {formatDate(
                              appointment.appointment_date
                            )}
                          </p>

                        </div>
                      </div>


                      {/* Reason and notes */}

                      {(appointment.reason ||
                        appointment.notes) && (

                        <div className="mt-4 space-y-3 rounded-xl bg-slate-50 p-4">

                          {appointment.reason && (
                            <div>

                              <p className="text-xs font-semibold text-slate-500">
                                Reason for visit
                              </p>

                              <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-700">
                                {appointment.reason}
                              </p>

                            </div>
                          )}

                          {appointment.notes && (
                            <div>

                              <p className="text-xs font-semibold text-slate-500">
                                Additional notes
                              </p>

                              <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-700">
                                {appointment.notes}
                              </p>

                            </div>
                          )}

                        </div>
                      )}


                      {/* Past appointment notice */}

                      {isPast && (
                        <p className="mt-4 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
                          This appointment date has passed.
                          Update its status or reschedule it.
                        </p>
                      )}


                      {/* Appointment actions */}

                      <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">

                        {isBusy ? (

                          <RefreshCw
                            size={20}
                            className="animate-spin text-blue-600"
                          />

                        ) : (

                          <>

                            {appointment.status ===
                              "Scheduled" && (

                              <>

                                <button
                                  type="button"
                                  disabled={disabled}
                                  onClick={() =>
                                    openEditForm(appointment)
                                  }
                                  className={`${buttonClass} flex items-center gap-1 text-blue-600`}
                                >
                                  <Pencil size={14} />

                                  {isPast
                                    ? "Reschedule"
                                    : "Edit"}
                                </button>


                                <button
                                  type="button"
                                  disabled={disabled}
                                  onClick={() =>
                                    handleStatusChange(
                                      appointment,
                                      "Completed"
                                    )
                                  }
                                  className={`${buttonClass} border-emerald-200 text-emerald-700 hover:bg-emerald-50`}
                                >
                                  Mark completed
                                </button>


                                <button
                                  type="button"
                                  disabled={disabled}
                                  onClick={() =>
                                    handleStatusChange(
                                      appointment,
                                      "Cancelled"
                                    )
                                  }
                                  className={`${buttonClass} border-red-200 text-red-600 hover:bg-red-50`}
                                >
                                  Cancel
                                </button>

                              </>
                            )}


                            {/* Restore future appointment */}

                            {appointment.status !==
                              "Scheduled" &&
                              new Date(
                                `${appointment.appointment_date}T${appointment.appointment_time}`
                              ).getTime() > Date.now() && (

                                <button
                                  type="button"
                                  disabled={disabled}
                                  onClick={() =>
                                    handleStatusChange(
                                      appointment,
                                      "Scheduled"
                                    )
                                  }
                                  className={`${buttonClass} text-blue-600`}
                                >
                                  Restore to scheduled
                                </button>
                              )}


                            {/* Delete */}

                            <button
                              type="button"
                              disabled={disabled}
                              onClick={() =>
                                handleDeleteAppointment(
                                  appointment
                                )
                              }
                              aria-label={`Delete appointment with ${appointment.doctor_name}`}
                              title="Delete appointment"
                              className="ml-auto rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                            >
                              <Trash2 size={18} />
                            </button>

                          </>
                        )}

                      </div>
                    </article>
                  );
                }
              )}

            </div>
          )}

        </section>


        {/* Footer */}

        <div className="mt-6 flex items-start gap-2 rounded-xl border border-blue-100 bg-blue-50 p-4 text-xs leading-relaxed text-blue-800">

          <AlertCircle
            size={17}
            className="shrink-0"
          />

          <p>
            MedVaultAI is a personal appointment tracker.
            Adding, editing or cancelling appointments here
            does not contact your doctor or hospital.
            Upcoming appointments refresh every minute
            while this page is open. Automatic appointment
            notifications are not currently enabled.
          </p>

        </div>

      </main>
    </div>
  );
}

export default AppointmentsPage;