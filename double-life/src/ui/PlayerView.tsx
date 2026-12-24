// The page she plays on: the scene on top, the text and the chats below, the replies under her thumb.
import { calm } from './motion.ts';
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { MeterId } from '../engine/types.ts';
import { METERS } from '../engine/types.ts';
import { hasFace } from './art.ts';
import { Avatar, Icon, Rich, Scene, Sheet } from './parts.tsx';
import type { Actor } from './parts.tsx';
import { PhoneView } from './PhoneView.tsx';
import { SaveList, SettingsBody } from './screens.tsx';
import { awake } from './shell.ts';
import type { Session } from './session.ts';
import type { Contact, Entry } from './store.ts';
import { useData } from './store.ts';

export const METER: Record<MeterId, { name: string; icon: string; color: string; hint: string }> = {
  thrill: { name: 'Thrill', icon: 'flame', color: '#ef6f6c', hint: 'How alive you feel. Dares feed it.' },
  exposure: { name: 'Exposure', icon: 'eye', color: '#e9b872', hint: 'The risk of being seen, filmed or found out.' },
  reputation: { name: 'Reputation', icon: 'star', color: '#b7a6e8', hint: 'What people say about you when you have left.' },
  leverage: { name: 'Leverage', icon: 'key', color: '#6fc3c9', hint: 'What you hold over the others.' },
};
const HUES = ['#e9b872', '#8fc7d6', '#e58f9e', '#b9a5ea', '#93cfa5', '#e8a57c', '#d3c27a', '#9db4e8'];
const hue = (key: string) => { let h = 0; for (const c of key) h = (h * 33 + c.charCodeAt(0)) >>> 0; return HUES[h % HUES.length]; };

export function useSession(s: Session) { return useSyncExternalStore(s.subscribe, s.snapshot); }

type Block = { kind: 'chat'; key: string; items: Entry[]; i: number } | { kind: 'one'; e: Entry; i: number };
function group(log: Entry[], from: number): Block[] {
  const out: Block[] = [];
  for (let i = from; i < log.length; i++) {
    const e = log[i], last = out[out.length - 1];
    if (e.k === 'fx') continue;
    if (e.k === 'in' || e.k === 'out') {
      if (last?.kind === 'chat' && last.key === e.chat) last.items.push(e);
      else out.push({ kind: 'chat', key: e.chat ?? '', items: [e], i });
    } else out.push({ kind: 'one', e, i });
  }
  return out;
}

const ChatCard = memo(function ChatCard({ who, items, contacts, typing, live }: { who: Contact; items: Entry[]; contacts: Record<string, Contact>; typing: string; live: boolean; n: number }) {
  const many = new Set(items.filter(e => e.k === 'in').map(e => e.who)).size > 1;
  return (
    <div className={`chatcard${live ? ' live' : ''}`}>
      <header><Avatar art={who.art} name={who.name} size={30} /><b>{who.name}</b><span>{typing ? 'typing…' : live ? 'online' : ''}</span></header>
      {items.map((e, i) => (
        <div key={i} className={`bub ${e.k === 'out' ? 'me' : 'them'}`}>
          {many && e.k === 'in' && items[i - 1]?.who !== e.who && <small style={{ color: hue(e.who ?? '') }}>{contacts[e.who ?? '']?.name}</small>}
          <Rich t={e.t} />
        </div>
      ))}
      {typing && <div className="bub them dots"><i /><i /><i /></div>}
    </div>
  );
});

const Line = memo(function Line({ e, who, onClue }: { e: Entry; who?: Contact; onClue: () => void }) {
  switch (e.k) {
    case 'text': return <p className="narr"><Rich t={e.t} /></p>;
    case 'act': return <p className="act"><Rich t={e.t} /></p>;
    case 'say': return e.who === 'me'
      ? <div className="line me"><p><Rich t={e.t} /></p></div>
      : <div className="line"><b style={{ color: hue(e.who ?? '') }}>{who?.name}</b><p>{e.t.split(/(\([^()]{3,}\))/).map((x, i) => (i % 2 ? <span className="aside" key={i}><Rich t={x.slice(1, -1)} /></span> : <Rich t={x} key={i} />))}</p></div>;
    case 'missed': return <div className="event miss"><Icon n="call" s={16} /> Missed call: {who?.name}</div>;
    case 'call': return <div className="event"><Icon n="call" s={16} /> On the phone with {who?.name}</div>;
    case 'hang': return <div className="event"><Icon n="call" s={16} /> Call ended</div>;
    case 'clue': return <button className="event clue" onClick={ev => { ev.stopPropagation(); onClue(); }}><Icon n="board" s={16} /> {e.t}</button>;
    case 'note': return <div className="event note">{e.t}</div>;
    default: return null;
  }
});

function Meters({ s }: { s: Session }) {
  const m = s.meters();
  return (
    <div className="meters">
      {METERS.map(k => {
        const f = s.floats.filter(x => x.m === k), sum = f.reduce((a, x) => a + x.n, 0);
        return (
          <div key={k} className={`meter${f.length ? ' hit' : ''}`} style={{ color: METER[k].color }} aria-label={`${METER[k].name} ${m[k]}`}>
            <Icon n={METER[k].icon} s={13} /><span><i style={{ width: `${m[k]}%` }} /></span>
            {f.length > 0 && <em key={f[0].id}>{sum > 0 ? `+${sum}` : sum}</em>}
          </div>
        );
      })}
    </div>
  );
}

function Timer({ until, secs }: { until: number; secs: number }) {
  return <div className="timer" key={until}><i style={{ animationDuration: `${secs}s`, animationDelay: `${Math.min(0, until - Date.now() - secs * 1000)}ms` }} /></div>;
}

export function PlayerView({ s, onExit, onAgain }: { s: Session; onExit: () => void; onAgain: () => void }) {
  const ver = useSession(s);
  const data = useData();
  const [over, setOver] = useState<'' | 'phone' | 'menu' | 'saves' | 'settings' | 'read'>('');
  const [tab, setTab] = useState('chats');
  const log = useRef<HTMLDivElement>(null);
  const v = s.view;
  const blocks = useMemo(() => group(v.log, v.from), [ver, v]); // eslint-disable-line
  const tried = data.prog[s.story?.id ?? '']?.tried ?? [];

  useLayoutEffect(() => { const el = log.current; if (el) el.scrollTo({ top: el.scrollHeight, behavior: calm() ? 'auto' : 'smooth' }); }, [v.log.length, s.phase, s.typing]);
  useEffect(() => { awake(true); return () => awake(false); }, []);
  useEffect(() => { if (over) s.hold(true); else s.resumeClock?.(); }, [over, s]);
  useEffect(() => {
    const back = (e: Event) => { if (over) { e.preventDefault(); setOver(over === 'phone' || over === 'menu' ? '' : 'menu'); } else { e.preventDefault(); setOver('menu'); } };
    document.addEventListener('goback', back);
    return () => document.removeEventListener('goback', back);
  }, [over]);

  const cast: Actor[] = v.show.map(([key, mood]) => key === 'me' ? { key, mood, art: data.settings.look, outfit: 'cocktail' } : { key, mood, art: v.contacts[key]?.art ?? '-', outfit: v.contacts[key]?.outfit ?? 'evening' }).filter(a => hasFace(a.art));
  const actors = cast.length ? cast : [{ key: 'me', mood: v.heart ? 'intense' : 'calm', art: data.settings.look, outfit: 'cocktail' }];
  const last = v.log[v.log.length - 1];
  const speaker = s.caller || (last && (last.k === 'say' || last.k === 'in') && last.who !== 'me' && cast.some(a => a.key === last.who) ? last.who ?? '' : '');
  const fresh = v.unread.length;
  const known = s.phase !== 'choice' && s.story && s.known();

  if (s.error) return <div className="broken"><p>This page of the story is damaged.</p><small>{s.error}</small><button className="btn" onClick={onExit}>Back</button></div>;
  if (!s.story || !s.run) return <div className="broken"><div className="pulse" /></div>;

  return (
    <div className={`player size${data.settings.size}${v.heart ? ' beating' : ''}`}>
      <Scene bg={v.bg} actors={actors} seed={s.story.id} speaker={speaker} />
      <div className="veil" />
      <header className="top">
        <button className="ib exit" onClick={onExit} aria-label="Leave the story"><Icon n="close" /></button>
        <Meters s={s} />
        <button className="ib" onClick={() => { setTab(fresh ? 'chats' : tab); setOver('phone'); }} aria-label="Phone"><Icon n="phone" />{fresh > 0 && <i className="badge">{fresh}</i>}</button>
        <button className="ib" onClick={() => setOver('menu')} aria-label="Menu"><Icon n="menu" /></button>
      </header>

      <div className={`window${s.phase === 'choice' ? ' tight' : ''}`} onClick={s.tap} />
      <main className="log" ref={log} onClick={s.tap}>
        <div className="pad" />
        {blocks.map((b, n) => b.kind === 'chat'
          ? <ChatCard key={b.i} who={v.contacts[b.key] ?? { name: 'Unknown', art: '-', outfit: '-' }} items={b.items} n={b.items.length} contacts={v.contacts} typing={n === blocks.length - 1 && s.typing && v.chat === b.key ? s.typing : ''} live={n === blocks.length - 1} />
          : <Line key={b.i} e={b.e} who={v.contacts[b.e.who ?? '']} onClue={() => { setTab('board'); setOver('phone'); }} />)}
        {s.typing && blocks[blocks.length - 1]?.kind !== 'chat' && (
          <ChatCard key="t" who={v.contacts[v.chat] ?? { name: 'Unknown', art: '-', outfit: '-' }} items={[]} n={0} contacts={v.contacts} typing={s.typing} live />
        )}
      </main>

      <footer className="foot" onClick={s.phase === 'choice' ? undefined : s.tap}>
        {s.phase === 'choice' && s.choice ? (
          <div className="choices" key={s.choice.opts[0]?.id}>
            {s.choice.prompt && <h4><Rich t={s.choice.prompt} /></h4>}
            {s.deadline > 0 && <Timer until={s.deadline} secs={s.seconds} />}
            {s.choice.opts.map((o, i) => (
              <button key={o.id} className={`opt ${o.k}${tried.includes(o.id) ? ' tried' : ''}`} style={{ animationDelay: `${i * 55}ms` }} onClick={() => s.pick(o.i)}>
                <Icon n={o.k === 'msg' ? 'send' : o.k === 'say' ? 'chat' : 'play'} s={15} /><span><Rich t={o.t} /></span>
                {tried.includes(o.id) && <i className="was" title="Tried before"><Icon n="check" s={14} /></i>}
              </button>
            ))}
          </div>
        ) : (
          <div className={`hint${s.phase === 'tap' ? ' on' : ''}`}>
            {known && <button onClick={e => { e.stopPropagation(); s.setFast(!s.fast); }} className={s.fast ? 'on' : ''}><Icon n="fast" s={15} /> {s.fast ? 'Skipping' : 'Skip known pages'}</button>}
            <Icon n="down" s={20} />
          </div>
        )}
      </footer>

      {s.phase === 'card' && (
        <div className="card" onClick={s.tap} key={s.card.n + s.card.title}><small>{s.card.n}</small><h2>{s.card.title}</h2>{s.card.sub && <p>{s.card.sub}</p>}<i /></div>
      )}
      {s.phase === 'call' && (
        <div className="calling">
          <Avatar art={v.contacts[s.caller]?.art ?? '-'} name={v.contacts[s.caller]?.name ?? '?'} size={148} />
          <h2>{v.contacts[s.caller]?.name}</h2><p>is calling</p>
          <button onClick={s.answer} aria-label="Answer"><Icon n="call" s={30} /></button><small>Answer</small>
        </div>
      )}
      {s.phase === 'end' && s.end && <Ending s={s} onExit={onExit} onAgain={onAgain} look={data.settings.look} />}
      {s.toast && <div className={`toast ${s.toast.kind}`} key={s.toast.id}><Icon n={s.toast.kind === 'clue' ? 'board' : 'check'} s={16} /> {s.toast.t}</div>}

      {over === 'phone' && <PhoneView s={s} tab={tab} setTab={setTab} onClose={() => setOver('')} />}
      {over === 'menu' && (
        <Sheet title={s.title()} onClose={() => setOver('')}>
          <div className="menu">
            <button onClick={() => setOver('read')}><Icon n="text" /> Read back</button>
            <button onClick={() => setOver('saves')}><Icon n="save" /> Save slots</button>
            <button onClick={() => setOver('settings')}><Icon n="gear" /> Settings</button>
            <button onClick={onExit} className="warm"><Icon n="close" /> Save and leave</button>
          </div>
          <div className="legend">{METERS.map(k => <p key={k} style={{ color: METER[k].color }}><Icon n={METER[k].icon} s={16} /><span><b>{METER[k].name} {s.meters()[k]}</b> {METER[k].hint}</span></p>)}</div>
        </Sheet>
      )}
      {over === 'saves' && <Sheet title="Save slots" tall onClose={() => setOver('menu')}><SaveList session={s} onDone={() => setOver('')} /></Sheet>}
      {over === 'settings' && <Sheet title="Settings" tall onClose={() => setOver('menu')}><SettingsBody inGame /></Sheet>}
      {over === 'read' && (
        <Sheet title="Read back" tall onClose={() => setOver('menu')}>
          <div className={`readback size${data.settings.size}`}>{group(v.log, 0).map(b => b.kind === 'chat'
            ? <ChatCard key={b.i} who={v.contacts[b.key] ?? { name: 'Unknown', art: '-', outfit: '-' }} items={b.items} n={b.items.length} contacts={v.contacts} typing="" live={false} />
            : b.e.k === 'chapter' ? <h4 key={b.i}>{b.e.t}</h4> : <Line key={b.i} e={b.e} who={v.contacts[b.e.who ?? '']} onClue={() => undefined} />)}</div>
        </Sheet>
      )}
    </div>
  );
}

const KIND: Record<string, string> = { triumph: 'Triumph', romance: 'Romance', freedom: 'Freedom', power: 'Power', escape: 'Escape', bittersweet: 'Bittersweet', ruin: 'Ruin', mystery: 'Mystery' };
const FACE: Record<string, string> = { triumph: 'smirk', romance: 'soft', freedom: 'smile', power: 'cold', escape: 'calm', bittersweet: 'sad', ruin: 'worried', mystery: 'intense' };
function Ending({ s, onExit, onAgain, look }: { s: Session; onExit: () => void; onAgain: () => void; look: string }) {
  const e = s.end!, secret = !!s.camp;
  return (
    <div className={`ending ${e.kind}`}>
      <Scene bg={s.view.bg} actors={[{ key: 'me', art: look, outfit: e.kind === 'ruin' || e.kind === 'escape' ? 'coat' : e.kind === 'power' ? 'suit' : 'evening', mood: FACE[e.kind] ?? 'calm' }]} seed={s.story.id} />
      <div className="veil deep" />
      <div className="end-body">
        <small>{e.hidden ? 'Hidden ending' : 'Ending'} · {KIND[e.kind] ?? e.kind}</small>
        <h2>{e.title}</h2>
        {e.first && <p className="new">New. {e.found} of {e.total} found in this story.</p>}
        {!e.first && <p className="new">{e.found} of {e.total} endings found.</p>}
        <div className="pips">{Array.from({ length: e.total }, (_, i) => <i key={i} className={i < e.found ? 'on' : ''} />)}</div>
        {secret ? <button className="btn main" onClick={s.goOn}>Turn the page</button> : <button className="btn main" onClick={onAgain}>Play again, differently</button>}
        <button className="btn" onClick={onExit}>{secret ? 'Leave for tonight' : 'Back to the library'}</button>
      </div>
    </div>
  );
}
