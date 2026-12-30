import { NextRequest, NextResponse } from 'next/server';
import {detectUniverse} from '@/lib/universes';
import { officialTrm } from '@/lib/trm';
import { requireAdmin } from '@/lib/auth';
import { importFromUrl, calculateSellingPrice } from '@/lib/importer';
import { getExchangeRate, getSetting, ensureInit } from '@/lib/db';

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (auth) return auth;

  await ensureInit();
  const { url } = await req.json();
  if (!url) return NextResponse.json({ success: false, error: 'URL requerida' }, { status: 400 });

  try {
    const imported = await importFromUrl(url);
    const trm = await officialTrm();
    const rate = trm || Number((await getExchangeRate()).usd_to_cop);

    // Read margin from DB settings (what admin configured)
    const settingVal = await getSetting('default_margin_percent');
    const marginPercent = Number(settingVal)>=45 && Number(settingVal)<=50 ? Number(settingVal) : 48;

    // No extra shipping markup - shipping is a separate line item at checkout
    const sellingPrice = calculateSellingPrice(
      imported.price_original,
      imported.price_original_currency,
      marginPercent,
      0,   // $0 shipping included in price - separate at checkout
      rate,
    );

    const priceCop = Math.round(sellingPrice * rate);

    return NextResponse.json({
      success: true,
      data: {
        ...imported,
        universe:detectUniverse([imported.title,imported.publisher,imported.franchise].join(' ')),
        trm_verified: Boolean(trm),
        cost_usd: imported.price_original_currency === "COP" ? imported.price_original/rate : imported.price_original,
        price_selling_usd: sellingPrice,
        price_cop: priceCop,
        margin_percent: marginPercent,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message || 'Error al importar' }, { status: 422 });
  }
}
