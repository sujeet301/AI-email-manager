import '@testing-library/jest-dom/vitest';
import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import { fakeSocket } from './fakeSocket';

vi.mock('@/lib/socket', () => ({ createSocket: () => fakeSocket }));

// jsdom gaps used by Radix, Recharts, Sonner and Framer Motion
globalThis.ResizeObserver ||= class { observe() {} unobserve() {} disconnect() {} };
globalThis.IntersectionObserver ||= class { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } };
window.matchMedia ||= (q) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false });
Element.prototype.hasPointerCapture ||= () => false;
Element.prototype.setPointerCapture ||= () => {};
Element.prototype.releasePointerCapture ||= () => {};
Element.prototype.scrollIntoView = vi.fn();
window.scrollTo = vi.fn();
Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue() } });

afterEach(() => { cleanup(); fakeSocket.handlers = {}; });
