export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export function formatIDR(value: number | null | undefined) {
  const n = Number.isFinite(value) ? Number(value) : 0;
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(n);
}

export function formatNumber(value: number) {
  return new Intl.NumberFormat("id-ID").format(value);
}

export function formatPercentFromBps(bps: number) {
  return `${(bps / 100).toLocaleString("id-ID", { maximumFractionDigits: 2 })}%`;
}

function tzOffsetMs(date: Date, timeZone: string) {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const parts = dtf.formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asUTC = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour"),
    get("minute"),
    get("second"),
  );
  return asUTC - Math.floor(date.getTime() / 1000) * 1000;
}

/** Ubah tanggal+jam lokal sebuah timezone menjadi Date UTC. */
export function zonedToUtc(
  year: number,
  month: number,
  day: number,
  timeZone: string,
  hour = 0,
  minute = 0,
  second = 0,
) {
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, second);
  const offset1 = tzOffsetMs(new Date(utcGuess), timeZone);
  let ts = utcGuess - offset1;
  const offset2 = tzOffsetMs(new Date(ts), timeZone);
  if (offset2 !== offset1) ts = utcGuess - offset2;
  return new Date(ts);
}

export function tzDateParts(date: Date, timeZone: string) {
  const dtf = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = dtf.formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return { year: get("year"), month: get("month"), day: get("day") };
}

export function dateKey(date: Date, timeZone: string) {
  const { year, month, day } = tzDateParts(date, timeZone);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function parseDateKey(value: string | undefined | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split("-").map(Number);
  if (!y || !m || !d) return null;
  return { year: y, month: m, day: d };
}

export function startOfDay(date: Date, timeZone: string) {
  const { year, month, day } = tzDateParts(date, timeZone);
  return zonedToUtc(year, month, day, timeZone);
}

export function addDaysToKey(key: string, days: number) {
  const parsed = parseDateKey(key);
  if (!parsed) return key;
  const d = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day));
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function dayRangeFromKey(key: string, timeZone: string) {
  const parsed = parseDateKey(key);
  if (!parsed) return null;
  const start = zonedToUtc(parsed.year, parsed.month, parsed.day, timeZone);
  const nextKey = addDaysToKey(key, 1);
  const next = parseDateKey(nextKey)!;
  const end = zonedToUtc(next.year, next.month, next.day, timeZone);
  return { start, end };
}

/** Range laporan dari query string; default 7 hari terakhir (inklusif). */
export function reportRange(
  fromParam: string | undefined,
  toParam: string | undefined,
  timeZone: string,
) {
  const todayKey = dateKey(new Date(), timeZone);
  const toKey = parseDateKey(toParam) ? toParam! : todayKey;
  const fromKey = parseDateKey(fromParam) ? fromParam! : addDaysToKey(toKey, -6);
  const startRange = dayRangeFromKey(fromKey, timeZone)!;
  const endRange = dayRangeFromKey(toKey, timeZone)!;
  return {
    fromKey,
    toKey,
    start: startRange.start,
    end: endRange.end,
    days:
      Math.round((endRange.start.getTime() - startRange.start.getTime()) / 86_400_000) + 1,
  };
}

export function formatDateTime(date: Date | string, timeZone = "Asia/Jakarta") {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone,
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(date));
}

export function formatDate(date: Date | string, timeZone = "Asia/Jakarta") {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone,
    dateStyle: "medium",
  }).format(new Date(date));
}

export function formatTime(date: Date | string, timeZone = "Asia/Jakarta") {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone,
    timeStyle: "short",
  }).format(new Date(date));
}

export function formatDayLabel(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

export function orderNumberFor(date: Date, sequence: number, timeZone: string) {
  const key = dateKey(date, timeZone).replaceAll("-", "");
  return `INV-${key}-${String(sequence).padStart(4, "0")}`;
}

export function roundInt(value: number) {
  return Math.max(0, Math.round(value));
}

export function safeInt(value: FormDataEntryValue | null | undefined, fallback = 0) {
  const n = Number.parseInt(String(value ?? "").replace(/[^\d-]/g, ""), 10);
  return Number.isFinite(n) ? n : fallback;
}

export function csvEscape(value: string | number) {
  const s = String(value ?? "");
  if (/[",\n;]/.test(s)) return `"${s.replaceAll('"', '""')}"`;
  return s;
}
