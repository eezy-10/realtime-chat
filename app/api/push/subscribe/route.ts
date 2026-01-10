import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabaseServer';

export async function POST(req: NextRequest) {
  try {
    const supabase = await createSupabaseServerClient();
    const { subscription, user_id } = await req.json();

    if (!subscription || !user_id) {
      return NextResponse.json({ error: 'Missing subscription or user_id' }, { status: 400 });
    }

    const { error } = await supabase
      .from('push_subscriptions')
      .upsert({ user_id, subscription }, { onConflict: 'user_id' });

    if (error) {
      console.error('Push subscription DB error:', error);
      return NextResponse.json({
        error: error.message,
        hint: "Make sure 'push_subscriptions' table exists in public schema."
      }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('Push subscription server error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
