"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/app/context/AuthContext";
import { useApiQuery, useInvalidate } from "@/app/Hooks/useApiQuery";
import {
  Clock,
  MapPin,
  Home,
  AlertCircle,
  CheckCircle2,
  LogOut,
  Timer,
  Wifi,
  X,
  AlertTriangle,
} from "lucide-react";
import { toast } from "react-toastify";

const API = process.env.NEXT_PUBLIC_API_URL;

interface TodayRecord {
  _id?: string;
  date?: string;
  checkInTime?: string;
  checkOutTime?: string;
  markedLate?: boolean;
  workMode?: "WFO" | "WFH";
  delayStatus?: "PENDING" | "APPROVED" | "REJECTED";
  earlyCheckoutReason?: string;
  earlyCheckoutStatus?: "PENDING" | "APPROVED" | "REJECTED" | "NOT_APPLICABLE";
  isEarlyCheckout?: boolean;
  workingHours?: number;
  timings?: { minWorkMinutes?: number };
}

interface Timings {
  startTime: string;
  endTime: string;
  graceMinutes: number;
  minWorkMinutes: number;
  lateAfter: string;
}

interface TodayData {
  date: string;
  isWorkingDay: boolean;
  workWeek?: { name: string; label: string };
  // Set when check-in is closed today (week-off, holiday, full-day leave)
  closedReason?: string | null;
  holiday?: string | null;
  leave?: { isHalfDay: boolean; halfDaySession: "FIRST" | "SECOND" | null } | null;
  timings: Timings;
  record: TodayRecord | null;
}

interface MarkAttendanceButtonProps {
  onAttendanceChange?: () => void;
}

/* ─────────────── helpers ─────────────── */

const formatTime = (iso?: string) => {
  if (!iso) return "--:--";
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const calcWorkingHours = (checkIn?: string, checkOut?: string): string => {
  if (!checkIn) return "—";
  const start = new Date(checkIn).getTime();
  const end = checkOut ? new Date(checkOut).getTime() : Date.now();
  const diffMs = end - start;
  if (diffMs < 0) return "—";
  const totalMins = Math.floor(diffMs / 60000);
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return `${hrs}h ${mins.toString().padStart(2, "0")}m`;
};

const DELAY_BADGE: Record<string, { label: string; cls: string }> = {
  PENDING: {
    label: "Pending Review",
    cls: "bg-amber-100 text-amber-700 border border-amber-200",
  },
  APPROVED: {
    label: "Approved",
    cls: "bg-emerald-100 text-emerald-700 border border-emerald-200",
  },
  REJECTED: {
    label: "Rejected",
    cls: "bg-red-100 text-red-700 border border-red-200",
  },
};

// "10:45" -> 645
const toMinutes = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};

// Minutes since midnight in India, whatever the device timezone
const istMinutesNow = () =>
  Math.floor(((Date.now() + 330 * 60000) % 86400000) / 60000);

// "10:45" -> "10:45 AM"
const formatClock = (time?: string) => {
  if (!time) return "--:--";
  const mins = toMinutes(time);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};

const formatMinutes = (mins: number) =>
  `${Math.floor(mins / 60)}h${mins % 60 ? ` ${mins % 60}m` : ""}`;

const getElapsedMinutes = (checkIn?: string) => {
  if (!checkIn) return null;
  const start = new Date(checkIn).getTime();
  const end = Date.now();
  const diffMs = end - start;
  if (diffMs <= 0) return 0;
  return Math.floor(diffMs / 60000);
};

/* ─────────────── component ─────────────── */

export default function MarkAttendanceButton({
  onAttendanceChange,
}: MarkAttendanceButtonProps) {
  const { token } = useAuth();
  const invalidate = useInvalidate();

  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<"WFO" | "WFH">("WFO");
  const [delayReason, setDelayReason] = useState("");
  const [nowMinutes, setNowMinutes] = useState(istMinutesNow);
  const [liveWorkingTime, setLiveWorkingTime] = useState("—");

  // Early checkout modal state
  const [showEarlyCheckoutModal, setShowEarlyCheckoutModal] = useState(false);
  const [earlyCheckoutStep, setEarlyCheckoutStep] = useState<"reason" | "confirm">("reason");
  const [earlyCheckoutReason, setEarlyCheckoutReason] = useState("");

  /* today's record and office timings */
  const todayQ = useApiQuery<TodayData>("/api/attendance/today");
  const today = todayQ.data ?? null;
  const fetchingStatus = todayQ.isPending && !todayQ.isError;
  // Refreshes today's status plus the attendance lists and dashboard
  const fetchStatus = () => invalidate("/api/attendance");

  const timings = today?.timings;
  const todayRecord = today?.record ?? null;
  const alreadyMarked = !!todayRecord;
  const checkoutDone = !!todayRecord?.checkOutTime;
  const isLate = !!timings && nowMinutes > toMinutes(timings.lateAfter);
  // The record keeps the minimum that applied when you checked in
  const minWorkMinutes =
    todayRecord?.timings?.minWorkMinutes ?? timings?.minWorkMinutes ?? 510;

  /* live clock — ticks every 30s while checked in */
  useEffect(() => {
    if (!todayRecord?.checkInTime || todayRecord?.checkOutTime) return;
    const tick = () =>
      setLiveWorkingTime(calcWorkingHours(todayRecord.checkInTime));
    tick();
    const id = setInterval(tick, 30000);
    return () => clearInterval(id);
  }, [todayRecord]);

  /* late detector — office timings come from the server */
  useEffect(() => {
    const id = setInterval(() => setNowMinutes(istMinutesNow()), 30000);
    return () => clearInterval(id);
  }, []);

  /* mark attendance */
  const handleMark = () => {
    if (!token) return toast.error("Unauthorized. Please log in.");
    if (isLate && !delayReason.trim())
      return toast.warning("Please provide a reason for late check-in.");

    if (mode === "WFO") {
      navigator.geolocation.getCurrentPosition(
        async (pos) =>
          submitAttendance(token, pos.coords.latitude, pos.coords.longitude),
        () =>
          toast.error(
            "Location permission denied. Please allow location access.",
          ),
      );
    } else {
      submitAttendance(token);
    }
  };

  const submitAttendance = async (
    authToken: string,
    lat?: number,
    lng?: number,
  ) => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/api/attendance/mark`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          workMode: mode,
          latitude: lat,
          longitude: lng,
          delayReason: isLate ? delayReason : "",
        }),
      });
      const data = await res.json();
      if (res.status === 401) {
        toast.error("Session expired. Please log in again.");
        return;
      }
      if (data.success) {
        toast.success(data.message || "Checked in successfully");
        setDelayReason("");
        await fetchStatus();
        onAttendanceChange?.();
      } else {
        toast.error(data.message || "Failed to mark attendance.");
        // Device clock may differ from the server: refresh late status
        setNowMinutes(istMinutesNow());
        if (res.status === 409) await fetchStatus();
      }
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const submitCheckout = async (reason?: string) => {
    if (!token) return;

    setLoading(true);

    try {
      let latitude: number | undefined;
      let longitude: number | undefined;

      if (navigator.geolocation) {
        try {
          const position = await new Promise<GeolocationPosition>((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, {
              enableHighAccuracy: true,
              timeout: 15000,
              maximumAge: 0,
            });
          });

          latitude = position.coords.latitude;
          longitude = position.coords.longitude;
        } catch (geoError: any) {
          setLoading(false);

          switch (geoError.code) {
            case 1:
              toast.error("Location access denied. Please enable location to checkout.");
              break;

            case 2:
              toast.error("Unable to determine your location. Please try again.");
              break;

            case 3:
              toast.error("Location request timed out. Please try again.");
              break;

            default:
              toast.error("Failed to fetch location. Please try again.");
          }

          return;
        }
      } else {
        toast.error("Geolocation is not supported by your browser.");
        setLoading(false);
        return;
      }

      const res = await fetch(`${API}/api/attendance/checkout`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          latitude,
          longitude,
          earlyCheckoutReason: reason?.trim() || "",
        }),
      });

      const data = await res.json();

      if (res.status === 401) {
        toast.error("Session expired. Please log in again.");
        return;
      }

      if (data.success) {
        if (data.isEarlyCheckout) {
          toast.success(data.message || "Early checkout submitted. Pending admin approval.");
        } else {
          toast.success(data.message || "👋 Checked out successfully!");
        }

        await fetchStatus();
        onAttendanceChange?.();
      } else if (data.isEarlyCheckout && !reason) {
        // Server says it's early (device clock was off): ask for a reason
        setEarlyCheckoutReason("");
        setEarlyCheckoutStep("reason");
        setShowEarlyCheckoutModal(true);
      } else {
        toast.error(data.message || "Checkout failed.");
      }
    } catch (error) {
      console.error("Checkout Error:", error);
      toast.error("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleCheckout = async () => {
    if (!token || !todayRecord?.checkInTime) return;

    const elapsedMinutes = getElapsedMinutes(todayRecord.checkInTime);
    const isEarlyCheckout = elapsedMinutes !== null && elapsedMinutes < minWorkMinutes;

    if (isEarlyCheckout) {
      setEarlyCheckoutReason("");
      setEarlyCheckoutStep("reason");
      setShowEarlyCheckoutModal(true);
      return;
    }

    await submitCheckout();
  };

  const handleEarlyCheckoutContinue = async () => {
    if (!earlyCheckoutReason.trim()) {
      toast.warning("Please fill a reason for early checkout.");
      return;
    }

    setEarlyCheckoutStep("confirm");
  };

  const handleEarlyCheckoutConfirm = async () => {
    setShowEarlyCheckoutModal(false);
    setEarlyCheckoutStep("reason");
    await submitCheckout(earlyCheckoutReason);
  };

  /* ─── early checkout modal ─── */
  const renderEarlyCheckoutModal = () => {
    if (!showEarlyCheckoutModal) return null;

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 px-4 backdrop-blur-sm">
        <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
          <div className="bg-amber-50 px-4 py-3 border-b border-amber-100">
            <div className="flex items-center gap-2 text-amber-700">
              <AlertTriangle className="w-4 h-4" />
              <p className="text-sm font-semibold">Early Checkout Request</p>
            </div>
          </div>

          <div className="p-4 space-y-4">
            {earlyCheckoutStep === "reason" ? (
              <>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-gray-900">Please provide a reason</p>
                  <p className="text-sm text-gray-500">
                    Your working time is below {formatMinutes(minWorkMinutes)} today. This checkout request will be sent to your admin for approval.
                  </p>
                </div>

                <label className="block text-xs font-semibold text-gray-600">
                  Early checkout reason <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={earlyCheckoutReason}
                  onChange={(e) => setEarlyCheckoutReason(e.target.value)}
                  placeholder="e.g. urgent personal work, family emergency, office commitment..."
                  rows={4}
                  className="w-full border border-amber-200 rounded-xl px-3 py-2 text-sm text-gray-700 resize-none focus:outline-none focus:ring-2 focus:ring-amber-300"
                />

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    onClick={() => {
                      setShowEarlyCheckoutModal(false);
                      setEarlyCheckoutStep("reason");
                    }}
                    className="px-4 py-2 text-sm rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleEarlyCheckoutContinue}
                    className="px-4 py-2 text-sm rounded-xl bg-amber-500 text-white hover:bg-amber-600"
                  >
                    Continue
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-gray-900">Confirm admin approval</p>
                  <p className="text-sm text-gray-500">
                    This early checkout request will be submitted for admin approval. Once confirmed, it cannot be edited from this screen.
                  </p>
                </div>

                <div className="rounded-xl bg-amber-50 border border-amber-100 p-3 text-sm text-amber-800">
                  <p className="font-medium">Reason to be submitted:</p>
                  <p className="mt-1">{earlyCheckoutReason}</p>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    onClick={() => {
                      setEarlyCheckoutStep("reason");
                    }}
                    className="px-4 py-2 text-sm rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
                  >
                    Back
                  </button>
                  <button
                    onClick={handleEarlyCheckoutConfirm}
                    className="px-4 py-2 text-sm rounded-xl bg-gray-900 text-white hover:bg-gray-700"
                  >
                    Confirm Checkout
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  /* ─── skeleton ─── */
  if (fetchingStatus) {
    return (
      <div className="bg-white rounded-2xl border shadow-sm p-5 animate-pulse space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-gray-100 rounded-lg" />
          <div className="space-y-1.5">
            <div className="h-3.5 w-32 bg-gray-100 rounded" />
            <div className="h-2.5 w-20 bg-gray-100 rounded" />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 bg-gray-50 rounded-xl" />
          ))}
        </div>
        <div className="h-10 bg-gray-100 rounded-xl" />
      </div>
    );
  }

  /* ─── already checked in card ─── */
  if (alreadyMarked) {
    const workingTime = todayRecord?.checkOutTime
      ? calcWorkingHours(todayRecord.checkInTime, todayRecord.checkOutTime)
      : liveWorkingTime;

    return (
      <div className="bg-white rounded-2xl border shadow-sm overflow-hidden">
        {renderEarlyCheckoutModal()}

        {/* status accent bar */}
        <div
          className={`h-1 w-full ${
            checkoutDone
              ? "bg-gradient-to-r from-slate-300 to-slate-400"
              : "bg-gradient-to-r from-emerald-400 to-teal-500"
          }`}
        />

        <div className="p-5 space-y-4">
          {/* title row */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  checkoutDone ? "bg-slate-100" : "bg-emerald-50"
                }`}
              >
                <CheckCircle2
                  className={`w-5 h-5 ${
                    checkoutDone ? "text-slate-400" : "text-emerald-600"
                  }`}
                />
              </div>
              <div>
                <p className="font-semibold text-gray-900 text-sm leading-tight">
                  {checkoutDone ? "Work Day Complete" : "Currently Working"}
                </p>
                <div className="flex flex-wrap items-center gap-1.5 mt-1">
                  {todayRecord?.workMode === "WFH" ? (
                    <Home className="w-3 h-3 text-violet-500" />
                  ) : (
                    <MapPin className="w-3 h-3 text-blue-500" />
                  )}
                  <span className="text-xs text-gray-400">
                    {todayRecord?.workMode ?? "—"}
                  </span>
                  <span className="text-gray-200 text-xs">·</span>
                  {todayRecord?.markedLate ? (
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                        DELAY_BADGE[todayRecord.delayStatus ?? "PENDING"].cls
                      }`}
                    >
                      Late —{" "}
                      {DELAY_BADGE[todayRecord.delayStatus ?? "PENDING"].label}
                    </span>
                  ) : (
                    <span className="text-xs text-emerald-600 font-medium bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">
                      On Time
                    </span>
                  )}
                </div>
              </div>
            </div>

            {!checkoutDone && (
              <div className="flex items-center gap-1 text-xs text-emerald-600 bg-emerald-50 border border-emerald-100 px-2.5 py-1 rounded-full shrink-0">
                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                Active
              </div>
            )}
          </div>

          {/* time stats grid */}
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-gray-50 rounded-xl p-3 space-y-1">
              <div className="flex items-center gap-1">
                <Clock className="w-3 h-3 text-gray-400" />
                <p className="text-xs text-gray-400">Check In</p>
              </div>
              <p className="text-sm font-bold text-gray-800 tabular-nums">
                {formatTime(todayRecord?.checkInTime)}
              </p>
            </div>

            <div className="bg-gray-50 rounded-xl p-3 space-y-1">
              <div className="flex items-center gap-1">
                <LogOut className="w-3 h-3 text-gray-400" />
                <p className="text-xs text-gray-400">Check Out</p>
              </div>
              <p className="text-sm font-bold text-gray-800 tabular-nums">
                {checkoutDone ? formatTime(todayRecord?.checkOutTime) : "—"}
              </p>
            </div>

            <div
              className={`rounded-xl p-3 space-y-1 ${
                checkoutDone ? "bg-gray-50" : "bg-blue-50"
              }`}
            >
              <div className="flex items-center gap-1">
                <Timer
                  className={`w-3 h-3 ${
                    checkoutDone ? "text-gray-400" : "text-blue-500"
                  }`}
                />
                <p
                  className={`text-xs ${
                    checkoutDone ? "text-gray-400" : "text-blue-500"
                  }`}
                >
                  {checkoutDone ? "Total" : "Working"}
                </p>
              </div>
              <p
                className={`text-sm font-bold tabular-nums ${
                  checkoutDone ? "text-gray-800" : "text-blue-700"
                }`}
              >
                {workingTime}
              </p>
            </div>
          </div>

          {/* minimum hours */}
          {!checkoutDone && (
            <p className="text-xs text-gray-500 text-center">
              Minimum {formatMinutes(minWorkMinutes)} before checkout
              {todayRecord?.checkInTime && (
                <>
                  {" · "}full day at{" "}
                  {new Date(
                    new Date(todayRecord.checkInTime).getTime() +
                      minWorkMinutes * 60000,
                  ).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </>
              )}
            </p>
          )}

          {/* checkout CTA — show whenever checked in but not yet checked out */}
          {!checkoutDone && (
            <button
              onClick={handleCheckout}
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 bg-gray-900 text-white py-2.5 rounded-xl text-sm font-semibold hover:bg-gray-700 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Processing…
                </>
              ) : (
                <>
                  <LogOut className="w-4 h-4" />
                  Check Out Now
                </>
              )}
            </button>
          )}

          {/* completed state */}
          {checkoutDone && (
            <div className="flex items-center justify-center gap-2 py-1 text-sm text-gray-400">
              <CheckCircle2 className="w-4 h-4 text-slate-400" />
              Work day complete · See you tomorrow!
            </div>
          )}

          {/* disabled check-in indicator */}
          <button
            disabled
            className="w-full py-2 rounded-xl text-xs font-medium bg-gray-50 text-gray-500 cursor-not-allowed border border-dashed border-gray-200 select-none"
          >
            ✓ Attendance already recorded for today
          </button>
        </div>
      </div>
    );
  }

  /* ─── no check-in today: week-off, holiday or full-day leave ─── */
  if (today && today.closedReason) {
    const weekday = new Date(`${today.date}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "long", timeZone: "UTC" });
    const title = today.holiday
      ? `Holiday: ${today.holiday}`
      : today.leave
        ? "You're on leave today"
        : `${weekday} is a week-off for you`;
    const note = today.holiday || today.leave
      ? "No check-in needed. Enjoy the day."
      : `No check-in needed.${today.workWeek ? ` Your work week: ${today.workWeek.label}.` : ""}`;
    return (
      <div className="bg-white rounded-2xl border shadow-sm p-5 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center shrink-0">
          <Clock className="w-5 h-5 text-slate-400" />
        </div>
        <div>
          <p className="font-semibold text-gray-900 text-sm">{title}</p>
          <p className="text-xs text-gray-400">{note}</p>
        </div>
      </div>
    );
  }

  /* ─── mark form ─── */
  return (
    <div className="bg-white rounded-2xl border shadow-sm overflow-hidden">
      {renderEarlyCheckoutModal()}
      <div className="h-1 w-full bg-gradient-to-r from-blue-400 to-indigo-500" />

      <div className="p-5 space-y-4">
        {/* header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 bg-blue-50 rounded-xl flex items-center justify-center">
              <Clock className="w-4 h-4 text-blue-600" />
            </div>
            <div>
              <p className="font-semibold text-gray-900 text-sm">
                Mark Attendance
              </p>
              <p className="text-xs text-gray-400">
                {new Date().toLocaleDateString("en-IN", {
                  weekday: "long",
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })}
              </p>
            </div>
          </div>

          {isLate ? (
            <div className="flex items-center gap-1.5 text-xs text-amber-600 bg-amber-50 border border-amber-100 px-2.5 py-1 rounded-full">
              <AlertCircle className="w-3 h-3" />
              Late Check-in
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-xs text-emerald-600 bg-emerald-50 border border-emerald-100 px-2.5 py-1 rounded-full">
              <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full" />
              On Time
            </div>
          )}
        </div>

        {/* half-day leave: the timings below are already cut to the half being worked */}
        {today?.leave?.isHalfDay && (
          <p className="text-xs text-violet-700 bg-violet-50 border border-violet-100 rounded-xl px-3 py-2">
            Half-day leave today ({today.leave.halfDaySession === "SECOND" ? "second" : "first"} half off).
            {" "}You only need to work the {today.leave.halfDaySession === "SECOND" ? "first" : "second"} half.
          </p>
        )}

        {/* office timings */}
        {timings && (
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="bg-gray-50 rounded-xl px-2 py-2">
              <p className="text-[11px] text-gray-400">Office hours</p>
              <p className="text-xs font-semibold text-gray-800 tabular-nums">
                {formatClock(timings.startTime)} – {formatClock(timings.endTime)}
              </p>
            </div>
            <div className="bg-gray-50 rounded-xl px-2 py-2">
              <p className="text-[11px] text-gray-400">Late after</p>
              <p className="text-xs font-semibold text-gray-800 tabular-nums">
                {formatClock(timings.lateAfter)}
              </p>
            </div>
            <div className="bg-gray-50 rounded-xl px-2 py-2">
              <p className="text-[11px] text-gray-400">Minimum day</p>
              <p className="text-xs font-semibold text-gray-800 tabular-nums">
                {formatMinutes(timings.minWorkMinutes)}
              </p>
            </div>
          </div>
        )}

        {/* inputs */}
        <div className="grid grid-cols-1 gap-3">
          {/* work mode */}
          <div>
            <label className="text-xs font-medium text-gray-500 mb-1.5 block">
              Work Mode
            </label>
            <div className="flex rounded-xl border overflow-hidden bg-gray-50 text-sm h-[42px]">
              <button
                onClick={() => setMode("WFO")}
                className={`flex-1 flex items-center justify-center gap-1.5 transition-all cursor-pointer font-medium ${
                  mode === "WFO"
                    ? "bg-blue-600 text-white"
                    : "text-gray-500 hover:text-gray-700 hover:bg-gray-100"
                }`}
              >
                <Wifi className="w-3.5 h-3.5" />
                WFO
              </button>
              <button
                onClick={() => setMode("WFH")}
                className={`flex-1 flex items-center justify-center gap-1.5 transition-all cursor-pointer font-medium ${
                  mode === "WFH"
                    ? "bg-blue-600 text-white"
                    : "text-gray-500 hover:text-gray-700 hover:bg-gray-100"
                }`}
              >
                <Home className="w-3.5 h-3.5" />
                WFH
              </button>
            </div>
          </div>
        </div>

        {/* location hint */}
        {mode === "WFO" && (
          <div className="flex items-center gap-2 text-xs text-blue-600 bg-blue-50 border border-blue-100 rounded-xl px-3 py-2">
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            Your GPS location will be recorded at check-in
          </div>
        )}

        {/* late reason */}
        {isLate && (
          <div className="space-y-1.5 bg-amber-50 border border-amber-100 rounded-xl p-3">
            <label className="text-xs font-semibold text-amber-700 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5" />
              Reason for late check-in
              <span className="text-red-500 ml-0.5">*</span>
            </label>
            <textarea
              value={delayReason}
              onChange={(e) => setDelayReason(e.target.value)}
              placeholder="e.g. Heavy traffic, Doctor appointment, Power outage…"
              rows={2}
              className="w-full bg-white border border-amber-200 rounded-lg px-3 py-2 text-sm text-gray-700 resize-none cursor-text focus:outline-none focus:ring-2 focus:ring-amber-300 placeholder:text-gray-300 transition-colors"
            />
            <p className="text-xs text-amber-600/70">
              This will be sent to your manager for approval
            </p>
          </div>
        )}

        {/* submit */}
        <button
          onClick={handleMark}
          disabled={loading || alreadyMarked}
          className={`w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold transition-all ${
            alreadyMarked
              ? "bg-gray-100 text-gray-300 cursor-not-allowed"
              : loading
                ? "bg-blue-400 text-white cursor-wait"
                : "bg-blue-600 text-white hover:bg-blue-700 active:scale-[0.98] cursor-pointer shadow-sm shadow-blue-200"
          }`}
        >
          {loading ? (
            <>
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Marking Attendance…
            </>
          ) : mode === "WFO" ? (
            <>
              <MapPin className="w-4 h-4" />
              Mark Attendance — Work From Office
            </>
          ) : (
            <>
              <Home className="w-4 h-4" />
              Mark Attendance — Work From Home
            </>
          )}
        </button>
      </div>
    </div>
  );
}
