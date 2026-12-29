/** YYYY-MM-DD in local time. `toISOString()` shifts a day at UTC+13 and above. */
export function toIsoDate(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
