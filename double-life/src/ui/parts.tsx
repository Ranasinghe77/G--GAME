// Small building blocks: icons, initials, pictures, sheets and switches.
import { memo } from 'react';
import type { ReactNode } from 'react';

const P: Record<string, string> = {
  back: 'M15 5l-7 7 7 7', close: 'M6 6l12 12M18 6L6 18', phone: 'M8 3h8a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM11 18h2',
  heart: 'M12 20s-7-4.4-9-9c-1.3-3 .6-6.500 4-6.500 2.300 0 4 1.300 5 3 1-1.700 2.700-3 5-3 3.400 0 5.300 3.500 4 6.500-2 4.600-9 9-9 9z', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
  home: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z', books: 'M5 4h4v16H5zM9 4h4v16H9zM14.500 5l4-1 3 15-4 1z', star: 'M12 4l2.400 5 5.600.700-4.100 3.800 1.100 5.500-5-2.800-5 2.800 1.100-5.500L4 9.700 9.600 9z',
  gear: 'M12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zM12 3v2.500M12 18.500V21M3 12h2.500M18.500 12H21M5.600 5.600l1.800 1.800M16.600 16.600l1.800 1.800M5.600 18.400l1.800-1.800M16.600 7.400l1.800-1.800', dice: 'M5 5h14v14H5zM9 9h.010M15 9h.010M12 12h.010M9 15h.010M15 15h.010',
  chat: 'M4 5h16v11H10l-4 4v-4H4z', board: 'M4 4h16v16H4zM8 9l4 3 4-4M8 16l4-4 4 4', photo: 'M4 6h16v12H4zM4 15l5-4 4 3 3-2 4 3M15 9.500h.010', save: 'M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6', menu: 'M5 7h14M5 12h14M5 17h14',
  call: 'M6 4h3l2 5-2 1.500a11 11 0 0 0 4.500 4.500L15 13l5 2v3a2 2 0 0 1-2 2C11 20 4 13 4 6a2 2 0 0 1 2-2z', down: 'M6 9l6 6 6-6', fast: 'M5 6l7 6-7 6zM13 6l7 6-7 6z', check: 'M5 12.500l4.500 4.500L19 7', lock: 'M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z', eye: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z',
  flame: 'M12 3c1 4 5 5.500 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 .300 1.500 1 2 2 2.500C11.500 9 10.500 6 12 3z', mask: 'M3 8c3-1.500 6-1.500 9 0 3-1.500 6-1.500 9 0 0 5-2 8-5 8-2 0-3-1.500-4-3-1 1.500-2 3-4 3-3 0-5-3-5-8zM7 11h2.500M14.500 11H17', key: 'M8 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 12h9M18 12v3M15 12v2', text: 'M5 6h14M12 6v13M9 19h6', trash: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13', play: 'M8 5l11 7-11 7z', user: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4.500 20c1-4 4-6 7.500-6s6.500 2 7.500 6', send: 'M4 12l16-7-6 15-3-6z', copy: 'M8 8h11v12H8zM5 16V4h11', sound: 'M4 10v4h3l5 4V6L7 10zM16 9c1.500 1.500 1.500 4.500 0 6', dot: 'M12 11.500h.010',
};
export function Icon({ n, s = 22, fill = false }: { n: string; s?: number; fill?: boolean }) {
  return <svg width={s} height={s} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[n] ?? P.dot} /></svg>;
}

export const initials = (name: string) => name.split(/\s+/).filter(w => /[A-Za-zÀ-ž]/.test(w)).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
export const Avatar = memo(function Avatar({ name, size = 44, ring }: { name: string; size?: number; ring?: string }) {
  return (
    <span className="avatar" style={{ width: size, height: size, ...(ring ? { boxShadow: `0 0 0 1.5px ${ring}` } : {}) }}>
      <b style={{ fontSize: size * 0.36 }}>{/unknown|anonym|number|guest|^\W|\d{3}/i.test(name) ? '?' : initials(name)}</b>
    </span>
  );
});

/** existing public domain illustrations (docs/PICTURES.md), dealt out so that neighbours differ */
const PICS = '154051 164563 165566 168158 173757 181606 235679 235682 263886 283151 283152 283813 284132 286624 323873 324903 328707 328709 329589 329764 335113 335160 336954 89635'.split(' ');
export const picOf = (id: string, step = 0) => { const m = id.match(/c(\d+)r(\d+)/); return PICS[(m ? Number(m[1]) * 7 + Number(m[2]) * 5 + step * 11 : step) % PICS.length]; };
export const Pic = ({ id, step = 0, cls = '' }: { id: string; step?: number; cls?: string }) => <span className={`pic ${cls}`} aria-hidden="true"><img src={`pics/${picOf(id, step)}.webp`} alt="" loading="lazy" decoding="async" /></span>;

export function Sheet({ title, onClose, children, tall = false }: { title: string; onClose: () => void; children: ReactNode; tall?: boolean }) {
  return (
    <div className="sheet-wrap" onClick={onClose}>
      <section className={`sheet${tall ? ' tall' : ''}`} onClick={e => e.stopPropagation()} role="dialog" aria-label={title}>
        <header><h3>{title}</h3><button className="ib" onClick={onClose} aria-label="Close"><Icon n="close" /></button></header>
        <div className="sheet-body">{children}</div>
      </section>
    </div>
  );
}
export function Switch({ on, set, label, hint }: { on: boolean; set: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button className="row" role="switch" aria-checked={on} onClick={() => set(!on)}>
      <span><b>{label}</b>{hint && <small>{hint}</small>}</span><i className={`switch${on ? ' on' : ''}`} />
    </button>
  );
}
/** *word* becomes italic */
export function Rich({ t }: { t: string }) {
  if (!t.includes('*')) return <>{t}</>;
  return <>{t.split(/(\*[^*]+\*)/g).map((p, i) => (p.length > 2 && p[0] === '*' && p.endsWith('*') ? <em key={i}>{p.slice(1, -1)}</em> : p))}</>;
}
