export type BoldConfig = {
  orderId: string; amount: string; currency: 'COP'; apiKey: string;
  integritySignature: string; description: string; redirectionUrl: string; originUrl?: string; customerData?: string;
};
declare global { interface Window { BoldCheckout?: new (config: BoldConfig) => { open(): void }; } }
const src = 'https://checkout.bold.co/library/boldPaymentButton.js';
let pending: Promise<void> | undefined;

export async function openBoldCheckout(config: BoldConfig) {
  if (!window.BoldCheckout) {
    pending ??= new Promise<void>((resolve, reject) => {
      const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
      const script = existing ?? document.createElement('script');
      const timer = window.setTimeout(() => failed(), 15000);
      const cleanup = () => { clearTimeout(timer); script.removeEventListener('load', loaded); script.removeEventListener('error', failed); };
      const loaded = () => { cleanup(); if (window.BoldCheckout) resolve(); else { pending = undefined; script.remove(); reject(new Error('BOLD_SDK_UNAVAILABLE')); } };
      const failed = () => { cleanup(); pending = undefined; script.remove(); reject(new Error('BOLD_SDK_UNAVAILABLE')); };
      script.addEventListener('load', loaded, { once: true });
      script.addEventListener('error', failed, { once: true });
      if (!existing) { script.src = src; script.async = true; document.head.appendChild(script); }
    });
    await pending;
  }
  if (!window.BoldCheckout) throw new Error('BOLD_SDK_UNAVAILABLE');
  new window.BoldCheckout(config).open();
}
