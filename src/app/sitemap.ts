import { MetadataRoute } from 'next';
import { CHARACTERS } from '@/lib/characters-data';

export const dynamic = 'force-dynamic';
const BASE = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.latiendadecomics.com';

const GALLERY_SLUGS = [
  'batman','amazing-spider-man','superman','x-men','wonder-woman','iron-man','thor',
  'incredible-hulk','captain-america','spider-man','detective-comics','wolverine',
  'daredevil','fantastic-four','avengers','flash','green-lantern','deadpool','venom',
  'aquaman','captain-marvel','black-panther','doctor-strange','punisher','green-arrow',
  'uncanny-x-men','ultimate-spider-man','catwoman','nightwing','harley-quinn',
  'guardians-of-the-galaxy','silver-surfer','thanos','nova','moon-knight',
  'ghost-rider','blade','spawn','sandman','watchmen','infinity-gauntlet',
  'civil-war','secret-wars','house-of-m','alpha-flight','x-factor','cable',
  'generation-x','iron-fist','conan-the-barbarian','star-wars-1977','hulk','dc-comics-presents',
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {


  const corePages: MetadataRoute.Sitemap = [
    { url: BASE, priority: 1.0, changeFrequency: 'daily' },
    { url: `${BASE}/catalogo`, priority: 0.95, changeFrequency: 'daily' },
    { url: `${BASE}/catalogo?categoria=comics`, priority: 0.9, changeFrequency: 'daily' },
    { url: `${BASE}/catalogo?categoria=manga`, priority: 0.9, changeFrequency: 'daily' },
    { url: `${BASE}/catalogo?categoria=figuras`, priority: 0.85, changeFrequency: 'weekly' },
    { url: `${BASE}/blog`, priority: 0.95, changeFrequency: 'daily' },
    { url: `${BASE}/blog/marvel`, priority: 0.9, changeFrequency: 'weekly' },
    { url: `${BASE}/blog/dc`, priority: 0.9, changeFrequency: 'weekly' },
    { url: `${BASE}/comicsIA`, priority: 0.85, changeFrequency: 'weekly' },
    { url: `${BASE}/personajes`, priority: 0.85, changeFrequency: 'weekly' },
    { url: `${BASE}/terminos`, priority: 0.2, changeFrequency: 'monthly' },
    { url: `${BASE}/privacidad`, priority: 0.2, changeFrequency: 'monthly' },
  ];

  const characterPages: MetadataRoute.Sitemap = CHARACTERS.map(c => ({
    url: `${BASE}/personajes/${c.universe}/${c.slug}`,
    priority: 0.8,
    changeFrequency: 'monthly' as const,
  }));

  const galleryPages: MetadataRoute.Sitemap = GALLERY_SLUGS.map(slug => ({
    url: `${BASE}/blog/covers/${slug}`,
    priority: 0.75,
    changeFrequency: 'monthly' as const,
  }));

  // Fail on database errors so crawlers never see an incomplete list as authoritative.
  const { query, ensureInit } = await import('@/lib/db');
  await ensureInit();
  const { rows } = await query(
    `SELECT slug, updated_at FROM products
     WHERE status = 'published' AND slug IS NOT NULL AND slug <> ''
     ORDER BY updated_at DESC`
  );
  const productPages: MetadataRoute.Sitemap = rows.map(p => ({
    url: `${BASE}/producto/${p.slug}`,
    lastModified: p.updated_at ? new Date(p.updated_at) : undefined,
    priority: 0.8,
    changeFrequency: 'weekly' as const,
  }));

  return [...corePages, ...characterPages, ...galleryPages, ...productPages];
}
