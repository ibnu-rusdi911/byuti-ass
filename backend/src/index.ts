import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { createClient } from '@supabase/supabase-js'

type Bindings = {
  GEMINI_API_KEY: string
  SUPABASE_URL: string
  SUPABASE_ANON_KEY: string
}

interface ChatRequestBody {
  message: string
  task_context?: unknown[]
  user_name?: string
  assistant_name?: string
}

interface AiTaskInput {
  id?: string | number
  title?: string
  status?: string
  priority?: string
  tags?: string[]
  start_date?: string | null
  due_date?: string | null
  end_date?: string | null
  notes?: string
  external_links?: unknown[]
}

interface AiDecision {
  action: 'create' | 'update' | 'delete' | 'chat'
  tasks?: AiTaskInput[]
  reply_message: string
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>
    }
  }>
  error?: { message?: string }
}

const GEMINI_MODEL = 'gemini-3.5-flash-lite'
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models'

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  if (typeof error === 'object' && error !== null && 'message' in error) {
    return String((error as { message: unknown }).message)
  }
  return 'Unknown error'
}

const app = new Hono<{ Bindings: Bindings }>()

// Aktifkan CORS agar SvelteKit bisa memanggil API ini
app.use('/*', cors())

app.post('/api/chat', async (c) => {
  try {
    const { message, task_context, user_name, assistant_name } = await c.req.json<ChatRequestBody>()

    if (!message || !message.trim()) {
      return c.json({ success: false, reply: 'Pesan tidak boleh kosong.', error: 'Empty message' }, 400)
    }

    const supabase = createClient(c.env.SUPABASE_URL, c.env.SUPABASE_ANON_KEY)

    const now = new Date()
    const currentDate = now.toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'full' })
    const currentTime = now.toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta' })

    const systemInstruction = `
      Kamu adalah asisten Kanban pribadi bernama ${assistant_name || 'Asisten Kanban'}.
      Tugasmu adalah melayani dan membantu ${user_name || 'Bos'} mengelola pekerjaannya.

      INFORMASI KRUSIAL WAKTU:
      - Hari ini adalah: ${currentDate}, Jam: ${currentTime} WIB.
      - Jadikan waktu di atas sebagai titik nol (acuan) untuk kata "besok", "lusa", "nanti sore", dll.
      - Format tanggal wajib menggunakan ISO 8601 dengan offset zona waktu WIB (+07:00), format YYYY-MM-DDTHH:mm:ss+07:00.
        Contoh: "2026-08-21T09:00:00+07:00".

      INFORMASI DATABASE KANBAN SAAT INI:
      Berikut adalah daftar tugas user saat ini (format JSON):
      ${JSON.stringify(task_context ?? [])}
      
      Status: 'todo', 'doing', 'done', 'pending', 'archived'. 
      Prioritas: 'low', 'medium', 'high'.

      ATURAN:
      1. Untuk update/delete tugas tertentu, WAJIB sertakan "id" persis dari INFORMASI DATABASE KANBAN SAAT INI jika tersedia. Jika aksi untuk SEMUA tugas, isi "title" dengan "ALL".
      2. Jika user meminta rekap, ringkasan, atau bertanya tentang tugasnya, BACA "INFORMASI DATABASE KANBAN SAAT INI" di atas.
      3. Jawab pertanyaan user dengan ramah dan ringkas di dalam "reply_message".
      4. Jika user HANYA bertanya/meminta rekap (tanpa menyuruh membuat/mengubah/menghapus tugas), isi "action" dengan "chat" dan KOSONGKAN array "tasks".
      5. Jika user meminta menghapus/mengarsipkan tugas, gunakan "action": "delete".
      6. "tags" berisi array label kategori.
      7. Penjelasan waktu (gunakan format YYYY-MM-DDTHH:mm:ss+07:00):
         - start_date: Kapan mulai dikerjakan (isi otomatis dengan waktu saat ini JIKA tugas dipindah ke 'doing').
         - due_date: Tenggat waktu/deadline.
         - end_date: Kapan aktual selesai (isi otomatis dengan waktu saat ini JIKA tugas dipindah ke 'done').
      
      BALAS HANYA DENGAN JSON VALID. Struktur:
      {
        "action": "create" | "update" | "delete" | "chat",
        "tasks": [
          {
            "id": "id tugas dari konteks (opsional saat create)",
            "title": "Judul tugas atau 'ALL'",
            "status": "todo",
            "priority": "medium",
            "tags": ["tag1", "tag2"],
            "start_date": "...",
            "due_date": "...",
            "end_date": "...",
            "notes": "Deskripsi Markdown...",
            "external_links": ["url1"]
          }
        ],
        "reply_message": "Pesan balasanmu"
      }
    `

    const geminiUrl = `${GEMINI_API_BASE}/${GEMINI_MODEL}:generateContent?key=${c.env.GEMINI_API_KEY}`

    const geminiResponse = await fetch(geminiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemInstruction }] },
        contents: [{ parts: [{ text: message }] }],
        generationConfig: {
          response_mime_type: 'application/json'
        }
      })
    })

    const geminiData = (await geminiResponse.json()) as GeminiResponse
    const botResponseText = geminiData.candidates?.[0]?.content?.parts?.[0]?.text
    if (!botResponseText) {
      throw new Error('API Gemini bermasalah: ' + (geminiData.error?.message || 'Unknown error'))
    }

    const aiDecision = JSON.parse(botResponseText) as AiDecision
    const taskList = aiDecision.tasks || []

    if (aiDecision.action === 'create' && taskList.length > 0) {
      const insertPayload = taskList.map(({ id: _ignored, ...rest }) => rest)
      const { error } = await supabase.from('tasks').insert(insertPayload)
      if (error) throw error
    } else if ((aiDecision.action === 'update' || aiDecision.action === 'delete') && taskList.length > 0) {
      for (const task of taskList) {
        const finalStatus = aiDecision.action === 'delete' ? 'archived' : task.status

        const rawPayload: Record<string, unknown> = {
          status: finalStatus,
          priority: task.priority,
          tags: task.tags,
          notes: task.notes,
          start_date: task.start_date,
          due_date: task.due_date,
          end_date: task.end_date,
          external_links: task.external_links
        }

        const updatePayload = Object.fromEntries(
          Object.entries(rawPayload).filter(([, value]) => value !== undefined)
        )

        if (Object.keys(updatePayload).length === 0) continue

        let query = supabase.from('tasks').update(updatePayload)

        if (task.title === 'ALL') {
          query = query.not('id', 'is', null)
        } else if (task.id !== undefined && task.id !== null && String(task.id).trim() !== '') {
          query = query.eq('id', task.id)
        } else if (task.title) {
          query = query.ilike('title', `%${task.title}%`)
        } else {
          continue
        }

        const { error } = await query
        if (error) throw error
      }
    }

    return c.json({
      success: true,
      reply: aiDecision.reply_message,
      action_taken: aiDecision.action
    })
  } catch (error: unknown) {
    console.error(error)
    return c.json(
      { success: false, reply: 'Maaf bos, ada sistem yang error nih.', error: getErrorMessage(error) },
      500
    )
  }
})

// Endpoint Cek Koneksi + Test Ping ke Gemini AI
app.get('/api/ping', async (c) => {
  try {
    const geminiUrl = `${GEMINI_API_BASE}/${GEMINI_MODEL}:generateContent?key=${c.env.GEMINI_API_KEY}`

    const geminiResponse = await fetch(geminiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: 'Jawab dengan satu kata: OK' }] }]
      })
    })

    const geminiData = (await geminiResponse.json()) as GeminiResponse
    const aiReply = geminiData.candidates?.[0]?.content?.parts?.[0]?.text

    if (!aiReply) {
      return c.json(
        {
          status: 'online_with_warning',
          message: 'Hono menyala, tapi tes ke Gemini gagal!',
          error: geminiData.error?.message || 'Unknown Gemini error'
        },
        500
      )
    }

    return c.json({
      status: 'online',
      message: 'Hono dan Gemini AI berhasil terhubung dengan sempurna!',
      ai_test_response: aiReply.trim(),
      timestamp: new Date().toISOString()
    })
  } catch (error: unknown) {
    return c.json(
      {
        status: 'offline',
        message: 'Gagal melakukan tes ping ke Gemini AI',
        error: getErrorMessage(error)
      },
      500
    )
  }
})

export default app
