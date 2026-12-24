// The bridge to the phone. In a browser everything falls back to web features or does nothing.
import { registerPlugin, Capacitor } from '@capacitor/core';

interface ShellPlugin {
  secure(o: { on: boolean }): Promise<void>;
  awake(o: { on: boolean }): Promise<void>;
  vibrate(o: { pattern: number[] }): Promise<void>;
  leave(): Promise<void>;
}
const native = Capacitor.isNativePlatform();
const Shell = registerPlugin<ShellPlugin>('Shell');
const quiet = (p: Promise<unknown>) => { p.catch(() => undefined); };

export const secure = (on: boolean) => { if (native) quiet(Shell.secure({ on })); };
export const awake = (on: boolean) => { if (native) quiet(Shell.awake({ on })); };
/** [wait, buzz, wait, buzz, ...] */
export function vibrate(pattern: number[]) {
  if (native) quiet(Shell.vibrate({ pattern }));
  else try { navigator.vibrate?.(pattern.slice(1)); } catch { /* not supported */ }
}
export function leaveApp() {
  if (native) quiet(Shell.leave());
  else window.close();
}
