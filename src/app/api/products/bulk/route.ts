import { NextRequest, NextResponse } from 'next/server';
import { query, ensureInit, usdToCop } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (auth) return auth;
  await ensureInit();
  const body = await req.json();
  const { action } = body;

  if(action==='migration'){
    const {product_ids,choice}=body;
    if(!['pending','keep','skip'].includes(choice)||!Array.isArray(product_ids)||!product_ids.length||product_ids.length>200||product_ids.some(x=>typeof x!=='string'))
      return NextResponse.json({error:'Revisa los productos seleccionados.'},{status:422});
    const result=await query('UPDATE products SET migration_choice=$1 WHERE id=ANY($2::text[]) AND migration_choice IS NOT NULL',[choice,product_ids]);
    return NextResponse.json({success:true,updated:result.rowCount});
  }

  if (action === 'stock_update') {
    for (const u of (body.updates || [])) {
      await query('UPDATE products SET stock = $1, updated_at = NOW() WHERE id = $2', [u.new_stock, u.product_id]);
    }
    return NextResponse.json({ success: true });
  }

  if (action === 'status_update') {
    const { product_ids, status } = body;
    await query(`UPDATE products SET status = $1, updated_at = NOW() WHERE id = ANY($2)`, [status, product_ids]);
    return NextResponse.json({ success: true });
  }

  if (action === 'delete') {
    await query(`DELETE FROM products WHERE id = ANY($1) AND migration_choice IS DISTINCT FROM 'keep'`, [body.product_ids]);
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ success: false, error: 'Acción no reconocida' }, { status: 400 });
}
