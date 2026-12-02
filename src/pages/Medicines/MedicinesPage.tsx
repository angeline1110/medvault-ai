
import { useEffect, useState } from "react";
import { ArrowLeft, Bell, Clock, Plus, Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";

type Medicine = {
  id: number;
  name: string;
  dosage: string;
  frequency: string;
  time: string | null;
  start_date: string | null;
  end_date: string | null;
  status: string;
  user_id: number;
};

function MedicinesPage() {
  const navigate = useNavigate();

  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState("");
  const [dosage, setDosage] = useState("");
  const [frequency, setFrequency] = useState("Once daily");
  const [time, setTime] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const fetchMedicines = async () => {
    try {
      const response = await fetch(
        "http://127.0.0.1:8000/medicines/"
      );

      if (!response.ok) {
        throw new Error("Failed to fetch medicines");
      }

      const data = await response.json();
      setMedicines(data);
    } catch (error) {
      console.error("Error fetching medicines:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMedicines();
  }, []);

  const addMedicine = async () => {
    if (!name.trim() || !dosage.trim()) {
      alert("Please enter medicine name and dosage.");
      return;
    }

    if (startDate && endDate && endDate < startDate) {
      alert("End date cannot be before the start date.");
      return;
    }

    try {
      const response = await fetch(
        "http://127.0.0.1:8000/medicines/",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            name: name.trim(),
            dosage: dosage.trim(),
            frequency,
            time: time || null,
            start_date: startDate || null,
            end_date: endDate || null,
          }),
        }
      );

      if (!response.ok) {
        throw new Error("Failed to add medicine");
      }

      setName("");
      setDosage("");
      setFrequency("Once daily");
      setTime("");
      setStartDate("");
      setEndDate("");
      setShowForm(false);

      await fetchMedicines();
    } catch (error) {
      console.error("Error adding medicine:", error);
      alert("Unable to add medicine.");
    }
  };

  const deleteMedicine = async (id: number) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this medicine?"
    );

    if (!confirmed) {
      return;
    }

    try {
      const response = await fetch(
        `http://127.0.0.1:8000/medicines/${id}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        throw new Error("Failed to delete medicine");
      }

      setMedicines((current) =>
        current.filter((medicine) => medicine.id !== id)
      );
    } catch (error) {
      console.error("Error deleting medicine:", error);
      alert("Unable to delete medicine.");
    }
  };

  const scheduledMedicines = medicines.filter(
    (medicine) => medicine.time
  );

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate("/dashboard")}
              className="rounded-xl p-2 text-slate-600 transition hover:bg-slate-100"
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

          <button
            onClick={() => setShowForm(!showForm)}
            className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white transition hover:bg-blue-700"
          >
            <Plus size={18} />
            Add Medicine
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        {/* Summary */}
        <div className="grid gap-5 sm:grid-cols-3">
          <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Bell size={22} />
            </div>

            <p className="mt-4 text-sm text-slate-500">
              Active Medicines
            </p>

            <p className="mt-1 text-3xl font-bold text-slate-900">
              {medicines.length}
            </p>
          </div>

          <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Clock size={22} />
            </div>

            <p className="mt-4 text-sm text-slate-500">
              Today's Reminders
            </p>

            <p className="mt-1 text-3xl font-bold text-slate-900">
              {scheduledMedicines.length}
            </p>
          </div>

          <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
              <Bell size={22} />
            </div>

            <p className="mt-4 text-sm text-slate-500">
              Scheduled
            </p>

            <p className="mt-1 text-3xl font-bold text-slate-900">
              {scheduledMedicines.length}
            </p>
          </div>
        </div>

        {/* Add Medicine Form */}
        {showForm && (
          <div className="mt-8 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
            <h2 className="text-lg font-semibold text-slate-900">
              Add Medicine
            </h2>

            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <input
                type="text"
                placeholder="Medicine name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
              />

              <input
                type="text"
                placeholder="Dosage e.g. 500 mg"
                value={dosage}
                onChange={(e) => setDosage(e.target.value)}
                className="rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
              />

              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none focus:border-blue-500"
              >
                <option>Once daily</option>
                <option>Twice daily</option>
                <option>Three times daily</option>
                <option>Every morning</option>
                <option>Every night</option>
                <option>As needed</option>
              </select>

              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
              />

              <div>
                <label className="mb-1 block text-sm text-slate-500">
                  Start date
                </label>

                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm text-slate-500">
                  End date
                </label>

                <input
                  type="date"
                  value={endDate}
                  min={startDate || undefined}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="mt-5 flex gap-3">
              <button
                onClick={addMedicine}
                className="rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700"
              >
                Save Medicine
              </button>

              <button
                onClick={() => setShowForm(false)}
                className="rounded-xl border border-slate-200 px-5 py-3 font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Medicine List */}
        <div className="mt-8 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-100">
          <div className="border-b border-slate-100 px-6 py-5">
            <h2 className="font-semibold text-slate-900">
              Your Medicines
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Keep track of your current medications.
            </p>
          </div>

          {loading ? (
            <div className="px-6 py-12 text-center text-slate-500">
              Loading medicines...
            </div>
          ) : medicines.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <Bell
                size={40}
                className="mx-auto text-slate-300"
              />

              <p className="mt-4 font-medium text-slate-700">
                No medicines added
              </p>

              <p className="mt-1 text-sm text-slate-500">
                Add your first medicine to start tracking reminders.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {medicines.map((medicine) => (
                <div
                  key={medicine.id}
                  className="flex flex-col gap-4 px-6 py-5 transition hover:bg-slate-50 md:flex-row md:items-center md:justify-between"
                >
                  <div className="flex items-center gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                      <Bell size={22} />
                    </div>

                    <div>
                      <h3 className="font-semibold text-slate-900">
                        {medicine.name}
                      </h3>

                      <p className="mt-1 text-sm text-slate-500">
                        {medicine.dosage} • {medicine.frequency}
                      </p>

                      {medicine.time && (
                        <p className="mt-1 text-sm text-slate-500">
                          Reminder: {medicine.time}
                        </p>
                      )}

                      {(medicine.start_date || medicine.end_date) && (
                        <p className="mt-1 text-xs text-slate-400">
                          {medicine.start_date || "Start date not set"}
                          {" — "}
                          {medicine.end_date || "Ongoing"}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-4">
                    <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-600">
                      {medicine.status}
                    </span>

                    <button
                      onClick={() => deleteMedicine(medicine.id)}
                      title="Delete medicine"
                      className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 size={19} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default MedicinesPage;
