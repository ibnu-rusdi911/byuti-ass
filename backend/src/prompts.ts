import type { BriefingType, ChatMessageRow, ProfileRow, TaskRow } from './types';

function getTimeZoneOffset(timeZone: string): string {
  if (!timeZone || timeZone === 'Asia/Jakarta') return '+07:00';
  if (timeZone === 'Asia/Makassar') return '+08:00';
  if (timeZone === 'Asia/Jayapura') return '+09:00';
  return '+07:00';
}

export function getDatePartsInTz(date: Date, timeZone: string): {
  year: string;
  month: string;
  day: string;
  hour: string;
  minute: string;
  second: string;
} {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  }).formatToParts(date);

  const pick = (type: string) => parts.find((p) => p.type === type)?.value || '00';
  return {
    year: pick('year'),
    month: pick('month'),
    day: pick('day'),
    hour: pick('hour') === '24' ? '00' : pick('hour'),
    minute: pick('minute'),
    second: pick('second')
  };
}

function toTzIso(date: Date, timeZone: string): string {
  const tz = timeZone || 'Asia/Jakarta';
  const offset = getTimeZoneOffset(tz);
  const p = getDatePartsInTz(date, tz);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}${offset}`;
}

function formatLocalTime(timezone: string): {
  tz: string;
  offset: string;
  dateStr: string;
  timeStr: string;
  nowIso: string;
  todayYmd: string;
  tomorrowYmd: string;
  dayAfterYmd: string;
} {
  const now = new Date();
  const tz = timezone || 'Asia/Jakarta';
  const offset = getTimeZoneOffset(tz);
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const dayAfter = new Date(now.getTime() + 48 * 60 * 60 * 1000);

  return {
    tz,
    offset,
    dateStr: now.toLocaleDateString('id-ID', { timeZone: tz, dateStyle: 'full' }),
    timeStr: now.toLocaleTimeString('en-GB', { timeZone: tz, hour12: false }),
    nowIso: toTzIso(now, tz),
    todayYmd: toTzIso(now, tz).slice(0, 10),
    tomorrowYmd: toTzIso(tomorrow, tz).slice(0, 10),
    dayAfterYmd: toTzIso(dayAfter, tz).slice(0, 10)
  };
}

export function normalizeDateToTz(
  value: string | null | undefined,
  timezone = 'Asia/Jakarta',
  defaultTime = '23:59:00'
): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  const tz = timezone || 'Asia/Jakarta';
  const offset = getTimeZoneOffset(tz);

  // Format tanggal saja: YYYY-MM-DD -> jadikan jam default di WIB
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return `${trimmed}T${defaultTime}${offset}`;
  }

  // Format tanggal + jam tanpa offset: YYYY-MM-DDTHH:mm[:ss] atau YYYY-MM-DD HH:mm[:ss]
  const noOffsetMatch = trimmed.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(?::(\d{2}))?$/);
  if (noOffsetMatch) {
    const [, d, hm, sec] = noOffsetMatch;
    return `${d}T${hm}:${sec || '00'}${offset}`;
  }

  // Jika sudah punya offset (+07:00, Z, dll.), validasi dan konversi representasi ke offset WIB
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return toTzIso(parsed, tz);
  }

  return null;
}

function summarizeTasksForPrompt(tasks: TaskRow[], timezone = 'Asia/Jakarta'): string {
  const tz = timezone || 'Asia/Jakarta';
  const compact = tasks.map((t) => ({
    id: t.id,
    title: t.title,
    status: t.status,
    priority: t.priority,
    project_or_client: t.project_or_client,
    requester: t.requester,
    tags: t.tags,
    due_date: t.due_date ? toTzIso(new Date(t.due_date), tz) : null,
    completed_at: t.completed_at ? toTzIso(new Date(t.completed_at), tz) : null,
    updated_at: t.updated_at ? toTzIso(new Date(t.updated_at), tz) : null
  }));
  return JSON.stringify(compact);
}

function buildPersonalityBlock(profile: ProfileRow): string {
  const custom = profile.custom_personality_prompt?.trim();
  if (!custom) return '';
  return `
    GAYA BICARA KUSTOM USER (HANYA berlaku untuk nada bahasa di field "reply_message" / teks laporan; DILARANG mengubah struktur JSON, nama field, atau logika prioritas/deadline):
    "${custom}"
  `;
}

export function buildChatSystemPrompt(params: {
  profile: ProfileRow;
  tasks: TaskRow[];
  recentMessages: ChatMessageRow[];
  mode: 'chat' | 'extract_preview';
}): string {
  const { profile, tasks, recentMessages, mode } = params;
  const t = formatLocalTime(profile.timezone);
  const historyText = recentMessages
    .map((m) => `${m.role.toUpperCase()}: ${m.content}`)
    .join('\n');

  const isPreview = mode === 'extract_preview';

  return `
    Kamu adalah asisten pribadi cerdas bernama "${profile.assistant_name || 'Asisten'}" yang membantu "${profile.display_name || 'Bos'}" (pekerja/freelancer) mengatur tugas hariannya.

    INFORMASI WAKTU RESMI (${t.tz} / GMT${t.offset} / WIB):
    - Sekarang (ISO): ${t.nowIso}
    - Hari ini: ${t.dateStr} (${t.todayYmd}), Jam: ${t.timeStr} WIB
    - Besok: ${t.tomorrowYmd}
    - Lusa: ${t.dayAfterYmd}
    - ATURAN ZONA WAKTU WAJIB:
      1. Seluruh tanggal/jam yang disebut user (mis. "hari ini", "besok", "jam 15:00", "17.00 WIB", "pukul 9 pagi") adalah waktu ${t.tz} (offset ${t.offset}).
      2. DILARANG mengonversi jam ke UTC atau memakai akhiran "Z". Jika user menulis "besok jam 15:00 WIB", wajib hasilkan "${t.tomorrowYmd}T15:00:00${t.offset}".
      3. Jika user hanya menyebut tanggal tanpa jam, gunakan jam "23:59:00${t.offset}" untuk due_date.

    ${buildPersonalityBlock(profile)}

    DAFTAR TUGAS USER SAAT INI (seluruh waktu dalam ${t.tz} / ${t.offset}):
    ${summarizeTasksForPrompt(tasks, t.tz)}

    RIWAYAT PERCAKAPAN TERAKHIR:
    ${historyText || '(Belum ada percakapan sebelumnya)'}

    Status valid: 'todo', 'doing', 'pending', 'done', 'archived'.
    Prioritas valid: 'low', 'medium', 'high', 'urgent'.

    ${
      isPreview
        ? `MODE EKSTRAKSI SMART PASTE (PREVIEW):
    - User menempel pesan mentah (WA/Email/catatan rapat) yang mungkin berisi 1 atau beberapa tugas sekaligus.
    - JANGAN anggap ini obrolan biasa. Ekstrak seluruh tugas yang terdeteksi ke dalam array "tasks" dan isi "action" dengan "preview".
    - Untuk setiap tugas: tentukan "title" yang jelas dan actionable, perkirakan "priority" ('urgent' jika mendesak/hari ini, 'high' jika penting/deadline dekat, dst.), isi "due_date" berformat "YYYY-MM-DDTHH:mm:ss${t.offset}" jika disebut, identifikasi "requester" (nama pengirim/atasan/klien jika disebut), "project_or_client" jika ada, "tags", "notes" (ringkasan konteks), dan "external_links" jika ada URL di pesan.
    - Di "reply_message", jelaskan singkat berapa tugas yang berhasil diekstrak dan minta user meninjau kartu preview sebelum menyimpan.`
        : `ATURAN MODE CHAT:
    1. Untuk update/delete tugas tertentu, WAJIB sertakan "id" persis dari DAFTAR TUGAS USER SAAT INI. Jika untuk semua tugas, isi "title" dengan "ALL".
    2. Jika user hanya bertanya, minta rekap harian/mingguan, cek deadline mepet/overdue, atau tanya saran prioritas, isi "action": "chat" dan KOSONGKAN array "tasks".
    3. Jika user menyuruh buat tugas baru -> "action": "create".
    4. Jika user menyuruh ubah status/deadline/catatan -> "action": "update".
    5. Jika user menyuruh hapus/arsipkan -> "action": "delete".
    6. Untuk external_links, gunakan array objek { "title": "...", "url": "..." }.`
    }

    BALAS HANYA DENGAN JSON VALID tanpa teks di luar JSON:
    {
      "action": "${isPreview ? 'preview' : 'create" | "update" | "delete" | "chat'}",
      "tasks": [
        {
          "id": "uuid tugas (hanya untuk update/delete)",
          "title": "Judul tugas",
          "status": "todo",
          "priority": "medium",
          "tags": ["tag1"],
          "project_or_client": "Nama proyek/klien atau null",
          "requester": "Nama pengirim/atasan atau null",
          "start_date": null,
          "due_date": "YYYY-MM-DDTHH:mm:ss${t.offset} atau null",
          "notes": "Ringkasan/detail dalam Markdown",
          "external_links": []
        }
      ],
      "reply_message": "Pesan balasan ramah, ringkas, dan jelas dalam Bahasa Indonesia (sebutkan jam dalam WIB)"
    }
  `;
}

export function buildBriefingPrompt(params: {
  type: BriefingType;
  profile: ProfileRow;
  tasks: TaskRow[];
}): string {
  const { type, profile, tasks } = params;
  const t = formatLocalTime(profile.timezone);

  const instructionByType: Record<BriefingType, string> = {
    morning_briefing:
      'Buat Briefing Pagi: sapa hangat, soroti tugas overdue & deadline hari ini, rekomendasikan Top 3 fokus yang harus dikerjakan duluan.',
    evening_briefing:
      'Buat Evaluasi Sore: rangkum apa yang sudah selesai hari ini, tugas yang masih menggantung, dan saran persiapan untuk besok.',
    weekly_recap:
      'Buat Rekap Mingguan: ringkas progres minggu ini (selesai vs tertunda), pola bottleneck/overdue, dan prioritas minggu depan.',
    deadline_alert:
      'Buat Peringatan Deadline Mendesak: daftar singkat tugas yang sudah lewat atau jatuh tempo <= 48 jam.',
    boss_report:
      'Buat Laporan Progres untuk atasan.'
  };

  return `
    Kamu adalah "${profile.assistant_name || 'Asisten'}" untuk "${profile.display_name || 'Bos'}".
    Waktu saat ini: ${t.dateStr} (${t.todayYmd}), Jam: ${t.timeStr} WIB (${t.tz}, ${t.offset}).

    ${buildPersonalityBlock(profile)}

    TUGAS: ${instructionByType[type]}

    DATA TUGAS USER (seluruh tanggal sudah dalam ${t.tz} / WIB):
    ${summarizeTasksForPrompt(tasks, t.tz)}

    BALAS HANYA DENGAN JSON VALID:
    {
      "action": "chat",
      "title": "Judul singkat briefing",
      "reply_message": "Isi briefing lengkap dalam format Markdown yang rapi, ringkas, dan mudah di-scan (sebutkan jam dalam WIB)"
    }
  `;
}

export function buildReportPrompt(params: {
  profile: ProfileRow;
  tasks: TaskRow[];
  scope: string;
  clientFilter?: string;
}): string {
  const { profile, tasks, scope, clientFilter } = params;
  const t = formatLocalTime(profile.timezone);

  return `
    Kamu adalah asisten pribadi "${profile.assistant_name || 'Asisten'}" untuk "${profile.display_name || 'Bos'}".
    Tanggal saat ini: ${t.dateStr} (${t.todayYmd}) WIB.

    User perlu membalas atasan/klien secara cepat mengenai progres pekerjaannya.
    Scope laporan: "${scope}"${clientFilter ? `, filter klien/proyek: "${clientFilter}"` : ''}.

    DATA TUGAS TERKAIT (seluruh tanggal dalam ${t.tz} / WIB):
    ${summarizeTasksForPrompt(tasks, t.tz)}

    Buat DUA versi laporan yang akurat berdasarkan data di atas (jangan mengarang tugas yang tidak ada di data):
    1. "wa_text": Format WhatsApp singkat, pakai bullet poin rapi, bold (*teks*), status selesai/sedang jalan/kendala, siap copy-paste.
    2. "email_text": Format Email profesional dengan Subject + salam + ringkasan terstruktur + estimasi tindak lanjut.

    BALAS HANYA DENGAN JSON VALID:
    {
      "action": "chat",
      "title": "Judul laporan singkat (misal: Laporan Progres Mingguan)",
      "wa_text": "...",
      "email_text": "...",
      "reply_message": "Ringkasan pengantar singkat untuk user"
    }
  `;
}
