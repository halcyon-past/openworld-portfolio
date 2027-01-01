import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Aritro Saha | 3D Open-World Portfolio',
    short_name: 'Aritro World',
    id: 'aritro-saha-openworld-portfolio',
    description: 'Interactive 3D open-world portfolio of Aritro Saha (Software Engineer 1 @ BMS).',
    start_url: '/',
    display: 'standalone',
    orientation: 'any',
    background_color: '#070b10',
    theme_color: '#070b10',
    categories: ['games', 'portfolio', 'developer'],
    icons: [
      {
        src: '/logo.webp',
        sizes: '192x192',
        type: 'image/webp',
        purpose: 'any',
      },
      {
        src: '/assets/profile.webp',
        sizes: '512x512',
        type: 'image/webp',
        purpose: 'maskable',
      },
    ],
  };
}
