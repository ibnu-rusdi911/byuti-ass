const TZ_OFFSETS: Record<string, string> = {
  'Asia/Jakarta': '+07:00',
  'Asia/Makassar': '+08:00',
  'Asia/Jayapura': '+09:00'
};

export function getTzOffset(timeZone = 'Asia/Jakarta'): string {
  return TZ_OFFSETS[timeZone] || '+07:00';
}

export function getTzShortLabel(timeZone = 'Asia/Jakarta'): string {
  if (timeZone === 'Asia/Makassar') return 'WITA';
  if (timeZone === 'Asia/Jayapura') return 'WIT';
  return 'WIB';
}

/** Konversi string ISO ke format input datetime-local ("YYYY-MM-DDTHH:mm") pada zona waktu user. */
export function toTzDateTimeInput(iso: string | null | undefined, timeZone = 'Asia/Jakarta'): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timeZone || 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).formatToParts(date);

  const pick = (type: string) => parts.find((p) => p.type === type)?.value || '00';
  const hour = pick('hour') === '24' ? '00' : pick('hour');
  return `${pick('year')}-${pick('month')}-${pick('day')}T${hour}:${pick('minute')}`;
}

/** Konversi nilai datetime-local ("YYYY-MM-DDTHH:mm") ke ISO 8601 dengan offset zona waktu user. */
export function fromTzDateTimeInput(
  localValue: string | null | undefined,
  timeZone = 'Asia/Jakarta'
): string | null {
  if (!localValue) return null;
  const trimmed = localValue.trim();
  if (!trimmed) return null;

  const offset = getTzOffset(timeZone);
  const match = trimmed.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(?::(\d{2}))?$/);
  if (match) {
    const [, d, hm, sec] = match;
    return `${d}T${hm}:${sec || '00'}${offset}`;
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

/** Format timestamp untuk tampilan UI dalam zona waktu user (default WIB / Asia/Jakarta). */
export function formatDateTimeTz(
  iso: string | null | undefined,
  timeZone = 'Asia/Jakarta',
  compact = false
): string {
  if (!iso) return '-';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';

  const tz = timeZone || 'Asia/Jakarta';
  const formatted = date.toLocaleString('id-ID', {
    timeZone: tz,
    day: '2-digit',
    month: compact ? 'short' : 'long',
    year: compact ? undefined : 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
  return `${formatted} ${getTzShortLabel(tz)}`;
}
