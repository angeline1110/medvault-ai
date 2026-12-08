
import { useEffect, useState } from "react";
import {
  Activity,
  CalendarDays,
  FileText,
  HeartPulse,
  Home,
  LogOut,
  Pill,
  ShieldAlert,
  UserRound,
  RefreshCw,
  Clock,
  CheckCircle,
  AlertCircle,
} from "lucide-react";

import { useNavigate } from "react-router-dom";
import { getDashboard } from "../../services/dashboardService";
import { logout } from "../../services/authService";
import { ApiError } from "../../services/api";
import type { DashboardData } from "../../types/dashboard";


// Format time into AM/PM
function formatTime(value: string): string {
  const [hours, minutes] = value.split(":").map(Number);

  const period = hours >= 12 ? "PM" : "AM";
  const formattedHour = hours % 12 || 12;

  return `${formattedHour}:${String(minutes).padStart(2, "0")} ${period}`;
}


// Format date
function formatDate(value: string | null): string {
  if (!value) return "No date";

  return new Date(`${value}T00:00:00`).toLocaleDateString(
    "en-IN",
    {
      day: "numeric",
      month: "short",
      year: "numeric",
    }
  );
}


// Reminder status colors
function getStatusColor(status: string): string {
  switch (status) {
    case "Taken":
      return "bg-emerald-100 text-emerald-700";

    case "Upcoming":
      return "bg-blue-100 text-blue-700";

    case "Due":
      return "bg-amber-100 text-amber-700";

    case "Overdue":
      return "bg-orange-100 text-orange-700";

    case "Missed":
      return "bg-red-100 text-red-700";

    default:
      return "bg-slate-100 text-slate-600";
  }
}


function DashboardPage() {
  const navigate = useNavigate();

  const [dashboard, setDashboard] =
    useState<DashboardData | null>(null);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const [refreshCount, setRefreshCount] = useState(0);


  // Fetch dashboard data
  useEffect(() => {
    let cancelled = false;

    async function loadDashboard() {
      try {
        const data = await getDashboard();

        if (!cancelled) {
          setDashboard(data);
          setError("");
        }

      } catch (err) {
        if (cancelled) return;

        if (err instanceof ApiError && err.status === 401) {
          logout();
          navigate("/login", { replace: true });
          return;
        }

        setError(
          err instanceof Error
            ? err.message
            : "Failed to load dashboard."
        );

      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadDashboard();

    return () => {
      cancelled = true;
    };

  }, [navigate, refreshCount]);


  // Refresh dashboard
  const handleRefresh = () => {
    setLoading(true);
    setError("");
    setRefreshCount((value) => value + 1);
  };


  // Logout
  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };


  // Generate initials
  const initials = dashboard?.user.full_name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((name) => name.charAt(0).toUpperCase())
    .join("") || "U";


  // Navigation items
  const navigationItems = [
    {
      name: "Dashboard",
      icon: Home,
      path: "/dashboard",
    },
    {
      name: "Medical Records",
      icon: FileText,
      path: "/medical-records",
    },
    {
      name: "Medications",
      icon: Pill,
      path: "/medicines",
    },
    {
      name: "Appointments",
      icon: CalendarDays,
      path: "/appointments",
    },
    {
      name: "AI Health Insights",
      icon: Activity,
      path: null,
    },
    {
      name: "Emergency Profile",
      icon: ShieldAlert,
      path: "/emergency",
    },  
    {
      name: "My Profile",
      icon: UserRound,
      path: null,
    },
  ];


  // Overview cards
  const overviewCards = [
    {
      label: "Medical Reports",
      value: dashboard?.overview.total_medical_records,
      subtitle: "Total",
      icon: FileText,
      color: "bg-blue-50 text-blue-600",
    },
    {
      label: "Medications",
      value: dashboard?.overview.active_medicines,
      subtitle: "Active",
      icon: Pill,
      color: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Appointments",
      value: dashboard?.overview.upcoming_appointments,
      subtitle: "Upcoming",
      icon: CalendarDays,
      color: "bg-purple-50 text-purple-600",
    },
    {
      label: "AI Report Summaries",
      value: dashboard?.overview.ai_report_summaries,
      subtitle: "Saved",
      icon: Activity,
      color: "bg-amber-50 text-amber-600",
    },
  ];


  const progress = dashboard?.medication_progress;


  return (
    <div className="min-h-screen bg-slate-50">

      {/* Sidebar */}
      <aside className="fixed left-0 top-0 hidden h-screen w-64 border-r border-slate-200 bg-white lg:flex lg:flex-col">

        {/* Logo */}
        <div className="flex h-20 items-center border-b border-slate-100 px-6">
          <div className="flex items-center gap-3">

            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
              <HeartPulse size={22} />
            </div>

            <div>
              <h1 className="text-lg font-bold text-slate-900">
                MedVault
              </h1>

              <p className="text-xs text-slate-400">
                AI Health Platform
              </p>
            </div>

          </div>
        </div>


        {/* Navigation */}
        <nav className="flex-1 space-y-2 p-4">

          {navigationItems.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.name}
                disabled={!item.path}
                onClick={() => {
                  if (item.path) navigate(item.path);
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 transition ${
                  item.path === "/dashboard"
                    ? "bg-blue-50 font-medium text-blue-600"
                    : "text-slate-600 hover:bg-slate-50"
                } disabled:cursor-not-allowed disabled:opacity-50`}
              >
                <Icon size={20} />

                {item.name}
              </button>
            );
          })}

        </nav>


        {/* Logout */}
        <div className="border-t border-slate-100 p-4">

          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-slate-600 transition hover:bg-red-50 hover:text-red-600"
          >
            <LogOut size={20} />
            Logout
          </button>

        </div>

      </aside>


      {/* Main Content */}
      <main className="lg:ml-64">

        {/* Header */}
        <header className="flex h-20 items-center justify-between border-b border-slate-200 bg-white px-6 lg:px-10">

          <div>
            <p className="text-sm text-slate-500">
              Patient Dashboard
            </p>

            <h2 className="font-semibold text-slate-900">
              My Health
            </h2>
          </div>


          <div className="flex items-center gap-3">

            <button
              onClick={handleRefresh}
              disabled={loading}
              title="Refresh dashboard"
              aria-label="Refresh dashboard"
              className="rounded-xl border border-slate-200 p-2.5 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                size={18}
                className={loading ? "animate-spin" : ""}
              />
            </button>

            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 font-semibold text-blue-600">
              {initials}
            </div>

            <button
              onClick={handleLogout}
              aria-label="Logout"
              className="rounded-xl p-2 text-red-600 hover:bg-red-50 lg:hidden"
            >
              <LogOut size={20} />
            </button>

          </div>

        </header>


        {/* Mobile Navigation */}
        <div className="flex gap-2 overflow-x-auto border-b border-slate-200 bg-white p-3 lg:hidden">

          <button
            onClick={() => navigate("/dashboard")}
            className="rounded-lg bg-blue-50 px-4 py-2 text-sm font-medium text-blue-600"
          >
            Dashboard
          </button>

          <button
            onClick={() => navigate("/medical-records")}
            className="whitespace-nowrap rounded-lg px-4 py-2 text-sm text-slate-600"
          >
            Medical Records
          </button>

          <button
            onClick={() => navigate("/medicines")}
            className="rounded-lg px-4 py-2 text-sm text-slate-600"
          >
            Medicines
          </button>
          
          <button
            onClick={() => navigate("/appointments")}
            className="whitespace-nowrap rounded-lg px-4 py-2 text-sm text-slate-600"
          >
             Appointments
          </button>
        </div>

          <button
  onClick={() => navigate("/emergency")}
  className="whitespace-nowrap rounded-lg px-4 py-2 text-sm text-slate-600"
>
  Emergency
</button>


        {/* Dashboard Content */}
        <div className="mx-auto max-w-7xl p-6 lg:p-10">


          {/* Loading */}
          {loading && (
            <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4">

              <RefreshCw
                size={36}
                className="animate-spin text-blue-600"
              />

              <p className="text-slate-500">
                Loading your health dashboard...
              </p>

            </div>
          )}


          {/* Error */}
          {!loading && error && (
            <div
              role="alert"
              className="rounded-2xl border border-red-200 bg-red-50 p-6"
            >

              <AlertCircle
                size={28}
                className="text-red-600"
              />

              <h2 className="mt-3 font-semibold text-red-700">
                Unable to load dashboard
              </h2>

              <p className="mt-2 text-sm text-red-600">
                {error}
              </p>

              <button
                onClick={handleRefresh}
                className="mt-4 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white"
              >
                Try Again
              </button>

            </div>
          )}


          {!loading && !error && dashboard && (

            <>

              {/* Welcome Section */}
              <section>

                <h1 className="text-3xl font-bold tracking-tight text-slate-900 lg:text-4xl">
                  Welcome back, {dashboard.user.full_name}
                </h1>

                <p className="mt-2 text-slate-500">
                  Here's an overview of your health records and upcoming activities.
                </p>

                <p className="mt-2 text-sm font-medium text-blue-600">
                  {formatDate(dashboard.date)}
                </p>

              </section>


              {/* Overview Cards */}
              <section className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">

                {overviewCards.map((card) => {
                  const Icon = card.icon;

                  return (
                    <div
                      key={card.label}
                      className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100"
                    >

                      <div className="flex items-center justify-between">

                        <div className={`rounded-xl p-3 ${card.color}`}>
                          <Icon size={22} />
                        </div>

                        <span className="text-sm text-slate-400">
                          {card.subtitle}
                        </span>

                      </div>

                      <p className="mt-5 text-sm text-slate-500">
                        {card.label}
                      </p>

                      <p className="mt-1 text-3xl font-bold text-slate-900">
                        {card.value ?? 0}
                      </p>

                    </div>
                  );
                })}

              </section>


              {/* Medication Progress */}
              {progress && (
                <section className="mt-8 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">

                  <div className="flex items-center justify-between">

                    <div>
                      <h2 className="text-lg font-semibold text-slate-900">
                        Today's Medication Progress
                      </h2>

                      <p className="mt-1 text-sm text-slate-500">
                        Track your scheduled medicine doses
                      </p>
                    </div>

                    <Activity
                      size={24}
                      className="text-emerald-600"
                    />

                  </div>


                  <div className="mt-6 flex items-end justify-between">

                    <div>
                      <p className="text-4xl font-bold text-emerald-600">
                        {progress.total_doses > 0
                          ? `${progress.completion_percentage}%`
                          : "—"}
                      </p>

                      <p className="mt-1 text-sm text-slate-500">
                        {progress.taken} of {progress.total_doses} doses taken
                      </p>
                    </div>

                  </div>


                  {/* Progress Bar */}
                  <div className="mt-5 h-3 overflow-hidden rounded-full bg-slate-100">

                    <div
                      role="progressbar"
                      aria-label="Medication completion"
                      aria-valuenow={progress.completion_percentage}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                      style={{
                        width: `${progress.completion_percentage}%`,
                      }}
                    />

                  </div>


                  {/* Progress Statistics */}
                  <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">

                    {[
                      {
                        label: "Total",
                        value: progress.total_doses,
                        color: "bg-slate-50 text-slate-700",
                      },
                      {
                        label: "Taken",
                        value: progress.taken,
                        color: "bg-emerald-50 text-emerald-700",
                      },
                      {
                        label: "Upcoming",
                        value: progress.upcoming,
                        color: "bg-blue-50 text-blue-700",
                      },
                      {
                        label: "Due",
                        value: progress.due,
                        color: "bg-amber-50 text-amber-700",
                      },
                      {
                        label: "Overdue",
                        value: progress.overdue,
                        color: "bg-orange-50 text-orange-700",
                      },
                      {
                        label: "Missed",
                        value: progress.missed,
                        color: "bg-red-50 text-red-700",
                      },
                    ].map((item) => (

                      <div
                        key={item.label}
                        className={`rounded-xl p-4 text-center ${item.color}`}
                      >
                        <p className="text-2xl font-bold">
                          {item.value}
                        </p>

                        <p className="mt-1 text-xs font-medium">
                          {item.label}
                        </p>
                      </div>

                    ))}

                  </div>

                </section>
              )}


              {/* Records and Appointments */}
              <section className="mt-8 grid gap-6 xl:grid-cols-3">


                {/* Recent Medical Records */}
                <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100 xl:col-span-2">

                  <div className="flex items-center justify-between">

                    <div>
                      <h2 className="text-lg font-semibold text-slate-900">
                        Recent Medical Records
                      </h2>

                      <p className="mt-1 text-sm text-slate-500">
                        Your latest health documents
                      </p>
                    </div>

                    <button
                      onClick={() => navigate("/medical-records")}
                      className="text-sm font-semibold text-blue-600 hover:text-blue-700"
                    >
                      View all
                    </button>

                  </div>


                  <div className="mt-6 space-y-4">

                    {dashboard.recent_medical_records.length === 0 ? (

                      <div className="rounded-xl bg-slate-50 px-4 py-8 text-center">

                        <FileText
                          size={36}
                          className="mx-auto text-slate-300"
                        />

                        <p className="mt-3 font-medium text-slate-700">
                          No medical records yet
                        </p>

                        <p className="mt-1 text-sm text-slate-500">
                          Add your first medical record.
                        </p>

                        <button
                          onClick={() => navigate("/medical-records")}
                          className="mt-4 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white"
                        >
                          Add Medical Record
                        </button>

                      </div>

                    ) : (

                      dashboard.recent_medical_records.map((record) => (

                        <div
                          key={record.id}
                          className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-4"
                        >

                          <div className="flex min-w-0 items-center gap-4">

                            <div className="shrink-0 rounded-xl bg-blue-100 p-3 text-blue-600">
                              <FileText size={20} />
                            </div>

                            <div className="min-w-0">

                              <p className="truncate font-medium text-slate-900">
                                {record.title}
                              </p>

                              <p className="text-sm text-slate-500">
                                {record.record_type} · {formatDate(record.record_date)}
                              </p>

                              <p className="mt-1 text-xs text-slate-400">
                                {record.has_file
                                  ? "Document attached"
                                  : "No document attached"}
                              </p>

                            </div>

                          </div>

                          <span className="shrink-0 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-600">
                            {record.status}
                          </span>

                        </div>

                      ))

                    )}

                  </div>

                </div>


                {/* Upcoming Appointments */}
                <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">

                  <div className="flex items-center justify-between gap-3">

  <h2 className="text-lg font-semibold text-slate-900">
    Upcoming Appointments
  </h2>

  <button
    onClick={() => navigate("/appointments")}
    className="shrink-0 text-sm font-semibold text-blue-600 hover:text-blue-700"
  >
    View all
  </button>

</div>

                  <p className="mt-1 text-sm text-slate-500">
                    Your next scheduled visits
                  </p>


                  <div className="mt-6 space-y-4">

                    {dashboard.upcoming_appointments.length === 0 ? (

                      <div className="rounded-xl bg-slate-50 p-6 text-center">

                        <CalendarDays
                          size={32}
                          className="mx-auto text-slate-300"
                        />

                        <p className="mt-3 text-sm font-medium text-slate-600">
                          No upcoming appointments
                        </p>

                      </div>

                    ) : (

                      dashboard.upcoming_appointments.map((appointment) => (

                        <div
                          key={appointment.id}
                          className="rounded-xl border border-slate-100 p-4"
                        >

                          <div className="flex items-start gap-3">

                            <div className="rounded-lg bg-purple-50 p-2 text-purple-600">
                              <CalendarDays size={18} />
                            </div>

                            <div>

                              <p className="font-medium text-slate-900">
                                {appointment.doctor_name}
                              </p>

                              <p className="text-sm text-slate-500">
                                {appointment.specialization}
                              </p>

                              <p className="mt-1 text-xs text-slate-500">
                                {appointment.hospital_name}
                              </p>

                              <p className="mt-2 text-sm font-medium text-blue-600">
                                {formatDate(appointment.appointment_date)}
                              </p>

                              <p className="text-sm text-slate-500">
                                {formatTime(appointment.appointment_time)}
                              </p>

                            </div>

                          </div>

                        </div>

                      ))

                    )}

                  </div>

                </div>

              </section>


              {/* Medicine Reminders and Emergency */}
              <section className="mt-6 grid gap-6 md:grid-cols-2">


                {/* Medicine Reminders */}
                <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">

                  <div className="flex items-center justify-between">

                    <div>
                      <h2 className="text-lg font-semibold text-slate-900">
                        Today's Medicine Reminders
                      </h2>

                      <p className="mt-1 text-sm text-slate-500">
                        Your scheduled doses for today
                      </p>
                    </div>

                    <Pill
                      size={22}
                      className="text-emerald-500"
                    />

                  </div>


                  <div className="mt-6 space-y-3">

                    {dashboard.medicine_reminders.length === 0 ? (

                      <div className="rounded-xl bg-slate-50 p-6 text-center">

                        <Pill
                          size={32}
                          className="mx-auto text-slate-300"
                        />

                        <p className="mt-3 text-sm text-slate-500">
                          No medicines scheduled today.
                        </p>

                      </div>

                    ) : (

                      dashboard.medicine_reminders.map((reminder) => (

                        <div
                          key={`${reminder.medicine_id}-${reminder.dose_date}-${reminder.dose_time}`}
                          className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-4"
                        >

                          <div className="flex items-center gap-3">

                            {reminder.reminder_status === "Taken" ? (

                              <CheckCircle
                                size={22}
                                className="shrink-0 text-emerald-500"
                              />

                            ) : (

                              <Clock
                                size={22}
                                className="shrink-0 text-blue-500"
                              />

                            )}

                            <div>

                              <p className="font-medium text-slate-900">
                                {reminder.medicine_name}
                              </p>

                              <p className="text-sm text-slate-500">
                                {reminder.dosage}
                              </p>

                              <p className="mt-1 text-xs font-medium text-slate-600">
                                {formatTime(reminder.dose_time)}
                              </p>

                            </div>

                          </div>


                          <span
                            className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${getStatusColor(
                              reminder.reminder_status
                            )}`}
                          >
                            {reminder.reminder_status}
                          </span>

                        </div>

                      ))

                    )}

                  </div>


                  <button
                    onClick={() => navigate("/medicines")}
                    className="mt-5 w-full rounded-xl border border-slate-200 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    Manage Medications
                  </button>

                </div>


                {/* Emergency Access */}
                <div className="rounded-2xl bg-gradient-to-br from-red-500 to-rose-600 p-6 text-white shadow-sm">

                  <div className="flex items-center gap-3">

                    <div className="rounded-xl bg-white/20 p-3">
                      <ShieldAlert size={24} />
                    </div>

                    <div>
                      <h2 className="text-lg font-semibold">
                        Emergency Access
                      </h2>

                      <p className="text-sm text-red-100">
                        Emergency medical information
                      </p>
                    </div>

                  </div>


                  <p className="mt-6 text-sm leading-6 text-red-50">
                    Share selected medical information using an
                    emergency QR code when sharing is enabled.
                    Anyone with an active link can view the shared
                    information.
                  </p>


                  <div className="mt-6 space-y-4 rounded-xl bg-white/15 p-5">

                    <div className="flex items-center justify-between">

                      <span className="text-sm text-red-50">
                        Emergency Profile
                      </span>

                      <span className="text-sm font-semibold">
                        {dashboard.emergency_profile.profile_created
                          ? "Created"
                          : "Not created"}
                      </span>

                    </div>


                    <div className="flex items-center justify-between">

                      <span className="text-sm text-red-50">
                        QR Sharing
                      </span>

                      <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold">
                        {dashboard.emergency_profile.sharing_enabled
                          ? "Enabled"
                          : "Disabled"}
                      </span>

                    </div>

                  </div>


                  <button
  onClick={() => navigate("/emergency")}
  className="mt-5 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-red-600 transition hover:bg-red-50"
>
  Manage Emergency Profile
</button>

                  

                </div>

              </section>

            </>

          )}

        </div>

      </main>

    </div>
  );
}

export default DashboardPage;
