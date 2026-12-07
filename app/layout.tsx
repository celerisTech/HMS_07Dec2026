import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import { Toaster } from 'sonner';
import ElectronMenuHandler from './components/ElectronMenuHandler';
import GlobalEscHandler from './components/GlobalEscHandler';
import ElectronFocusFix from './components/ElectronFocusFix';
import AuthInterceptor from './components/AuthInterceptor';
import RouteAccessGuard from './components/RouteAccessGuard';
import GlobalFormAutoSave from './components/GlobalFormAutoSave';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
    title: 'Hospital Management System',
    description: 'Comprehensive Hospital Management System',
};

export const viewport: Viewport = {
    width: 'device-width',
    initialScale: 1,
    maximumScale: 5,
    viewportFit: 'cover',
};

export default function RootLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <html lang="en">
            <head>
                <script dangerouslySetInnerHTML={{
                    __html: `
                        // Polyfill global and process for Electron / client-side compatibility
                        if (typeof window !== 'undefined') {
                            window.global = window;
                            window.process = window.process || {
                                env: { NODE_ENV: '${process.env.NODE_ENV || 'development'}' },
                                browser: true,
                                version: '',
                                versions: {},
                                nextTick: function(fn) { Promise.resolve().then(fn); },
                                cwd: function() { return '/'; },
                                platform: 'browser',
                                argv: [],
                                pid: 1
                            };
                            window.__dirname = '/';
                            window.__filename = '';
                        }
                    `
                }} />
            </head>
            <body className={inter.className}>
                <AuthInterceptor />
                <ElectronMenuHandler />
                <GlobalEscHandler />
                <ElectronFocusFix />
                <GlobalFormAutoSave />
                <RouteAccessGuard>{children}</RouteAccessGuard>
                <Toaster
                  position="top-center"
                  offset={6}
                  richColors
                  duration={2000}
                  closeButton
                  visibleToasts={3}
                  toastOptions={{
                    duration: 2000,
                    classNames: {
                      toast: '!py-2 !px-3.5 !min-h-0 !rounded-lg !shadow-lg !text-xs !font-semibold !border !bg-teal-900 !text-white !border-teal-700',
                      title: '!text-xs !font-semibold !leading-snug',
                      description: '!text-[11px] !opacity-90',
                      success: '!bg-teal-800 !text-white !border-teal-600',
                      info: '!bg-slate-800 !text-white !border-teal-600',
                      warning: '!bg-amber-600 !text-white !border-amber-500',
                      error: '!bg-rose-700 !text-white !border-rose-500',
                      closeButton: '!bg-white/15 !text-white !border-white/25 hover:!bg-white/25',
                    },
                  }}
                />
            </body>
        </html>
    );
}
