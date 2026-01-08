import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabaseServer';

export async function GET(req: NextRequest) {
  const supabase = createSupabaseServerClient();
  const { searchParams } = new URL(req.url);
  const conversation_id = searchParams.get('conversation_id');

  const { data: messages, error } = await supabase
    .from('messages')
    .select('*')
    .eq('conversation_id', conversation_id)
    .order('created_at', { ascending: true });

  if (error) return NextResponse.json({ error }, { status: 500 });
  return NextResponse.json(messages);
}

export async function POST(req: NextRequest) {
  const supabase = createSupabaseServerClient();
  const body = await req.json();

  const { conversation_id, sender_id, content } = body;

  const { data, error } = await supabase
    .from('messages')
    .insert({ conversation_id, sender_id, content })
    .select();

  if (error) return NextResponse.json({ error }, { status: 500 });

  return NextResponse.json(data[0]);
}