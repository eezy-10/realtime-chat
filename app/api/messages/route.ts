import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabaseServer';
import webpush from 'web-push';

// Configuration for web-push (Use environment variables in production)
const vapidDetails = {
  publicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || 'BKhMypJLeFw8o6Yi6py-5zeDBTToZR_XLRfnl2AdZ7Gg2pQeEVGl6RkbeLhQp8oPRw1vjEDLMjq6L6X3kKU5bO0',
  privateKey: process.env.VAPID_PRIVATE_KEY || '0p_qhYZK2sdWHzk8MTlxDYTSsD1tb531fKiVcXnD2C0',
  subject: 'mailto:admin@example.com'
};

try {
  if (vapidDetails.publicKey && vapidDetails.privateKey) {
    webpush.setVapidDetails(
      vapidDetails.subject,
      vapidDetails.publicKey,
      vapidDetails.privateKey
    );
  }
} catch (e) {
  console.error("Web Push Config Error:", e);
}

export async function GET(req: NextRequest) {
  const supabase = await createSupabaseServerClient();
  const { searchParams } = new URL(req.url);
  const conversation_id = searchParams.get('conversation_id');

  const { data: messages, error } = await supabase
    .from('messages')
    .select('*')
    .eq('conversation_id', conversation_id)
    .order('created_at', { ascending: true });

  if (error) return NextResponse.json({ error }, { status: 500 });
  return NextResponse.json(messages || []);
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createSupabaseServerClient();
    const body = await req.json();
    const { conversation_id, sender_id, content, recipient_id } = body;

    if (!conversation_id || !sender_id || !content) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('messages')
      .insert({ conversation_id, sender_id, content })
      .select();

    if (error) {
      console.error('Message DB Error:', error);
      return NextResponse.json({
        error: error.message,
        hint: "Check if 'messages' table exists with columns: conversation_id, sender_id, content"
      }, { status: 500 });
    }

    const newMessage = data?.[0];

    // Send Push Notification to recipient (Non-blocking)
    if (recipient_id) {
      supabase
        .from('push_subscriptions')
        .select('subscription')
        .eq('user_id', recipient_id)
        .then(({ data: subs }) => {
          if (subs && subs.length > 0) {
            const payload = JSON.stringify({
              title: 'New Message',
              body: content,
              url: `/chat?id=${conversation_id}`
            });

            subs.forEach(sub => {
              try {
                webpush.sendNotification(sub.subscription as any, payload).catch(err => {
                  console.error('Error sending push notification:', err);
                });
              } catch (e) {
                console.error('Push error:', e);
              }
            });
          }
        });
    }

    return NextResponse.json(newMessage);
  } catch (err: any) {
    console.error('Message Sending Server Error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}