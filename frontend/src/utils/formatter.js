// === FILE: src/utils/formatter.js ===
// export function convertDateToDDMMYYYY(inputDate) {
//   const date = new Date(inputDate);
//   if (isNaN(date)) return "";
//   const dd = String(date.getDate()).padStart(2, "0");
//   const mm = String(date.getMonth() + 1).padStart(2, "0");
//   const yyyy = date.getFullYear();
//   return `${dd}/${mm}/${yyyy}`;
// }

export function convertDateToDDMMYYYY(inputDate) {
  if (!inputDate) return "";
  const isoDateString = inputDate.includes("T")
    ? inputDate
    : `${inputDate}T00:00:00`;

  const date = new Date(isoDateString);
  if (isNaN(date.getTime())) return "";

  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yyyy = date.getFullYear();

  return `${dd}/${mm}/${yyyy}`;
}

export function formatDateTime(inputDate) {
  if (!inputDate) return "-";
  const isoDateString = inputDate.includes("T")
    ? inputDate
    : `${inputDate}T00:00:00`;

  const date = new Date(inputDate.includes("T") ? inputDate : isoDateString);
  if (isNaN(date.getTime())) return "-";

  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yyyy = date.getFullYear();
  const hh = String(date.getHours()).padStart(2, "0");
  const min = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");

  return `${dd}/${mm}/${yyyy} ${hh}:${min}:${ss}`;
}

export function capitalizeWords(str) {
  if (!str) return "";
  return str
    .toLowerCase()
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}
export function toUpper(str) {
  return (str || "").toUpperCase();
}
