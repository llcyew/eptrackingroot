const pad2 = (value) => String(value).padStart(2, '0');

const isValidDateParts = (year, month, day) => {
  const dt = new Date(year, month - 1, day);
  return dt.getFullYear() === year && dt.getMonth() === month - 1 && dt.getDate() === day;
};

export const isDisplayDate = (value) => /^\d{2}\/\d{2}\/\d{4}$/.test(String(value || ''));

export const toApiDate = (displayDate) => {
  if (!displayDate) return null;
  const value = String(displayDate).trim();

  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-').map(Number);
    return isValidDateParts(y, m, d) ? value : null;
  }

  if (!isDisplayDate(value)) return null;
  const [dd, mm, yyyy] = value.split('/').map(Number);
  if (!isValidDateParts(yyyy, mm, dd)) return null;
  return `${yyyy}-${pad2(mm)}-${pad2(dd)}`;
};

export const toDisplayDate = (dateText) => {
  if (!dateText) return '-';
  const value = String(dateText).trim();

  if (isDisplayDate(value)) {
    const [dd, mm, yyyy] = value.split('/').map(Number);
    return isValidDateParts(yyyy, mm, dd) ? `${pad2(dd)}/${pad2(mm)}/${yyyy}` : '-';
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [yyyy, mm, dd] = value.split('-').map(Number);
    return isValidDateParts(yyyy, mm, dd) ? `${pad2(dd)}/${pad2(mm)}/${yyyy}` : '-';
  }

  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return '-';

  const day = pad2(dt.getDate());
  const month = pad2(dt.getMonth() + 1);
  const year = dt.getFullYear();
  return `${day}/${month}/${year}`;
};

export const todayDisplayDate = () => {
  const dt = new Date();
  return `${pad2(dt.getDate())}/${pad2(dt.getMonth() + 1)}/${dt.getFullYear()}`;
};

export const toDisplayDateTime = (dateText) => {
  if (!dateText) return '-';
  const dt = new Date(dateText);
  if (Number.isNaN(dt.getTime())) return '-';

  const day = pad2(dt.getDate());
  const month = pad2(dt.getMonth() + 1);
  const year = dt.getFullYear();
  const hours = pad2(dt.getHours());
  const minutes = pad2(dt.getMinutes());
  const seconds = pad2(dt.getSeconds());

  return `${day}/${month}/${year} ${hours}:${minutes}:${seconds}`;
};
