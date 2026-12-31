import {invalidLaunchDate,dateError} from '@/lib/launch-date';
import {preparePesoPrice} from '@/lib/pesoPrice';
import {detectUniverse,isUniverse,supplierFromUrl,merchandise} from '@/lib/universes';
import { NextRequest, NextResponse } from 'next/server';
import { withTransaction, query, ensureInit, usdToCop, getExchangeRate } from '@/lib/db';
import { getAdminSessionFromRequest, requireAdmin } from '@/lib/auth';
import { v4 as uuid } from 'uuid';
import slugify from 'slugify';
import { parseProduct } from '@/modules/catalog/mapper';

export async function GET(req: NextRequest) {
  await ensureInit();
  const { searchParams } = new URL(req.url);
  const page = parseInt(searchParams.get('page') || '1');
  const limit = parseInt(searchParams.get('limit') || '20');
  const category = searchParams.get('category');
  const status = searchParams.get('status') || 'published';
  const supplier = searchParams.get('supplier');
  const stock = searchParams.get('stock');
  const media = searchParams.get('media');
  const search = searchParams.get('search');
  const offset = (page - 1) * limit;

  const conditions: string[] = [];
  const params: any[] = [];
  let idx = 1;

  const isAdmin = Boolean(await getAdminSessionFromRequest(req));
  if (!isAdmin) {
    conditions.push(`p.status = $${idx++}`); params.push('published');
  } else if (status && status !== 'all') {
    conditions.push(`p.status = $${idx++}`); params.push(status);
  }
  const migration=searchParams.get('migration');
  if(isAdmin && migration==='legacy') conditions.push('p.migration_choice IS NOT NULL');
  if(isAdmin && migration && ['pending','keep','skip'].includes(migration)){
    conditions.push('p.migration_choice=$'+idx++);params.push(migration);
  }
  const universe=searchParams.get('universe');
  if(isAdmin&&universe==='pending')conditions.push('p.universe IS NULL');
  if(isUniverse(universe)){conditions.push('p.universe=$'+idx++);params.push(universe)}
  if (category) { conditions.push(`p.category = $${idx++}`); params.push(category); }
  if (supplier) { conditions.push(`p.supplier = $${idx++}`); params.push(supplier); }
  if (stock === 'low') { conditions.push('p.stock BETWEEN 1 AND 3'); }
  if (stock === 'out') { conditions.push('p.stock <= 0'); }
  if (media === 'missing') { conditions.push('NOT EXISTS (SELECT 1 FROM product_images missing_pi WHERE missing_pi.product_id = p.id)'); }
  if (search) {
    conditions.push(`(p.title ILIKE $${idx} OR p.description ILIKE $${idx+1})`);
    params.push(`%${search}%`, `%${search}%`); idx += 2;
  }
  const featuredOnly = searchParams.get('featured') === 'true';
  if (featuredOnly) { conditions.push(`p.featured = true`); }

  const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';

  const totalRes = await query(`SELECT COUNT(*) as c FROM products p ${where}`, params);
  const total = parseInt(totalRes.rows[0].c);

  const rows = await query(`
    SELECT p.*,
      json_agg(json_build_object('id', pi.id, 'url', pi.url, 'alt', pi.alt, 'is_primary', pi.is_primary, 'sort_order', pi.sort_order)
        ORDER BY pi.is_primary DESC, pi.sort_order ASC) FILTER (WHERE pi.id IS NOT NULL) as images_json
    FROM products p
    LEFT JOIN product_images pi ON pi.product_id = p.id
    ${where}
    GROUP BY p.id
    ORDER BY p.featured DESC, p.created_at DESC
    LIMIT $${idx} OFFSET $${idx+1}
  `, [...params, limit, offset]);

  const products = rows.rows.map(parseProduct);

  return NextResponse.json({ success: true, data: { items: products, total, page, per_page: limit, total_pages: Math.ceil(total / limit) } });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (auth) return auth;
  await ensureInit();

  const body = await req.json();
  if (invalidLaunchDate(body.preventa_launch_date)) return NextResponse.json({error:dateError},{status:422});
  const invalid = await preparePesoPrice(body,true);
  if (invalid) return NextResponse.json({error:invalid},{status:422});
  const universe=body.universe==='Revisar'?null:body.universe||detectUniverse([body.title,body.publisher,body.franchise].join(' '));
  if (body.status==='published'&&!isUniverse(universe))return NextResponse.json({error:'Selecciona DC o Marvel antes de publicar.'},{status:422});
  if (merchandise.test(body.title)||!['comics','libros','manga','novela_grafica'].includes(body.category||'comics'))return NextResponse.json({error:'Solo se admiten libros y cómics.'},{status:422});
  if(body.supplier && body.supplier!=='manual' && supplierFromUrl(body.supplier_url)!==body.supplier)return NextResponse.json({error:'El proveedor y la URL no coinciden.'},{status:422});
  if(body.supplier_url&&!supplierFromUrl(body.supplier_url))return NextResponse.json({error:'Proveedor no admitido.'},{status:422});
  if(body.supplier_url && (await query('SELECT 1 FROM products WHERE supplier_url=$1 LIMIT 1',[body.supplier_url])).rowCount)return NextResponse.json({error:'Esa URL ya está en el catálogo.'},{status:409});
  const id = uuid();
  const slug = await generateUniqueSlug(body.slug || body.title);
  // Use price_cop from body if provided (already calculated with margin+MP fee), else auto-convert
  const priceCop = body.price_cop;

  // Ensure new columns exist (safe to run on every POST)
  await query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS affiliate_url TEXT`).catch(() => {});
  await query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS tags JSONB DEFAULT '[]'`).catch(() => {});
  await query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS delivery_type TEXT DEFAULT 'standard'`).catch(() => {});
  await query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS margin_percent NUMERIC DEFAULT 15`).catch(() => {});
  await query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS installments_enabled BOOLEAN DEFAULT FALSE`).catch(() => {});
  await query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS installments_options JSONB DEFAULT '[3,6]'`).catch(() => {});
  await query(`ALTER TABLE products ADD COLUMN IF NOT EXISTS show_coupon_banner BOOLEAN DEFAULT FALSE`).catch(() => {});

  await withTransaction(async client=>{
  await client.query(`
    INSERT INTO products (id, slug, title, title_en, description, description_en,
      price_usd, price_usd_original, price_cop, price_old_usd, category, supplier,
      supplier_url, affiliate_url, supplier_sku, stock, status,
      preventa_enabled, preventa_percent, preventa_launch_date,
      delivery_type, margin_percent,
      installments_enabled, installments_options, show_coupon_banner,
      tags, meta_title, meta_description, seo_keywords,
      publisher, author, year, isbn, characters, franchise, fixed_cop, universe, discount_percent, price_old_cop, show_usd)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32,$33,$34,$35,$36,$37,$38,$39,$40)
  `, [
    id, slug, body.title, body.title_en || null, body.description || '', body.description_en || null,
    body.price_usd, body.price_usd_original || null, priceCop, body.price_old_usd || null,
    body.category || 'comics', body.supplier || 'manual',
    body.supplier_url || null, body.affiliate_url || null, body.supplier_sku || null,
    body.stock !== undefined ? body.stock : 1, body.status || 'draft',
    body.preventa_enabled || false, body.preventa_percent || 25, body.preventa_launch_date || null,
    body.delivery_type || '8-15', body.margin_percent || 15,
    body.installments_enabled || false, JSON.stringify(body.installments_options || [3, 6]), body.show_coupon_banner || false,
    JSON.stringify(body.tags || []),
    body.meta_title || null, body.meta_description || null,
    JSON.stringify(body.seo_keywords || []),
    body.publisher || null, body.author || null, body.year || null, body.isbn || null,
    JSON.stringify(body.characters || []), body.franchise || null, body.fixed_cop===true,isUniverse(universe)?universe:null,body.discount_percent||0,body.price_old_cop||null,body.show_usd!==false,
  ]);

  if (body.images?.length) {
    for (let i = 0; i < body.images.length; i++) {
      const img = body.images[i];
      await client.query('INSERT INTO product_images (id, product_id, url, alt, is_primary, sort_order) VALUES ($1,$2,$3,$4,$5,$6)',
        [uuid(), id, img.url, img.alt || '', i === 0, i]);
    }
  }

  });
  return NextResponse.json({ success: true, data: { id, slug } }, { status: 201 });
}

async function generateUniqueSlug(title: string): Promise<string> {
  const base = slugify(title, { lower: true, strict: true });
  let slug = base;
  let i = 1;
  while (true) {
    const r = await query('SELECT id FROM products WHERE slug = $1', [slug]);
    if (!r.rows.length) break;
    slug = `${base}-${i++}`;
  }
  return slug;
}
