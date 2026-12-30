export const dynamic = 'force-dynamic';
import { Metadata } from 'next';
import ShopPage from '@/components/JarvisStore';

const BASE = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.latiendadecomics.com';

import {catalog} from '@/modules/catalog/store';
import {ensureInit} from '@/lib/db';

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
  const rows=await catalog('',24);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(homeJsonLd) }} />
      <ShopPage initial={rows} live />
    </>
  );
}
