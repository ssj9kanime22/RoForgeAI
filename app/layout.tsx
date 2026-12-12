import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AppProvider } from './providers';

export const metadata: Metadata = {
  title: 'RoForge — AI Roblox Creator Studio',
  description:
    'RoForge is an AI-powered Roblox development studio: Luau code, UI, 3D, animation, sound, thumbnails, project memory and direct Roblox Studio connection.',
};

export const viewport: Viewport = {
  themeColor: '#050a18',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
