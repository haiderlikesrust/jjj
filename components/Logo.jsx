import Link from 'next/link';

export const Logo = ({ href = '/' }) => (
  <Link href={href} className="logo" aria-label="Jellycut home">
    <img src="/art/jellycut.svg" alt="Jellycut" width="124" height="44" />
  </Link>
);
