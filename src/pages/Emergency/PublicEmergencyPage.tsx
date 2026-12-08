import {
  useEffect,
  useState,
} from "react";

import {
  HeartPulse,
  ShieldAlert,
  Droplets,
  AlertTriangle,
  Phone,
  Pill,
  ClipboardList,
  UserRound,
  RefreshCw,
  AlertCircle,
} from "lucide-react";

import { useParams } from "react-router-dom";

import {
  getPublicEmergencyProfile,
} from "../../services/emergencyService";

import type {
  PublicEmergencyProfile,
} from "../../types/emergency";


function PublicEmergencyPage() {
  const { token } = useParams<{
    token: string;
  }>();

  const [profile, setProfile] =
    useState<PublicEmergencyProfile | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [refreshCount, setRefreshCount] =
    useState(0);


  // Prevent indexing and referrer sharing

  useEffect(() => {
    const previousTitle =
      document.title;

    document.title =
      "Emergency Medical Card | MedVaultAI";

    const robots =
      document.createElement("meta");

    robots.name = "robots";
    robots.content = "noindex, nofollow";

    const referrer =
      document.createElement("meta");

    referrer.name = "referrer";
    referrer.content = "no-referrer";

    document.head.appendChild(robots);
    document.head.appendChild(referrer);

    return () => {
      robots.remove();
      referrer.remove();

      document.title = previousTitle;
    };
  }, []);


  // Load public information

  useEffect(() => {
    const controller =
      new AbortController();

    setProfile(null);
    setLoading(true);
    setError("");

    if (!token) {
      setError(
        "Invalid emergency link."
      );

      setLoading(false);

      return;
    }

    getPublicEmergencyProfile(
      token,
      controller.signal
    )
      .then((data) => {
        if (!controller.signal.aborted) {
          setProfile(data);
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load emergency profile."
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [token, refreshCount]);


  // Recheck access when returning to the page

  useEffect(() => {
    const refreshOnReturn = () => {
      if (
        document.visibilityState === "visible"
      ) {
        setRefreshCount(
          (current) => current + 1
        );
      }
    };

    document.addEventListener(
      "visibilitychange",
      refreshOnReturn
    );

    return () => {
      document.removeEventListener(
        "visibilitychange",
        refreshOnReturn
      );
    };
  }, []);


  const phone =
    profile?.emergency_contact_phone
      ?.replace(/[ ()-]/g, "") || "";

  const validPhone =
    /^\+?\d{7,15}$/.test(phone);


  const informationSections = profile
    ? [
        {
          title: "Allergies",
          value: profile.allergies,
          icon: AlertTriangle,
          style:
            "border-red-200 bg-red-50 text-red-800",
        },
        {
          title: "Medical Conditions",
          value: profile.medical_conditions,
          icon: HeartPulse,
          style:
            "border-slate-200 bg-white text-slate-800",
        },
        {
          title: "Current Medications",
          value: profile.current_medications,
          icon: Pill,
          style:
            "border-slate-200 bg-white text-slate-800",
        },
        {
          title: "Additional Notes",
          value: profile.additional_notes,
          icon: ClipboardList,
          style:
            "border-slate-200 bg-white text-slate-800",
        },
      ]
    : [];


  return (
    <div className="min-h-screen bg-slate-100">

      {/* Emergency header */}

      <header className="bg-gradient-to-br from-red-600 to-rose-700 px-5 py-8 text-center text-white">

        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white/20">

          <ShieldAlert size={36} />

        </div>

        <h1 className="mt-4 text-2xl font-bold">
          Emergency Medical Card
        </h1>

        <p className="mt-2 text-sm text-red-100">
          MedVaultAI Emergency Access
        </p>

      </header>


      <main className="mx-auto max-w-xl px-4 py-6">

        {loading ? (

          <div className="rounded-2xl bg-white p-12 text-center shadow-sm">

            <RefreshCw
              size={32}
              className="mx-auto animate-spin text-red-600"
            />

            <p className="mt-4 text-sm text-slate-500">
              Loading emergency information...
            </p>

          </div>

        ) : error || !profile ? (

          <div className="rounded-2xl bg-white p-8 text-center shadow-sm">

            <AlertCircle
              size={42}
              className="mx-auto text-red-500"
            />

            <h2 className="mt-4 text-lg font-semibold text-slate-900">
              Emergency Profile Unavailable
            </h2>

            <p className="mt-3 text-sm leading-relaxed text-slate-500">
              {error ||
                "This emergency profile cannot be accessed."}
            </p>

            <button
              type="button"
              onClick={() =>
                setRefreshCount(
                  (current) => current + 1
                )
              }
              className="mt-5 rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white"
            >
              Try again
            </button>

            <p className="mt-5 text-xs text-slate-500">
              Do not delay emergency medical assistance
              while attempting to access this profile.
            </p>

          </div>

        ) : (

          <div className="space-y-5">

            {/* Patient identity */}

            <section className="rounded-2xl bg-white p-6 shadow-sm">

              <div className="flex items-center gap-4">

                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600">

                  <UserRound size={28} />

                </div>

                <div className="min-w-0">

                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Patient name
                  </p>

                  <h2 className="mt-1 break-words text-xl font-bold text-slate-900">
                    {profile.patient_name}
                  </h2>

                </div>

              </div>


              {/* Blood group */}

              <div className="mt-6 flex items-center justify-between rounded-xl bg-red-50 p-5">

                <div className="flex items-center gap-3">

                  <Droplets
                    size={26}
                    className="text-red-600"
                  />

                  <div>
                    <p className="font-semibold text-red-800">
                      Blood Group
                    </p>

                    <p className="text-xs text-red-600">
                      Self-reported
                    </p>
                  </div>

                </div>

                <p className="text-2xl font-bold text-red-700">
                  {profile.blood_group ||
                    "Unknown"}
                </p>

              </div>

            </section>


            {/* Medical information */}

            {informationSections.map((section) => {
              const Icon = section.icon;

              return (
                <section
                  key={section.title}
                  className={`rounded-2xl border p-5 shadow-sm ${section.style}`}
                >

                  <div className="flex items-center gap-3">

                    <Icon size={21} />

                    <h2 className="font-semibold">
                      {section.title}
                    </h2>

                  </div>

                  <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed">

                    {section.value?.trim() ||
                      "Not provided"}

                  </p>

                </section>
              );
            })}


            {/* Emergency contact */}

            <section className="rounded-2xl bg-white p-6 shadow-sm">

              <div className="flex items-center gap-3">

                <Phone
                  size={23}
                  className="text-blue-600"
                />

                <h2 className="font-semibold text-slate-900">
                  Emergency Contact
                </h2>

              </div>

              <p className="mt-4 break-words text-lg font-semibold text-slate-800">

                {profile.emergency_contact_name ||
                  "Not provided"}

              </p>

              <p className="mt-1 text-sm text-slate-500">

                {profile.emergency_contact_relation ||
                  "Relationship not provided"}

              </p>

              {profile.emergency_contact_phone && (

                <p className="mt-2 break-words text-sm text-slate-600">

                  {profile.emergency_contact_phone}

                </p>

              )}

              {validPhone && (

                <a
                  href={`tel:${phone}`}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-4 font-semibold text-white hover:bg-emerald-700"
                >
                  <Phone size={19} />
                  Call Emergency Contact
                </a>

              )}

            </section>


            {/* Refresh information */}

            <button
              type="button"
              onClick={() =>
                setRefreshCount(
                  (current) => current + 1
                )
              }
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-600"
            >
              <RefreshCw size={16} />
              Refresh Emergency Information
            </button>


            {/* Medical disclaimer */}

            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900">

              <div className="flex items-center gap-2 font-semibold">

                <AlertTriangle size={17} />

                Important Medical Notice

              </div>

              <p className="mt-2">
                {profile.disclaimer}
              </p>

              <p className="mt-2">
                Medical professionals should independently
                verify this information, including blood
                group and allergies, before treatment.
                Do not delay emergency assistance because
                information is missing.
              </p>

            </div>

          </div>

        )}

        <footer className="py-8 text-center">

          <p className="text-sm font-semibold text-slate-600">
            MedVaultAI
          </p>

          <p className="mt-1 text-xs text-slate-400">
            Emergency Medical Information System
          </p>

        </footer>

      </main>
    </div>
  );
}

export default PublicEmergencyPage;