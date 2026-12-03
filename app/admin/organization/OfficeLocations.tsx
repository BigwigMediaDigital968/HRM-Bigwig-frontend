"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { LocateFixed, MapPin, Save } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { useApi } from "@/app/Hooks/useApi";
import { errorMessage } from "@/app/utils/format";

interface OfficeLocation {
  _id: string;
  name: string;
  latitude: number;
  longitude: number;
  radiusInMeters?: number;
}

interface Form {
  name: string;
  latitude: string;
  longitude: string;
  radiusInMeters: string;
}

const EMPTY_FORM: Form = { name: "Head Office", latitude: "", longitude: "", radiusInMeters: "100" };

const inputCls =
  "w-full text-sm rounded-lg border border-gray-200 px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:outline-none bg-white";

const toForm = (o: OfficeLocation): Form => ({
  name: o.name,
  latitude: String(o.latitude),
  longitude: String(o.longitude),
  radiusInMeters: String(o.radiusInMeters ?? 100),
});

/**
 * The company's single office location. Employees can mark Work From Office
 * attendance only within `radiusInMeters` of this point.
 * (The backend supports several offices; this screen manages just one.)
 */
export default function OfficeLocation() {
  const { token } = useAuth();
  const api = useApi();

  const [saved, setSaved] = useState<OfficeLocation | null>(null);
  const [form, setForm] = useState<Form>(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const data = await api("/api/office-location/get");
      const first: OfficeLocation | undefined = (data.data ?? [])[0];
      setSaved(first ?? null);
      setForm(first ? toForm(first) : EMPTY_FORM);
      setError("");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    if (token) load();
  }, [token, load]);

  const set = (key: keyof Form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [key]: e.target.value });

  const useMyLocation = () => {
    if (!navigator.geolocation) return toast.error("Location is not supported by this browser.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((f) => ({
          ...f,
          latitude: pos.coords.latitude.toFixed(6),
          longitude: pos.coords.longitude.toFixed(6),
        }));
        setLocating(false);
      },
      () => {
        toast.error("Could not read your location. Allow location access or enter it manually.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const lat = Number(form.latitude);
  const lng = Number(form.longitude);
  const radius = Number(form.radiusInMeters);

  const problem = !form.name.trim()
    ? "Enter a name for the office"
    : form.latitude === "" || !Number.isFinite(lat) || lat < -90 || lat > 90
      ? "Latitude must be a number between -90 and 90"
      : form.longitude === "" || !Number.isFinite(lng) || lng < -180 || lng > 180
        ? "Longitude must be a number between -180 and 180"
        : !Number.isFinite(radius) || radius < 10
          ? "Radius must be at least 10 metres"
          : "";

  const changed =
    !saved ||
    form.name.trim() !== saved.name ||
    lat !== saved.latitude ||
    lng !== saved.longitude ||
    radius !== (saved.radiusInMeters ?? 100);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (problem) return toast.error(problem);
    setSaving(true);
    try {
      const body = JSON.stringify({
        name: form.name.trim(),
        latitude: lat,
        longitude: lng,
        radiusInMeters: radius,
        isActive: true,
      });
      const data = saved
        ? await api(`/api/office-location/update/${saved._id}`, { method: "PUT", body })
        : await api("/api/office-location/create", { method: "POST", body });
      setSaved(data.data);
      setForm(toForm(data.data));
      toast.success("Office location saved");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (error) {
    return (
      <div className="py-10 text-center text-sm text-red-600">
        {error}{" "}
        <button onClick={load} className="underline cursor-pointer">
          Retry
        </button>
      </div>
    );
  }

  if (loading) {
    return <div className="py-10 text-center text-sm text-gray-400">Loading office location…</div>;
  }

  return (
    <form onSubmit={save} className="border-t border-gray-100">
      <div className="px-5 pt-5 pb-4 border-b border-gray-100 flex items-center gap-2">
        <MapPin className="w-4 h-4 text-blue-600" />
        <div>
          <h2 className="text-base font-semibold text-gray-900">Office Location</h2>
          <span className="text-xs text-gray-400">
            Employees can mark Work From Office attendance only within this radius
          </span>
        </div>
      </div>

      <div className="p-5 space-y-5 max-w-2xl">
        {!saved && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800">
            No office location is set yet. Employees cannot mark Work From Office attendance until you save one.
          </div>
        )}

        <div>
          <label className="text-xs text-gray-500 mb-1 block">Office name</label>
          <input type="text" value={form.name} onChange={set("name")} className={inputCls} required />
        </div>

        <button
          type="button"
          onClick={useMyLocation}
          disabled={locating}
          className="inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-medium text-blue-700 hover:bg-blue-100 transition disabled:opacity-50 cursor-pointer"
        >
          <LocateFixed size={16} />
          {locating ? "Getting location…" : "Use my current location"}
        </button>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs text-gray-500 mb-1 block">Latitude</label>
            <input
              type="number"
              step="any"
              value={form.latitude}
              onChange={set("latitude")}
              placeholder="28.6139"
              className={inputCls}
              required
            />
          </div>
          <div>
            <label className="text-xs text-gray-500 mb-1 block">Longitude</label>
            <input
              type="number"
              step="any"
              value={form.longitude}
              onChange={set("longitude")}
              placeholder="77.2090"
              className={inputCls}
              required
            />
          </div>
          <div>
            <label className="text-xs text-gray-500 mb-1 block">Allowed radius (metres)</label>
            <input
              type="number"
              min={10}
              value={form.radiusInMeters}
              onChange={set("radiusInMeters")}
              className={inputCls}
              required
            />
            <p className="text-[11px] text-gray-400 mt-1">
              Indoors, GPS can drift. 100–200 m works well in practice
            </p>
          </div>
        </div>

        {problem && changed && <p className="text-xs text-red-500">{problem}</p>}
      </div>

      <div className="px-5 py-4 border-t border-gray-100 bg-gray-50/50 flex justify-end gap-2">
        <button
          type="button"
          onClick={() => setForm(saved ? toForm(saved) : EMPTY_FORM)}
          disabled={!changed || saving}
          className="px-4 py-2 text-sm rounded-lg text-gray-500 hover:bg-gray-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          Reset
        </button>
        <button
          type="submit"
          disabled={!changed || !!problem || saving}
          className="flex items-center gap-2 bg-blue-600 text-white px-5 py-2 rounded-lg text-sm hover:bg-blue-700 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
        >
          <Save className="w-3.5 h-3.5" />
          {saving ? "Saving…" : "Save location"}
        </button>
      </div>
    </form>
  );
}
