import '@fontsource/saira-condensed/600.css'; import '@fontsource/saira-condensed/700.css'; import '@fontsource/saira-semi-condensed/400.css'; import '@fontsource/saira-semi-condensed/500.css';
import './globals.css';
import type { ReactNode } from 'react';
import { UiProvider } from '@/components/ui';
export const metadata = { title: { default: 'DONMELION Company OS', template: '%s | DONMELION' }, robots: { index: false, follow: false } };
export default function Root({ children }: { children: ReactNode }) { return <html lang="pt-BR"><body><UiProvider>{children}</UiProvider></body></html>; }
