import './globals.css';
import localFont from 'next/font/local';
import type { Metadata } from 'next';

const sans = localFont({ src: '../fonts/ibm-plex-sans-latin.woff2', weight: '400 600', variable: '--font-sans' });
const mono = localFont({
  src: [
    { path: '../fonts/ibm-plex-mono-400-latin.woff2', weight: '400' },
    { path: '../fonts/ibm-plex-mono-500-latin.woff2', weight: '500' }
  ],
  variable: '--font-mono'
});

export const metadata: Metadata = {
  title: 'ViralLens | Evidence workspace',
  description: 'Ask questions across private PDF documents'
};

const themeInitScript = `try{var m=localStorage.getItem('vl_theme')||'system';var d=m==='dark'||(m==='system'&&window.matchMedia('(prefers-color-scheme:dark)').matches);document.documentElement.dataset.theme=d?'dark':'light';document.documentElement.style.colorScheme=d?'dark':'light';}catch(e){}`;

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className={`${sans.variable} ${mono.variable}`}>{children}</body>
    </html>
  );
}
