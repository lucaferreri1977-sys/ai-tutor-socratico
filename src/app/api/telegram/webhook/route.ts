import crypto from 'crypto';
import { getFirestoreDb } from '@/lib/firebase-admin';
import { isAdminAuthorized } from '@/lib/auth-check';
import {
  LIVE_CHATS_COLLECTION,
  LIVE_CHAT_TG_MAP_COLLECTION,
  type LiveChatDoc,
  type LiveChatMessage,
} from '@/app/api/live-chat/route';

export const runtime = 'nodejs';

function safeSecretEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

interface TelegramMessage {
  message_id: number;
  chat?: { id: number | string };
  text?: string;
  reply_to_message?: {
    message_id: number;
    text?: string;
  };
}

interface TelegramUpdate {
  message?: TelegramMessage;
}

async function sendTelegramReplyNotice(chatId: string | number, text: string, replyTo?: number) {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) return;
  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        ...(replyTo ? { reply_to_message_id: replyTo } : {}),
      }),
    });
  } catch {
    // ignore
  }
}

// Endpoint di registrazione rapida webhook (riservato esclusivamente all'Amministratore)
export async function GET(req: Request) {
  const url = new URL(req.url);
  const setup = url.searchParams.get('setup');

  if (setup === '1') {
    if (!isAdminAuthorized(req)) {
      return new Response(JSON.stringify({ ok: false, error: 'Non autorizzato.' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
    if (!token) {
      return new Response(
        JSON.stringify({ ok: false, error: 'TELEGRAM_BOT_TOKEN non configurata su Vercel.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const webhookUrl = 'https://www.socratetutor.it/api/telegram/webhook';
    const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
    const res = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: webhookUrl,
        ...(webhookSecret ? { secret_token: webhookSecret } : {}),
      }),
    });
    const data = await res.json();
    return new Response(JSON.stringify({ ok: res.ok, webhookUrl, telegram: data }), {
      status: res.ok ? 200 : 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  return new Response(JSON.stringify({ ok: true, status: 'Telegram webhook ready' }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

// Webhook chiamato da Telegram quando Luca risponde a un messaggio del bot
export async function POST(req: Request) {
  try {
    const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
    if (webhookSecret) {
      const incomingSecret = (req.headers.get('x-telegram-bot-api-secret-token') || '').trim();
      if (!incomingSecret || !safeSecretEqual(incomingSecret, webhookSecret)) {
        return new Response(JSON.stringify({ ok: false }), { status: 401 });
      }
    }

    const update = (await req.json()) as TelegramUpdate;
    const msg = update?.message;
    if (!msg || !msg.text || !msg.chat?.id) {
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }

    const adminChatId = process.env.TELEGRAM_CHAT_ID?.trim();
    if (!adminChatId || String(msg.chat.id) !== adminChatId) {
      // Ignora messaggi non provenienti dall'account Telegram di Luca
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }

    const replyText = msg.text.trim();
    if (!replyText || replyText.startsWith('/start')) {
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }

    const db = getFirestoreDb();
    let targetChatId: string | null = null;

    // 1. Lookup diretto tramite message_id del messaggio a cui Luca ha fatto "Rispondi"
    const repliedId = msg.reply_to_message?.message_id;
    if (repliedId) {
      const mapSnap = await db
        .collection(LIVE_CHAT_TG_MAP_COLLECTION)
        .doc(String(repliedId))
        .get();
      if (mapSnap.exists) {
        targetChatId = String(mapSnap.data()?.chatId || '');
      }
    }

    // 2. Fallback: estrae [#CODE] dal testo del messaggio a cui si sta rispondendo
    if (!targetChatId && msg.reply_to_message?.text) {
      const match = msg.reply_to_message.text.match(/\[#([A-Z0-9]+)\]/);
      if (match?.[1]) {
        const qSnap = await db
          .collection(LIVE_CHATS_COLLECTION)
          .where('shortCode', '==', match[1])
          .limit(1)
          .get();
        if (!qSnap.empty) {
          targetChatId = qSnap.docs[0].id;
        }
      }
    }

    if (!targetChatId) {
      await sendTelegramReplyNotice(
        adminChatId,
        'ℹ️ Per rispondere a un visitatore sul sito, fai "Rispondi" (Swipe) sul suo messaggio ricevuto qui.',
        msg.message_id
      );
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }

    const chatRef = db.collection(LIVE_CHATS_COLLECTION).doc(targetChatId);
    const chatSnap = await chatRef.get();
    if (!chatSnap.exists) {
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }

    const existing = chatSnap.data() as LiveChatDoc;
    const nowIso = new Date().toISOString();
    const lucaMsg: LiveChatMessage = {
      id: `luca-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sender: 'luca',
      text: replyText,
      createdAt: nowIso,
    };

    await chatRef.set(
      {
        updatedAt: nowIso,
        messages: [...(existing.messages || []), lucaMsg].slice(-80),
      },
      { merge: true }
    );

    await sendTelegramReplyNotice(
      adminChatId,
      `✅ Risposta inviata in diretta sul sito a ${existing.visitorName || existing.visitorEmail || `#${existing.shortCode}`}`,
      msg.message_id
    );

    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  } catch (err) {
    console.error('Telegram webhook POST error:', err);
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  }
}
