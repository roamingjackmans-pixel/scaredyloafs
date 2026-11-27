// Installing as an app: browsers that support it offer an install prompt (kept here until the player asks); iPhone and
// iPad install through Share → Add to Home Screen.
interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}

let deferred: InstallPrompt | null = null;

export function listenForInstall(): void {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as InstallPrompt;
  });
  window.addEventListener('appinstalled', () => (deferred = null));
}

export function installed(): boolean {
  return matchMedia('(display-mode: standalone)').matches || !!(navigator as unknown as { standalone?: boolean }).standalone;
}

export function canInstall(): boolean {
  return !!deferred && !installed();
}

export async function promptInstall(): Promise<void> {
  if (!deferred) return;
  await deferred.prompt();
  await deferred.userChoice.catch(() => undefined);
  deferred = null;
}

/** words for browsers without an install prompt (iPhone/iPad Safari) */
export function installHelp(): string | null {
  if (installed()) return null;
  if (/iPhone|iPad|iPod/.test(navigator.userAgent)) return 'On iPhone or iPad: tap Share, then "Add to Home Screen". It then opens like an app and plays offline.';
  return null;
}
