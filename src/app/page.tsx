export const dynamic = 'force-dynamic';
import { Metadata } from 'next';
import ShopPage from '@/components/JarvisStore';

const BASE = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.latiendadecomics.com';

import {catalog} from '@/modules/catalog/store';
import {ensureInit} from '@/lib/db';

const title='La Tienda de Comics | Marvel Comics y DC Comics en Colombia';
const description='Tienda de cómics en Colombia. Compra cómics y novelas gráficas de Marvel Comics y DC Comics. Consulta ediciones de Batman y Spider-Man, precios en pesos y envíos.';
export const metadata: Metadata = {
  title:{absolute:title}, description,
  keywords:['tienda de cómics','tienda comics','tienda de cómics Colombia','tienda de cómics en Colombia','Marvel Comics','DC Comics','comprar cómics de Batman en Colombia','comprar cómics de Spider-Man en Colombia','novelas gráficas de DC y Marvel en Colombia','tienda comics online colombia','comprar cómics DC en Colombia','comprar cómics Marvel en Colombia'],
  alternates:{canonical:BASE},
  openGraph:{title,description,url:BASE,images:[{url:BASE+'/logo.webp',alt:'La Tienda de Comics'}]},
  twitter:{card:'summary',title,description,images:[BASE+'/logo.webp']},
};

const homeJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'OnlineStore', '@id':BASE+'/#tienda', foundingDate:'2012', award:'Mejor e-commerce de Latinoamérica 2018',
  subjectOf:BASE+'/nuestra-historia',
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
