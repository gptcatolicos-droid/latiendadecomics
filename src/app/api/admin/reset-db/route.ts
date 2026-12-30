import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { query, ensureInit } from '@/lib/db';

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (auth) return auth;
  await ensureInit();
  await query("UPDATE products SET status='draft',updated_at=NOW() WHERE status='published'");
  return NextResponse.json({success:true});
}
