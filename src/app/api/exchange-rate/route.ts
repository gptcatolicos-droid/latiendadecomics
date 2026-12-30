import { NextRequest, NextResponse } from 'next/server';
import { officialTrm } from '@/lib/trm';
import { query, ensureInit, withTransaction } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';

export async function GET() {
  await ensureInit();
  const r = await query('SELECT * FROM exchange_rates ORDER BY id DESC LIMIT 1');
  return NextResponse.json({ success: true, data: r.rows[0] });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (auth) return auth;
  await ensureInit();
  const body = await req.json().catch(()=>({}));
  const cop=body.manual?Number(body.usd_to_cop):await officialTrm();
  if(!cop || !Number.isFinite(cop) || cop<=0) return NextResponse.json({success:false,error:'No se pudo validar la tasa. Se conservan los precios.'},{status:422});
  const updated=await withTransaction(async client=>{
    await client.query('UPDATE exchange_rates SET usd_to_cop=$1, updated_at=NOW() WHERE id=(SELECT MAX(id) FROM exchange_rates)',[cop]);
    const result=await client.query('UPDATE products SET price_cop=ROUND(price_usd * $1), price_old_cop=CASE WHEN discount_percent>0 THEN ROUND(price_old_usd * $1) END WHERE NOT fixed_cop',[cop]);
    return result.rowCount;
  });
  return NextResponse.json({success:true,updated,data:{usd_to_cop:cop}});
}
