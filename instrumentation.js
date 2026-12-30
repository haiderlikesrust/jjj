// Long-running Node deployments can reconcile missed notifications, even on localhost.
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  if (process.env.DISCORD_BOT_TOKEN) {
    const { startSupport } = await import('./lib/support-discord.mjs');
    startSupport();
  }
  if (!process.env.WHOP_API_KEY || globalThis.__jellyWhop) return;
  const { reconcileWhop } = await import('./lib/whop.mjs');
  const run = async () => {
    try { await reconcileWhop(); }
    catch { console.warn('Whop sync failed. Check the account permissions and network. Will retry.'); }
    finally { globalThis.__jellyWhop = setTimeout(run, 5 * 60_000).unref(); }
  };
  globalThis.__jellyWhop = setTimeout(run, 5000).unref();
}
