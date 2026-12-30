import { SITE } from '@/lib/seo';
export default function robots() { return { rules: { userAgent: '*', allow: '/', disallow: ['/app/', '/admin', '/api/', '/uploads/'] }, sitemap: `${SITE}/sitemap.xml` }; }
