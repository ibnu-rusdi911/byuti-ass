import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { createClient } from '@supabase/supabase-js'

// Definisikan Environment Variables (yang ada di docker-compose / .dev.vars)
type Bindings = {
  GEMINI_API_KEY: string
  SUPABASE_URL: string
  SUPABASE_ANON_KEY: string
}

const app = new Hono<{ Bindings: Bindings }>()

// Aktifkan CORS agar Svelte (localhost:5173) bisa nembak API ini
app.use('/*', cors())

app.post('/api/chat', async (c) => {
  try {
    const { message,task_context,user_name, assistant_name } = await c.req.json()

    // 1. Inisialisasi Supabase Client
    const supabase = createClient(c.env.SUPABASE_URL, c.env.SUPABASE_ANON_KEY)
    // AMBIL WAKTU LOKAL SAAT INI (WIB)
    const now = new Date();
    const currentDate = now.toLocaleDateString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'full' });
    const currentTime = now.toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta' });

    const systemInstruction = `
      Kamu adalah asisten Kanban pribadi bernama ${assistant_name || 'Asisten Kanban'}.
      Tugasmu adalah melayani dan membantu ${user_name || 'Bos'} mengelola pekerjaannya.

      INFORMASI KRUSIAL WAKTU:
      - Hari ini adalah: ${currentDate}, Jam: ${currentTime} WIB.
      - Jadikan waktu di atas sebagai titik nol (acuan) untuk kata "besok", "lusa", "nanti sore", dll.
      - Format tanggal wajib menggunakan ISO 8601 dengan offset zona waktu WIB (+07:00). 
        Contoh: "2026-08-21T09:00:00+07:00".

      INFORMASI DATABASE KANBAN SAAT INI:
      Berikut adalah daftar tugas user saat ini (format JSON):
      ${JSON.stringify(task_context)}
      
      Status: 'todo', 'doing', 'done', 'pending', 'archived'. 
      Prioritas: 'low', 'medium', 'high'.

      ATURAN:
      1. Jika aksi untuk SEMUA tugas, isi "title" dengan "ALL".
      2. Jika user meminta rekap, ringkasan, atau bertanya tentang tugasnya, BACA "INFORMASI DATABASE KANBAN SAAT INI" di atas.
      3. Jawab pertanyaan user dengan ramah dan ringkas di dalam "reply_message".
      4. Jika user HANYA bertanya/meminta rekap (tanpa menyuruh membuat/mengubah/menghapus tugas), isi "action" dengan "chat" dan KOSONGKAN array "tasks".
      5. "tags" berisi array label kategori.
      6. Penjelasan waktu (Gunakan format YYYY-MM-DDTHH:mm:ssZ):
         - start_date: Kapan mulai dikerjakan (isi otomatis dengan waktu saat ini JIKA tugas dipindah ke 'doing').
         - due_date: Tenggat waktu/deadline.
         - end_date: Kapan aktual selesai (isi otomatis dengan waktu saat ini JIKA tugas dipindah ke 'done').
      
      BALAS HANYA DENGAN JSON VALID. Struktur:
      {
        "action": "create" | "update" | "chat",
        "tasks": [
          {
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

    // 3. Tembak API Gemini (Menggunakan REST Fetch agar ringan di Edge Worker)
    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${c.env.GEMINI_API_KEY}`
    
    const geminiResponse = await fetch(geminiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemInstruction }] },
        contents: [{ parts: [{ text: message }] }],
        generationConfig: {
          response_mime_type: "application/json" // Paksa Gemini balas JSON murni
        }
      })
    })

    const geminiData = await geminiResponse.json()
    // Tambahkan pengecekan ini:
    if (!geminiData.candidates) {
      // Console.error("Gemini Error:", geminiData);
      throw new Error("API Gemini bermasalah: " + (geminiData.error?.message || "Unknown error"));
    }
    const botResponseText = geminiData.candidates[0].content.parts[0].text
    
    // 4. Parse JSON dari Gemini
    const aiDecision = JSON.parse(botResponseText)
    const taskList = aiDecision.tasks || [];

    // Eksekusi DB hanya jika aksinya BUKAN 'chat'
    if (aiDecision.action === 'create' && taskList.length > 0) {
      const { error } = await supabase.from('tasks').insert(taskList);
      if (error) throw error;
    } 
    else if ((aiDecision.action === 'update' || aiDecision.action === 'delete') && taskList.length > 0) {
      for (const task of taskList) {
        const finalStatus = aiDecision.action === 'delete' ? 'archived' : task.status;
        
        const updatePayload = {
          status: finalStatus,
          priority: task.priority,
          tags: task.tags,
          notes: task.notes,
          start_date: task.start_date,
          due_date: task.due_date,
          end_date: task.end_date,
          external_links: task.external_links
        };

        Object.keys(updatePayload).forEach(key => updatePayload[key] === undefined && delete updatePayload[key]);
        let query = supabase.from('tasks').update(updatePayload);

        if (task.title !== 'ALL') {
          query = query.ilike('title', `%${task.title}%`);
        } else {
          query = query.not('id', 'is', null);
        }

        const { error } = await query;
        if (error) throw error;
      }
    }

    // Return response
    return c.json({
      success: true,
      reply: aiDecision.reply_message,
      action_taken: aiDecision.action
    })

  } catch (error) {
    console.error(error)
    return c.json({ success: false, reply: "Maaf bos, ada sistem yang error nih.", error: error.message }, 500)
  }
})

// Endpoint Cek Koneksi + Test Ping ke Gemini AI
app.get('/api/ping', async (c) => {
  try {
    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${c.env.GEMINI_API_KEY}`
    
    // Kirim prompt super ringan untuk ngetes respon AI
    const geminiResponse = await fetch(geminiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: "Jawab dengan satu kata: OK" }] }]
      })
    })

    const geminiData = await geminiResponse.json()
    
    if (!geminiData.candidates) {
      return c.json({
        status: 'online_with_warning',
        message: 'Hono menyala, tapi tes ke Gemini gagal!',
        error: geminiData.error?.message || 'Unknown Gemini error'
      }, 500)
    }

    const aiReply = geminiData.candidates[0].content.parts[0].text

    return c.json({ 
      status: 'online', 
      message: 'Hono dan Gemini AI berhasil terhubung dengan sempurna!',
      ai_test_response: aiReply.trim(),
      timestamp: new Date().toISOString()
    })

  } catch (error: any) {
    return c.json({ 
      status: 'offline', 
      message: 'Gagal melakukan tes ping ke Gemini AI', 
      error: error.message 
    }, 500)
  }
})

export default app