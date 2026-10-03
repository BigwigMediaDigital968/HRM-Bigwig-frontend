export const isWorkingDay = (date:any) => {
  const day = date.getDay(); // 0 = Sunday, 6 = Saturday

  if (day === 0) return false;

  // ✅ All other days are working
  return true;
};


export const getWorkingDaysInMonth = (year:any, month:any) => {
  const totalDays = new Date(year, month, 0).getDate();
  let workingDays = 0;

  for (let d = 1; d <= totalDays; d++) {
    const date = new Date(year, month - 1, d);
    if (isWorkingDay(date)) {
      workingDays++;
    }
  }

  return workingDays;
};

export function getWorkingDaysBetween(start:any, end:any) {
  let count = 0;
  const current = new Date(start);
  const endDate = new Date(end);

  while (current <= endDate) {
    const day = current.getDay();

    // Skip Sunday (0) & Saturday (6)
    if (day !== 0) {
      count++;
    }

    current.setDate(current.getDate() + 1);
  }

  return count;
}

export const formatDuration = (ms: number): string => {
  if (!Number.isFinite(ms) || ms < 0) return "-";
  const totalMinutes = Math.floor(ms / 60000);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${h}h ${String(m).padStart(2, "0")}m`;   // "5h 07m"
  // or: `${String(h).padStart(2,"0")}:${String(m).padStart(2,"0")}` → "05:07"
};

// Today's local calendar date as "YYYY-MM-DD"
export const getLocalDateKey = (d: Date = new Date()): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// Attendance `date` is stored as UTC midnight of the calendar day, so read it via ISO (UTC)
export const isToday = (date?: string): boolean =>
  !!date && new Date(date).toISOString().slice(0, 10) === getLocalDateKey();
