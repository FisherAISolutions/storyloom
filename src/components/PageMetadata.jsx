import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const CANONICAL_ORIGIN = 'https://www.immagined.com';
const TITLES = {
  '/': 'Immagined — Turn imagination into opportunity',
  '/pricing': 'MyStorybook AI Plans | Immagined',
  '/community': 'Community Stories | Immagined',
  '/login': 'Log in | Immagined',
  '/register': 'Create an account | Immagined',
  '/privacy': 'Privacy Policy | Immagined',
  '/terms': 'Terms of Service | Immagined',
  '/support': 'Support | Immagined',
};

export default function PageMetadata() {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = TITLES[pathname] || `${pathname.startsWith('/story/') ? 'MyStorybook AI' : 'Immagined'} | Immagined`;
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) canonical.href = `${CANONICAL_ORIGIN}${pathname === '/' ? '/' : pathname}`;
    const ogUrl = document.querySelector('meta[property="og:url"]');
    if (ogUrl) ogUrl.content = `${CANONICAL_ORIGIN}${pathname === '/' ? '/' : pathname}`;
  }, [pathname]);
  return null;
}
