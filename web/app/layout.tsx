import './globals.css';
import localFont from 'next/font/local';
import type { Metadata } from 'next';
const sans=localFont({src:'../fonts/ibm-plex-sans-latin.woff2',weight:'400 600',variable:'--font-sans'});
const mono=localFont({src:[{path:'../fonts/ibm-plex-mono-400-latin.woff2',weight:'400'},{path:'../fonts/ibm-plex-mono-500-latin.woff2',weight:'500'}],variable:'--font-mono'});
export const metadata:Metadata={title:'ViralLens | Evidence workspace',description:'Ask questions across private PDF documents'};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><body className={`${sans.variable} ${mono.variable}`}>{children}</body></html>}
