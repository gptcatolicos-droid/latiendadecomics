export const dynamic = 'force-dynamic';
import { Metadata } from 'next';
import ShopPage from '@/components/ShopPage';

const BASE = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.latiendadecomics.com';

import {merchandise} from '@/lib/universes';
import {ensureInit,query} from '@/lib/db';

const title='La Tienda de Comics | Cómics DC y Marvel en Colombia';
const description='Encuentra cómics y novelas gráficas de DC y Marvel en Colombia. Consulta novedades, precios en pesos y tiempos de entrega de cada edición.';
export const metadata: Metadata = {
  title:{absolute:title}, description,
  keywords:['tienda comics','tienda comics online colombia','comprar cómics DC en Colombia','comprar cómics Marvel en Colombia'],
  alternates:{canonical:BASE},
  openGraph:{title,description,url:BASE,images:[{url:BASE+'/logo.webp',alt:'La Tienda de Comics'}]},
  twitter:{card:'summary',title,description,images:[BASE+'/logo.webp']},
};

const homeJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'OnlineStore',
  name: 'La Tienda de Comics',
  url: BASE,
  description,
  image: `${BASE}/logo.webp`,
};

export default async function HomePage() {
  await ensureInit();
  const {rows}=await query(`SELECT p.show_usd,p.id,p.slug,p.title,p.supplier,p.affiliate_url,p.category,p.description,p.price_cop,p.price_usd::float8,p.price_old_cop,
    p.discount_percent,p.preventa_enabled,p.preventa_launch_date,p.delivery_type,
    (SELECT url FROM product_images WHERE product_id=p.id ORDER BY is_primary DESC,sort_order LIMIT 1) AS image
    FROM products p WHERE p.status='published' AND p.slug<>'' AND p.category IN ('comics','manga','novela_grafica','libros','book','books')
    AND p.title !~* $1
    ORDER BY p.created_at DESC,p.id LIMIT 8`,[merchandise.source.replaceAll('\\b','\\y')]);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(homeJsonLd) }} />
      <ShopPage recent={rows} />
    </>
  );
}
