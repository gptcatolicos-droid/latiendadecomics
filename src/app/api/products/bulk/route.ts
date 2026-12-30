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

  if (action === 'price_update') {
    const { type, value, apply_to, category, product_ids } = body;
    let rows;
    if (apply_to === 'category' && category) {
      rows = await query('SELECT id, CASE WHEN discount_percent>0 THEN price_old_usd ELSE price_usd END AS price_usd FROM products WHERE category = $1', [category]);
    } else if (apply_to === 'selected' && product_ids?.length) {
      rows = await query(`SELECT id, CASE WHEN discount_percent>0 THEN price_old_usd ELSE price_usd END AS price_usd FROM products WHERE id = ANY($1)`, [product_ids]);
    } else {
      rows = await query('SELECT id, CASE WHEN discount_percent>0 THEN price_old_usd ELSE price_usd END AS price_usd FROM products');
    }
    for (const p of rows.rows) {
      const newPrice = type === 'percentage'
        ? Math.round(parseFloat(p.price_usd) * (1 + value / 100) * 100) / 100
        : Math.round((parseFloat(p.price_usd) + value) * 100) / 100;
      const cop = await usdToCop(newPrice);
      await query('UPDATE products SET price_usd=round($1::numeric*(100-discount_percent)/100,2), price_cop=round($2::numeric*(100-discount_percent)/100), price_old_cop=CASE WHEN discount_percent>0 THEN $2::integer END,price_old_usd=CASE WHEN discount_percent>0 THEN $1::numeric END,updated_at = NOW() WHERE id = $3', [newPrice, cop, p.id]);
    }
    return NextResponse.json({ success: true, updated: rows.rows.length });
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
