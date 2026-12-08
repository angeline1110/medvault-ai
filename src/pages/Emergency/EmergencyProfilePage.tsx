import {
  useCallback,
  useEffect,
  useState,
} from "react";

import type { FormEvent } from "react";

import {
  ArrowLeft,
  ShieldAlert,
  ShieldCheck,
  QrCode,
  Download,
  RefreshCw,
  AlertCircle,
  CheckCircle,
  Copy,
  ExternalLink,
  Trash2,
  Save,
  Phone,
  HeartPulse,
  Lock,
} from "lucide-react";

import { useNavigate } from "react-router-dom";

import {
  getEmergencyProfile,
  saveEmergencyProfile,
  updateEmergencySharing,
  getEmergencyQR,
  regenerateEmergencyQR,
  deleteEmergencyProfile,
} from "../../services/emergencyService";

import { ApiError } from "../../services/api";
import { logout } from "../../services/authService";

import type {
  BloodGroup,
  EmergencyProfile,
  EmergencyProfileRequest,
} from "../../types/emergency";


const bloodGroups: BloodGroup[] = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
  "Unknown",
];


const emptyForm: EmergencyProfileRequest = {
  blood_group: null,
  allergies: null,
  medical_conditions: null,
  current_medications: null,
  emergency_contact_name: null,
  emergency_contact_phone: null,
  emergency_contact_relation: null,
  additional_notes: null,
};


const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100";


function profileToForm(
  profile: EmergencyProfile
): EmergencyProfileRequest {
  return {
    blood_group: profile.blood_group,
    allergies: profile.allergies,
    medical_conditions: profile.medical_conditions,
    current_medications: profile.current_medications,
    emergency_contact_name:
      profile.emergency_contact_name,
    emergency_contact_phone:
      profile.emergency_contact_phone,
    emergency_contact_relation:
      profile.emergency_contact_relation,
    additional_notes: profile.additional_notes,
  };
}


function EmergencyProfilePage() {
  const navigate = useNavigate();

  const [profile, setProfile] =
    useState<EmergencyProfile | null>(null);

  const [form, setForm] =
    useState<EmergencyProfileRequest>({
      ...emptyForm,
    });

  const [loading, setLoading] =
    useState(true);

  const [loadFailed, setLoadFailed] =
    useState(false);

  const [busy, setBusy] =
    useState<string | null>(null);

  const [error, setError] =
    useState("");

  const [success, setSuccess] =
    useState("");

  const [qrUrl, setQrUrl] =
    useState("");

  const [qrLoading, setQrLoading] =
    useState(false);

  const [qrError, setQrError] =
    useState("");

  const [qrRefresh, setQrRefresh] =
    useState(0);

  const [consent, setConsent] =
    useState(false);


  const dirty =
    JSON.stringify(form) !==
    JSON.stringify(
      profile
        ? profileToForm(profile)
        : emptyForm
    );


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


  // Load profile

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setLoadFailed(false);
    setError("");

    try {
      const data =
        await getEmergencyProfile();

      setProfile(data);
      setForm(profileToForm(data));

    } catch (err) {
      if (
        err instanceof ApiError &&
        err.status === 404
      ) {
        setProfile(null);
        setForm({ ...emptyForm });

      } else {
        setLoadFailed(true);
        handleError(err);
      }

    } finally {
      setLoading(false);
    }
  }, [handleError]);


  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);


  // Load QR image

  const sharingEnabled =
    profile?.is_enabled ?? false;

  const publicUrl =
    profile?.public_url ?? null;


  useEffect(() => {
    let cancelled = false;
    let objectUrl = "";

    setQrUrl("");
    setQrError("");
    setQrLoading(false);

    if (!sharingEnabled || !publicUrl) {
      return;
    }

    setQrLoading(true);

    getEmergencyQR()
      .then((blob) => {
        if (cancelled) return;

        objectUrl =
          URL.createObjectURL(blob);

        setQrUrl(objectUrl);
      })
      .catch((err) => {
        if (cancelled) return;

        setQrError(
          "Unable to load the QR code."
        );

        handleError(err);
      })
      .finally(() => {
        if (!cancelled) {
          setQrLoading(false);
        }
      });

    return () => {
      cancelled = true;

      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [
    sharingEnabled,
    publicUrl,
    qrRefresh,
    handleError,
  ]);


  // Update form fields

  function updateField<
    K extends keyof EmergencyProfileRequest
  >(
    field: K,
    value: EmergencyProfileRequest[K]
  ) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  }


  // Save profile

  const handleSave = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (busy || loadFailed) return;

    setError("");
    setSuccess("");

    if (
      profile?.is_enabled &&
      !window.confirm(
        "Your emergency sharing is enabled. Saving these changes will update the information visible to anyone with your active QR link. Continue?"
      )
    ) {
      return;
    }

    const phone =
      form.emergency_contact_phone?.trim();

    if (
      phone &&
      (
        !/^\+?[0-9 ()-]+$/.test(phone) ||
        phone.replace(/\D/g, "").length < 7 ||
        phone.replace(/\D/g, "").length > 15
      )
    ) {
      setError(
        "Please enter a valid emergency contact phone number."
      );

      return;
    }

    const payload: EmergencyProfileRequest = {
      blood_group: form.blood_group,

      allergies:
        form.allergies?.trim() || null,

      medical_conditions:
        form.medical_conditions?.trim() || null,

      current_medications:
        form.current_medications?.trim() || null,

      emergency_contact_name:
        form.emergency_contact_name?.trim() || null,

      emergency_contact_phone:
        phone || null,

      emergency_contact_relation:
        form.emergency_contact_relation?.trim() || null,

      additional_notes:
        form.additional_notes?.trim() || null,
    };

    setBusy("save");

    try {
      const data =
        await saveEmergencyProfile(payload);

      setProfile(data);
      setForm(profileToForm(data));

      setSuccess(
        "Emergency profile saved successfully."
      );

    } catch (err) {
      handleError(err);

    } finally {
      setBusy(null);
    }
  };


  // Enable or disable sharing

  const handleSharing = async (
    enabled: boolean
  ) => {
    if (!profile || busy) return;

    setError("");
    setSuccess("");

    if (enabled && dirty) {
      setError(
        "Save your profile changes before enabling sharing."
      );

      return;
    }

    if (enabled && !consent) {
      setError(
        "Please confirm that you understand the sharing permissions."
      );

      return;
    }

    if (
      !enabled &&
      !window.confirm(
        "Disable emergency sharing? All previously generated QR links will stop working."
      )
    ) {
      return;
    }

    setBusy("sharing");

    try {
      const data =
        await updateEmergencySharing(enabled);

      setProfile((current) =>
        current
          ? {
              ...current,
              is_enabled: data.is_enabled,
              public_url: data.public_url,
            }
          : current
      );

      setConsent(false);
      setSuccess(data.message);

    } catch (err) {
      handleError(err);

    } finally {
      setBusy(null);
    }
  };


  // Regenerate QR

  const handleRegenerate = async () => {
    if (!profile?.is_enabled || busy) return;

    if (
      !window.confirm(
        "Generate a new emergency QR code? The previous QR code and public link will stop working."
      )
    ) {
      return;
    }

    setBusy("regenerate");
    setError("");
    setSuccess("");

    try {
      const data =
        await regenerateEmergencyQR();

      setProfile((current) =>
        current
          ? {
              ...current,
              public_url: data.public_url,
            }
          : current
      );

      setQrRefresh(
        (current) => current + 1
      );

      setSuccess(
        "New QR code generated. Previous link revoked."
      );

    } catch (err) {
      handleError(err);

    } finally {
      setBusy(null);
    }
  };


  // Copy public link

  const handleCopy = async () => {
    if (!publicUrl || busy) return;

    try {
      await navigator.clipboard.writeText(
        publicUrl
      );

      setSuccess(
        "Emergency link copied."
      );

    } catch {
      setError(
        "Unable to copy automatically. Select and copy the link manually."
      );
    }
  };


  // Download QR

  const handleDownload = () => {
    if (!qrUrl || busy || !sharingEnabled) {
      return;
    }

    const link =
      document.createElement("a");

    link.href = qrUrl;
    link.download =
      "MedVaultAI-Emergency-QR.png";

    document.body.appendChild(link);
    link.click();
    link.remove();
  };


  // Delete profile

  const handleDelete = async () => {
    if (!profile || busy) return;

    if (
      !window.confirm(
        "Permanently delete your emergency profile? All emergency information and QR links will be removed."
      )
    ) {
      return;
    }

    setBusy("delete");
    setError("");
    setSuccess("");

    try {
      await deleteEmergencyProfile();

      setProfile(null);
      setForm({ ...emptyForm });
      setConsent(false);
      setQrUrl("");

      setSuccess(
        "Emergency profile deleted successfully."
      );

    } catch (err) {
      handleError(err);

    } finally {
      setBusy(null);
    }
  };


  return (
    <div className="min-h-screen bg-slate-50">

      {/* Header */}

      <header className="border-b border-slate-200 bg-white">

        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-6">

          <div className="flex items-center gap-4">

            <button
              type="button"
              onClick={() => {
                if (
                  !dirty ||
                  window.confirm(
                    "Leave without saving your changes?"
                  )
                ) {
                  navigate("/dashboard");
                }
              }}
              aria-label="Back to dashboard"
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100"
            >
              <ArrowLeft size={20} />
            </button>

            <div className="rounded-xl bg-red-50 p-3 text-red-600">
              <ShieldAlert size={24} />
            </div>

            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                Emergency Profile
              </h1>

              <p className="text-sm text-slate-500">
                Manage emergency medical information
              </p>
            </div>

          </div>

          <button
            type="button"
            disabled={loading || busy !== null}
            onClick={() => {
              if (
                !dirty ||
                window.confirm(
                  "Discard unsaved changes and refresh?"
                )
              ) {
                void loadProfile();
              }
            }}
            aria-label="Refresh profile"
            className="rounded-xl border border-slate-200 p-3 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              size={18}
              className={
                loading ? "animate-spin" : ""
              }
            />
          </button>

        </div>
      </header>


      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">

        {/* Messages */}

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
            >
              Dismiss
            </button>
          </div>
        )}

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
            >
              Dismiss
            </button>
          </div>
        )}


        {/* Privacy notice */}

        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-blue-100 bg-blue-50 p-5 text-blue-800">

          <Lock
            size={22}
            className="shrink-0"
          />

          <div>
            <h2 className="font-semibold">
              You control your emergency information
            </h2>

            <p className="mt-1 text-sm leading-relaxed">
              Your profile remains private until you
              enable emergency sharing. Anyone with an
              active QR link can view your account name
              and all the emergency information entered
              below without logging in.
            </p>
          </div>
        </div>


        {loading ? (

          <div className="flex flex-col items-center gap-4 rounded-2xl bg-white p-16">

            <RefreshCw
              size={32}
              className="animate-spin text-blue-600"
            />

            <p className="text-sm text-slate-500">
              Loading emergency profile...
            </p>

          </div>

        ) : loadFailed ? (

          <div className="rounded-2xl bg-white p-12 text-center">

            <AlertCircle
              size={36}
              className="mx-auto text-red-500"
            />

            <p className="mt-4 text-slate-600">
              Unable to load your profile.
            </p>

            <button
              type="button"
              onClick={() => void loadProfile()}
              className="mt-4 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white"
            >
              Try again
            </button>

          </div>

        ) : (

          <div className="grid items-start gap-6 lg:grid-cols-3">

            {/* Profile form */}

            <form
              onSubmit={handleSave}
              className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100 lg:col-span-2"
            >

              <div className="flex flex-wrap items-center justify-between gap-3">

                <div className="flex items-center gap-3">

                  <HeartPulse
                    size={24}
                    className="text-red-500"
                  />

                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">
                      Medical Information
                    </h2>

                    <p className="text-sm text-slate-500">
                      Information useful during emergencies
                    </p>
                  </div>

                </div>

                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    profile
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {profile
                    ? "Profile created"
                    : "Not created"}
                </span>

              </div>


              <fieldset
                disabled={busy !== null}
                className="mt-6 space-y-5"
              >

                {/* Blood group */}

                <label className="block">

                  <span className="mb-2 block text-sm font-medium text-slate-700">
                    Blood group
                  </span>

                  <select
                    value={form.blood_group || ""}
                    onChange={(event) =>
                      updateField(
                        "blood_group",
                        event.target.value
                          ? event.target.value as BloodGroup
                          : null
                      )
                    }
                    className={inputClass}
                  >
                    <option value="">
                      Select blood group
                    </option>

                    {bloodGroups.map((group) => (
                      <option
                        key={group}
                        value={group}
                      >
                        {group}
                      </option>
                    ))}

                  </select>

                  <p className="mt-1 text-xs text-slate-500">
                    Select Unknown if you are unsure.
                  </p>

                </label>


                {/* Allergies */}

                <label className="block">

                  <span className="mb-2 block text-sm font-medium text-slate-700">
                    Allergies
                  </span>

                  <textarea
                    rows={3}
                    value={form.allergies || ""}
                    onChange={(event) =>
                      updateField(
                        "allergies",
                        event.target.value
                      )
                    }
                    placeholder="Known medication, food or other allergies"
                    className={inputClass}
                  />

                </label>


                {/* Conditions */}

                <label className="block">

                  <span className="mb-2 block text-sm font-medium text-slate-700">
                    Medical conditions
                  </span>

                  <textarea
                    rows={3}
                    value={form.medical_conditions || ""}
                    onChange={(event) =>
                      updateField(
                        "medical_conditions",
                        event.target.value
                      )
                    }
                    placeholder="Known medical conditions relevant to emergency care"
                    className={inputClass}
                  />

                </label>


                {/* Medications */}

                <label className="block">

                  <span className="mb-2 block text-sm font-medium text-slate-700">
                    Current medications
                  </span>

                  <textarea
                    rows={3}
                    value={form.current_medications || ""}
                    onChange={(event) =>
                      updateField(
                        "current_medications",
                        event.target.value
                      )
                    }
                    placeholder="Current prescribed medications and dosages"
                    className={inputClass}
                  />

                </label>


                {/* Emergency contact */}

                <div className="border-t border-slate-100 pt-6">

                  <div className="flex items-center gap-2">

                    <Phone
                      size={20}
                      className="text-blue-600"
                    />

                    <h3 className="font-semibold text-slate-900">
                      Emergency Contact
                    </h3>

                  </div>

                  <p className="mt-2 text-xs text-slate-500">
                    Only enter contact information you have
                    permission to share.
                  </p>

                  <div className="mt-4 grid gap-5 md:grid-cols-2">

                    <label className="block">

                      <span className="mb-2 block text-sm font-medium text-slate-700">
                        Contact name
                      </span>

                      <input
                        type="text"
                        value={form.emergency_contact_name || ""}
                        onChange={(event) =>
                          updateField(
                            "emergency_contact_name",
                            event.target.value
                          )
                        }
                        placeholder="Full name"
                        className={inputClass}
                      />

                    </label>

                    <label className="block">

                      <span className="mb-2 block text-sm font-medium text-slate-700">
                        Phone number
                      </span>

                      <input
                        type="tel"
                        value={form.emergency_contact_phone || ""}
                        onChange={(event) =>
                          updateField(
                            "emergency_contact_phone",
                            event.target.value
                          )
                        }
                        placeholder="Include country code"
                        className={inputClass}
                      />

                    </label>

                    <label className="block md:col-span-2">

                      <span className="mb-2 block text-sm font-medium text-slate-700">
                        Relationship
                      </span>

                      <input
                        type="text"
                        value={form.emergency_contact_relation || ""}
                        onChange={(event) =>
                          updateField(
                            "emergency_contact_relation",
                            event.target.value
                          )
                        }
                        placeholder="Parent, sibling, spouse, friend..."
                        className={inputClass}
                      />

                    </label>

                  </div>
                </div>


                {/* Additional notes */}

                <label className="block">

                  <span className="mb-2 block text-sm font-medium text-slate-700">
                    Additional emergency notes
                  </span>

                  <textarea
                    rows={3}
                    value={form.additional_notes || ""}
                    onChange={(event) =>
                      updateField(
                        "additional_notes",
                        event.target.value
                      )
                    }
                    placeholder="Other important emergency information"
                    className={inputClass}
                  />

                </label>

              </fieldset>


              <p className="mt-4 text-xs text-slate-500">
                Leave unknown information blank. Empty fields
                will be displayed as not provided, rather
                than assumed to mean none.
              </p>


              <div className="mt-6 flex flex-wrap items-center gap-3">

                <button
                  type="submit"
                  disabled={busy !== null}
                  className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {busy === "save" ? (
                    <RefreshCw
                      size={17}
                      className="animate-spin"
                    />
                  ) : (
                    <Save size={17} />
                  )}

                  {busy === "save"
                    ? "Saving..."
                    : "Save Emergency Profile"}
                </button>

                {dirty && (
                  <span className="text-xs font-medium text-amber-600">
                    Unsaved changes
                  </span>
                )}

              </div>
            </form>


            {/* Right side */}

            <div className="space-y-6">

              {/* Sharing controls */}

              <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">

                <div className="flex items-center gap-3">

                  <ShieldCheck
                    size={24}
                    className="text-blue-600"
                  />

                  <h2 className="font-semibold text-slate-900">
                    Emergency Sharing
                  </h2>

                </div>


                <div className="mt-5 flex items-center justify-between">

                  <div>
                    <p className="text-sm font-medium text-slate-700">
                      Public access
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      {sharingEnabled
                        ? "Sharing enabled"
                        : "Sharing disabled"}
                    </p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-label="Emergency sharing"
                    aria-checked={sharingEnabled}
                    disabled={
                      !profile ||
                      busy !== null ||
                      (!sharingEnabled &&
                        (!consent || dirty))
                    }
                    onClick={() =>
                      void handleSharing(
                        !sharingEnabled
                      )
                    }
                    className={`relative h-7 w-12 rounded-full transition disabled:opacity-50 ${
                      sharingEnabled
                        ? "bg-blue-600"
                        : "bg-slate-300"
                    }`}
                  >
                    <span
                      className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                        sharingEnabled
                          ? "translate-x-6"
                          : "translate-x-1"
                      } left-0`}
                    />
                  </button>

                </div>


                {!profile ? (

                  <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-500">
                    Save your emergency profile first.
                  </p>

                ) : !sharingEnabled ? (

                  <label className="mt-5 flex items-start gap-3 rounded-xl bg-amber-50 p-4 text-xs leading-relaxed text-amber-900">

                    <input
                      type="checkbox"
                      checked={consent}
                      disabled={busy !== null}
                      onChange={(event) =>
                        setConsent(
                          event.target.checked
                        )
                      }
                      className="mt-1 h-4 w-4 shrink-0 accent-blue-600"
                    />

                    <span>
                      I understand that anyone with the
                      active link can view my name and
                      saved emergency information.
                    </span>

                  </label>

                ) : (

                  <div className="mt-4 rounded-xl bg-emerald-50 p-3 text-xs leading-relaxed text-emerald-800">

                    Your emergency profile is accessible
                    through its active link. Disable
                    sharing at any time to revoke access.

                  </div>

                )}

              </section>


              {/* QR section */}

              <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">

                <div className="flex items-center gap-3">

                  <QrCode
                    size={24}
                    className="text-blue-600"
                  />

                  <h2 className="font-semibold text-slate-900">
                    Emergency QR Code
                  </h2>

                </div>


                {!sharingEnabled ? (

                  <div className="mt-5 rounded-xl bg-slate-50 p-8 text-center">

                    <QrCode
                      size={64}
                      className="mx-auto text-slate-300"
                    />

                    <p className="mt-4 text-sm font-medium text-slate-600">
                      QR code unavailable
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      Enable emergency sharing to generate
                      your QR code.
                    </p>

                  </div>

                ) : (

                  <>

                    <div className="mt-5 flex min-h-56 items-center justify-center rounded-xl border border-slate-100 bg-white p-4">

                      {qrLoading ? (

                        <RefreshCw
                          size={30}
                          className="animate-spin text-blue-600"
                        />

                      ) : qrError ? (

                        <div className="text-center">

                          <p className="text-sm text-red-600">
                            {qrError}
                          </p>

                          <button
                            type="button"
                            onClick={() =>
                              setQrRefresh(
                                (current) => current + 1
                              )
                            }
                            className="mt-3 text-sm font-semibold text-blue-600"
                          >
                            Retry
                          </button>

                        </div>

                      ) : qrUrl ? (

                        <img
                          src={qrUrl}
                          alt="Emergency medical profile QR code"
                          className="h-auto w-full max-w-60"
                        />

                      ) : null}

                    </div>


                    <p className="mt-3 text-center text-xs text-slate-500">
                      Scan to view emergency information.
                    </p>


                    <div className="mt-5 space-y-3">

                      <button
                        type="button"
                        disabled={!qrUrl || busy !== null}
                        onClick={handleDownload}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                      >
                        <Download size={17} />
                        Download QR Code
                      </button>

                      <button
                        type="button"
                        disabled={busy !== null}
                        onClick={() =>
                          void handleRegenerate()
                        }
                        className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      >
                        <RefreshCw
                          size={17}
                          className={
                            busy === "regenerate"
                              ? "animate-spin"
                              : ""
                          }
                        />

                        Regenerate QR
                      </button>

                    </div>


                    {publicUrl && (

                      <div className="mt-5 border-t border-slate-100 pt-5">

                        <p className="mb-2 text-xs font-medium text-slate-500">
                          Emergency public link
                        </p>

                        <input
                          readOnly
                          value={publicUrl}
                          aria-label="Emergency public link"
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600"
                          onFocus={(event) =>
                            event.target.select()
                          }
                        />

                        <div className="mt-3 flex flex-wrap gap-2">

                          <button
                            type="button"
                            disabled={busy !== null}
                            onClick={() =>
                              void handleCopy()
                            }
                            className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                          >
                            <Copy size={15} />
                            Copy link
                          </button>

                          <a
                            href={publicUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-600 hover:bg-blue-50"
                          >
                            <ExternalLink size={15} />
                            Preview
                          </a>

                        </div>

                        {/localhost|127\.0\.0\.1/.test(
                          publicUrl
                        ) && (

                          <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs leading-relaxed text-amber-800">
                            Local development link.
                            This QR code will not work on
                            another device until a reachable
                            public or network URL is configured.
                          </p>

                        )}

                      </div>

                    )}

                  </>

                )}

              </section>


              {/* Delete profile */}

              {profile && (

                <section className="rounded-2xl border border-red-100 bg-white p-6">

                  <h2 className="font-semibold text-red-700">
                    Delete Emergency Profile
                  </h2>

                  <p className="mt-2 text-xs leading-relaxed text-slate-500">
                    Permanently remove your emergency
                    information and revoke all QR links.
                  </p>

                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => void handleDelete()}
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 px-4 py-3 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                  >
                    <Trash2 size={17} />
                    Delete Profile
                  </button>

                </section>

              )}

            </div>
          </div>

        )}

      </main>
    </div>
  );
}

export default EmergencyProfilePage;