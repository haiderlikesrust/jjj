import './globals.css';
export const metadata = { metadataBase: new URL(process.env.SITE_URL || 'http://localhost:4310'), title: { default: 'Jellycut | Make the reels everyone shares', template: '%s | Jellycut' }, description: 'Type an idea and get a cartoon reel with its own characters, voices and jokes. Change any word, then export for Instagram, TikTok and Shorts.', openGraph: { images: ['/share/home.jpg'], type: 'website' } };
export const viewport = { themeColor: '#FFE591' };
export default ({ children }) => <html lang="en" data-scroll-behavior="smooth"><body>{children}</body></html>;
