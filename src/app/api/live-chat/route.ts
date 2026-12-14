import { getFirestoreDb } from '@/lib/firebase-admin';
import { checkPublicRateLimit, rateLimitExceededResponse } from '@/lib/rate-limit';

export const runtime = 'nodejs';

export const LIVE_CHATS_COLLECTION = 'tutor_live_chats';
export const LIVE_CHAT_TG_MAP_COLLECTION = 'tutor_live_chat_tg_map';

export interface LiveChatMessage {
  id: string;
  sender: 'visitor' | 'luca';
  text: string;
  createdAt: string;
}

export interface LiveChatDoc {
  id: string;
  shortCode: string;
  visitorName?: string;
  visitorEmail?: string;
  createdAt: string;
  updatedAt: string;
  messages: LiveChatMessage[];
}

function makeShortCode(chatId: string): string {
  return chatId.replace(/[^a-zA-Z0-9]/g, '').slice(-5).toUpperCase() || 'CHAT1';
}

async function sendToTelegram(params: {
  chatId: string;
  shortCode: string;
  visitorName?: string;
  visitorEmail?: string;
  text: string;
}): Promise<{ ok: boolean; telegramMessageId?: number }> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const adminChatId = process.env.TELEGRAM_CHAT_ID?.trim();
  if (!token || !adminChatId) {
    return { ok: false };
  }

  const whoParts: string[] = [];
  if (params.visitorName) whoParts.push(params.visitorName);
  if (params.visitorEmail) whoParts.push(params.visitorEmail);
  const whoLine = whoParts.length > 0 ? whoParts.join(' • ') : 'Visitatore anonimo';

  const tgText = [
    `💬 Chat Socrate [#${params.shortCode}]`,
    `👤 ${whoLine}`,
    ``,
    params.text,
    ``,
    `↩️ Fai RISPONDI a questo messaggio per rispondere in diretta sul sito`,
  ].join('\n');

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: adminChatId,
        text: tgText,
      }),
    });
    if (!res.ok) {
      console.error('Telegram sendMessage failed:', await res.text());
      return { ok: false };
    }
    const json = (await res.json()) as { ok?: boolean; result?: { message_id?: number } };
    return {
      ok: Boolean(json.ok),
      telegramMessageId: json.result?.message_id,
    };
  } catch (err) {
    console.error('Telegram sendMessage error:', err);
    return { ok: false };
  }
}

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function sendFallbackEmail(params: {
  visitorName?: string;
  visitorEmail?: string;
  text: string;
}) {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return;
  const fromEmail =
    process.env.WAITLIST_FROM_EMAIL?.trim() || 'Socrate <info@socratetutor.it>';
  const notifyEmail = process.env.WAITLIST_NOTIFY_EMAIL?.trim() || 'info@socratetutor.it';

  try {
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [notifyEmail],
        reply_to: params.visitorEmail || notifyEmail,
        subject: `💬 Messaggio live chat su Socrate da ${params.visitorName || params.visitorEmail || 'Visitatore'}`,
        html: `<p><strong>Nome:</strong> ${escapeHtml(params.visitorName || 'Non indicato')}</p><p><strong>Email:</strong> ${escapeHtml(params.visitorEmail || 'Non indicata')}</p><p style="white-space:pre-wrap;">${escapeHtml(params.text)}</p>`,
      }),
    });
  } catch (err) {
    console.error('Fallback email error:', err);
  }
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const chatId = (url.searchParams.get('chatId') || '').trim();

  if (!chatId || chatId.length < 6 || chatId.length > 80) {
    return new Response(JSON.stringify({ messages: [] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const db = getFirestoreDb();
    const snap = await db.collection(LIVE_CHATS_COLLECTION).doc(chatId).get();
    if (!snap.exists) {
      return new Response(JSON.stringify({ messages: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    const data = snap.data() as LiveChatDoc;
    return new Response(
      JSON.stringify({
        chatId: data.id,
        visitorName: data.visitorName || '',
        visitorEmail: data.visitorEmail || '',
        messages: Array.isArray(data.messages) ? data.messages : [],
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
        },
      }
    );
  } catch (err) {
    console.error('Live chat GET error:', err);
    return new Response(JSON.stringify({ messages: [] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

export async function POST(req: Request) {
  const rl = checkPublicRateLimit(req, 'live-chat', 20, 10 * 60 * 1000);
  if (!rl.allowed) return rateLimitExceededResponse(rl.retryAfterSec);

  try {
    const body = (await req.json()) as {
      chatId?: string;
      visitorName?: string;
      visitorEmail?: string;
      text?: string;
    };

    const chatId = String(body.chatId || '').trim().slice(0, 80);
    const text = String(body.text || '').trim().slice(0, 1500);
    const visitorName = String(body.visitorName || '').trim().slice(0, 80);
    const visitorEmail = String(body.visitorEmail || '').trim().toLowerCase().slice(0, 120);

    if (!chatId || chatId.length < 6) {
      return new Response(JSON.stringify({ error: 'Sessione chat non valida.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (!text) {
      return new Response(JSON.stringify({ error: 'Scrivi un messaggio prima di inviare.' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const db = getFirestoreDb();
    const ref = db.collection(LIVE_CHATS_COLLECTION).doc(chatId);
    const snap = await ref.get();
    const nowIso = new Date().toISOString();
    const shortCode = makeShortCode(chatId);

    const newMsg: LiveChatMessage = {
      id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sender: 'visitor',
      text,
      createdAt: nowIso,
    };

    const existing = snap.exists ? (snap.data() as LiveChatDoc) : null;
    const mergedName = visitorName || existing?.visitorName || '';
    const mergedEmail = visitorEmail || existing?.visitorEmail || '';
    const updatedMessages = [...(existing?.messages || []), newMsg].slice(-80);

    await ref.set(
      {
        id: chatId,
        shortCode,
        visitorName: mergedName,
        visitorEmail: mergedEmail,
        createdAt: existing?.createdAt || nowIso,
        updatedAt: nowIso,
        messages: updatedMessages,
      },
      { merge: true }
    );

    const tgRes = await sendToTelegram({
      chatId,
      shortCode,
      visitorName: mergedName,
      visitorEmail: mergedEmail,
      text,
    });

    if (tgRes.ok && tgRes.telegramMessageId) {
      await db
        .collection(LIVE_CHAT_TG_MAP_COLLECTION)
        .doc(String(tgRes.telegramMessageId))
        .set({
          chatId,
          shortCode,
          createdAt: nowIso,
        });
    } else {
      // Se Telegram non è ancora configurato su Vercel, invia comunque via email per non perdere nessun messaggio
      await sendFallbackEmail({
        visitorName: mergedName,
        visitorEmail: mergedEmail,
        text,
      });
    }

    return new Response(
      JSON.stringify({
        ok: true,
        deliveredToTelegram: tgRes.ok,
        messages: updatedMessages,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error('Live chat POST error:', err);
    return new Response(
      JSON.stringify({ error: 'Errore invio messaggio. Puoi scrivermi a info@socratetutor.it.' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
