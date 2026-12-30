export const dynamic = 'force-dynamic';
import { Metadata } from 'next';
import ShopPage from '@/components/ShopPage';

const BASE = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.latiendadecomics.com';

export const metadata: Metadata = {
  title: { absolute: 'La Tienda de Comics | Cómics y manga en Colombia' },
  description: 'La mejor tienda de cómics de Colombia. Compra cómics Marvel, DC, Manga japonés y figuras Iron Studios. Busca con Jarvis IA. Envíos a Bogotá, Medellín, Cali y toda Colombia.',
  keywords: [
    'tienda de comics colombia', 'comprar comics colombia', 'comics marvel colombia',
    'comics dc colombia', 'manga colombia', 'figuras iron studios colombia',
    'tienda comics bogota', 'tienda comics online colombia',
    'batman comics colombia', 'spider-man colombia', 'dragon ball manga colombia',
  ],
  alternates: { canonical: BASE },
  openGraph: {
    title: 'La Tienda de Comics — Cómics Marvel, DC, Manga y Figuras Colombia',
    description: 'Tu tienda de cómics en Colombia. Marvel, DC, Manga y figuras coleccionables. Jarvis IA te ayuda a encontrar lo que buscas.',
    url: BASE,
    images: [{ url: `${BASE}/logo.webp`, width: 400, height: 400, alt: 'La Tienda de Comics Colombia' }],
  },
};

const homeJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'OnlineStore',
  name: 'La Tienda de Comics',
  url: BASE,
  description: 'Tienda especializada en cómics Marvel, DC, Manga y figuras coleccionables en Colombia.',
  image: `${BASE}/logo.webp`,
};

export default function HomePage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(homeJsonLd) }} />
      <ShopPage />
    </>
  );
}
