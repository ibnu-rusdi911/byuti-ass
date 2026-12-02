import type { BriefingType, ChatMessageRow, ProfileRow, TaskRow } from './types';

function formatLocalTime(timezone: string): { dateStr: string; timeStr: string } {
  const now = new Date();
  const tz = timezone || 'Asia/Jakarta';
  return {
    dateStr: now.toLocaleDateString('id-ID', { timeZone: tz, dateStyle: 'full' }),
    timeStr: now.toLocaleTimeString('id-ID', { timeZone: tz })
  };
}

function summarizeTasksForPrompt(tasks: TaskRow[]): string {
  const compact = tasks.map((t) => ({
    id: t.id,
    title: t.title,
    status: t.status,
    priority: t.priority,
    project_or_client: t.project_or_client,
    requester: t.requester,
    tags: t.tags,
    due_date: t.due_date,
    completed_at: t.completed_at,
    updated_at: t.updated_at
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
  const { dateStr, timeStr } = formatLocalTime(profile.timezone);
  const historyText = recentMessages
    .map((m) => `${m.role.toUpperCase()}: ${m.content}`)
    .join('\n');

  const isPreview = mode === 'extract_preview';

  return `
    Kamu adalah asisten pribadi cerdas bernama "${profile.assistant_name || 'Asisten'}" yang membantu "${profile.display_name || 'Bos'}" (pekerja/freelancer) mengatur tugas hariannya.

    INFORMASI WAKTU (${profile.timezone || 'Asia/Jakarta'}):
    - Hari ini: ${dateStr}, Jam: ${timeStr}.
    - Gunakan waktu di atas sebagai acuan kata relatif ("besok", "lusa", "sore ini", "akhir minggu").
    - Format tanggal wajib ISO 8601 dengan offset zona waktu +07:00 (contoh: "2026-12-03T15:00:00+07:00").

    ${buildPersonalityBlock(profile)}

    DAFTAR TUGAS USER SAAT INI:
    ${summarizeTasksForPrompt(tasks)}

    RIWAYAT PERCAKAPAN TERAKHIR:
    ${historyText || '(Belum ada percakapan sebelumnya)'}

    Status valid: 'todo', 'doing', 'pending', 'done', 'archived'.
    Prioritas valid: 'low', 'medium', 'high', 'urgent'.

    ${
      isPreview
        ? `MODE EKSTRAKSI SMART PASTE (PREVIEW):
    - User menempel pesan mentah (WA/Email/catatan rapat) yang mungkin berisi 1 atau beberapa tugas sekaligus.
    - JANGAN anggap ini obrolan biasa. Ekstrak seluruh tugas yang terdeteksi ke dalam array "tasks" dan isi "action" dengan "preview".
    - Untuk setiap tugas: tentukan "title" yang jelas dan actionable, perkirakan "priority" ('urgent' jika mendesak/hari ini, 'high' jika penting/deadline dekat, dst.), isi "due_date" jika disebut, identifikasi "requester" (nama pengirim/atasan/klien jika disebut), "project_or_client" jika ada, "tags", "notes" (ringkasan konteks), dan "external_links" jika ada URL di pesan.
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
          "due_date": null,
          "notes": "Ringkasan/detail dalam Markdown",
          "external_links": []
        }
      ],
      "reply_message": "Pesan balasan ramah, ringkas, dan jelas dalam Bahasa Indonesia"
    }
  `;
}

export function buildBriefingPrompt(params: {
  type: BriefingType;
  profile: ProfileRow;
  tasks: TaskRow[];
}): string {
  const { type, profile, tasks } = params;
  const { dateStr, timeStr } = formatLocalTime(profile.timezone);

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
    Waktu saat ini: ${dateStr}, Jam: ${timeStr} (${profile.timezone || 'Asia/Jakarta'}).

    ${buildPersonalityBlock(profile)}

    TUGAS: ${instructionByType[type]}

    DATA TUGAS USER:
    ${summarizeTasksForPrompt(tasks)}

    BALAS HANYA DENGAN JSON VALID:
    {
      "action": "chat",
      "title": "Judul singkat briefing",
      "reply_message": "Isi briefing lengkap dalam format Markdown yang rapi, ringkas, dan mudah di-scan"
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
  const { dateStr } = formatLocalTime(profile.timezone);

  return `
    Kamu adalah asisten pribadi "${profile.assistant_name || 'Asisten'}" untuk "${profile.display_name || 'Bos'}".
    Tanggal: ${dateStr}.

    User perlu membalas atasan/klien secara cepat mengenai progres pekerjaannya.
    Scope laporan: "${scope}"${clientFilter ? `, filter klien/proyek: "${clientFilter}"` : ''}.

    DATA TUGAS TERKAIT:
    ${summarizeTasksForPrompt(tasks)}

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
