export function formatCurrency(value, locale = 'en-IN') {
  if (value === null || value === undefined || value === '') return '—';
  const amount = Number(value);
  if (Number.isNaN(amount)) return '—';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatBudget(value, { locale = 'en-IN', emptyLabel = 'No budget set' } = {}) {
  if (value === null || value === undefined || value === '') return emptyLabel;
  return formatCurrency(value, locale);
}

export function formatDate(value, locale = 'en-IN') {
  if (!value) return '—';
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatTime(value, locale = 'en-IN') {
  if (!value) return '';
  const [hours, minutes] = value.split(':').map(Number);
  if (Number.isNaN(hours)) return value;
  const suffix = locale === 'ta-IN'
    ? (hours >= 12 ? 'பி.ப.' : 'மு.ப.')
    : (hours >= 12 ? 'PM' : 'AM');
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${String(minutes || 0).padStart(2, '0')} ${suffix}`;
}

export function formatDateTime(value, locale = 'en-IN') {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function titleCase(value) {
  if (!value) return '—';
  return String(value)
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function initials(name) {
  if (!name) return 'S';
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

const TONES = {
  OPEN: 'info',
  QUOTATIONS_RECEIVED: 'warn',
  QUOTATION_SELECTED: 'warn',
  BOOKED: 'success',
  COMPLETED: 'success',
  CANCELLED: 'muted',
  PENDING: 'warn',
  ACCEPTED: 'success',
  REJECTED: 'danger',
  EXPIRED: 'muted',
  CLOSED: 'muted',
  AWAITING_WORKER_CONFIRMATION: 'warn',
  CONFIRMED: 'info',
  IN_PROGRESS: 'info',
  APPROVED: 'success',
  SUSPENDED: 'danger',
};

export function statusTone(status) {
  return TONES[status] || 'muted';
}

export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}
