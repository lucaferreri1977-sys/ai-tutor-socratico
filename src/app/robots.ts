import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/privacy', '/cookie', '/termini', '/llms.txt'],
        disallow: ['/app', '/app/', '/api/'],
      },
      {
        userAgent: ['OAI-SearchBot', 'ChatGPT-User', 'PerplexityBot', 'ClaudeBot', 'Google-Extended'],
        allow: ['/', '/llms.txt', '/privacy', '/termini'],
        disallow: ['/app', '/api/'],
      },
    ],
    sitemap: 'https://www.socratetutor.it/sitemap.xml',
    host: 'https://www.socratetutor.it',
  };
}
