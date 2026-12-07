export function dateTimeInput(value: string | Date | null | undefined, timeZone: string) {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const part = (name: string) => parts.find((item) => item.type === name)?.value ?? "";
  return part("year") + "-" + part("month") + "-" + part("day") + "T" + part("hour") + ":" + part("minute");
}

export function zonedDateTimeToUtc(value: string, timeZone: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) throw new Error("Enter a valid date and time.");
  const desired = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(match[4]), Number(match[5]));
  let result = desired;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(result));
    const part = (name: string) => Number(parts.find((item) => item.type === name)?.value ?? 0);
    const represented = Date.UTC(part("year"), part("month") - 1, part("day"), part("hour"), part("minute"));
    const difference = desired - represented;
    result += difference;
    if (difference === 0) break;
  }
  return new Date(result);
}

export function formatDate(value: string | Date, timeZone: string, locale = "en") {
  const date = value instanceof Date ? value : new Date(value);
  return new Intl.DateTimeFormat(locale === "si" ? "si-LK" : "en-LK", {
    timeZone,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export function formatTime(value: string | Date, timeZone: string, locale = "en") {
  const date = value instanceof Date ? value : new Date(value);
  return new Intl.DateTimeFormat(locale === "si" ? "si-LK" : "en-LK", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function inputToUtc(value: string | null | undefined, timeZone: string) {
  if (!value) return null;
  const date = zonedDateTimeToUtc(value, timeZone);
  if (Number.isNaN(date.getTime())) throw new Error("Enter a valid date and time.");
  return date;
}
