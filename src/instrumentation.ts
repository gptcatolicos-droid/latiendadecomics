export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.NEXT_PHASE !== 'phase-production-build'
      && process.env.EMAIL_DELIVERY_ENABLED === 'true') {
    const { startTransactionalEmailWorker } = await import('./modules/notifications/worker');
    startTransactionalEmailWorker();
  }
}
