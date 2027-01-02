export type DateTimeValue = string | Date | null | undefined;

const toValidDate = (value: DateTimeValue): Date | null => {
  if (value == null || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
};

const format = (
  value: DateTimeValue,
  options: Intl.DateTimeFormatOptions,
  fallback: string,
) => {
  const date = toValidDate(value);
  return date ? new Intl.DateTimeFormat("vi-VN", options).format(date) : fallback;
};

export const formatDateTime = (
  value: DateTimeValue,
  options: Intl.DateTimeFormatOptions = { dateStyle: "short", timeStyle: "short" },
  fallback = "—",
) => format(value, options, fallback);

export const formatDate = (
  value: DateTimeValue,
  options: Intl.DateTimeFormatOptions = { dateStyle: "short" },
  fallback = "—",
) => format(value, options, fallback);

export const formatTime = (
  value: DateTimeValue,
  options: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit" },
  fallback = "—",
) => format(value, options, fallback);
