// Her phone: chats with everything that was written, calls, the pictures of the story and the clue board.
import { useEffect, useRef, useState } from 'react';
import { hasFace } from './art.ts';
import { Avatar, Icon, Rich, Scene } from './parts.tsx';
import type { Session } from './session.ts';
import type { Contact } from './store.ts';
import { useData } from './store.ts';

const nobody: Contact = { name: 'Unknown number', art: '-', outfit: '-' };
export function PhoneView({ s, tab, setTab, onClose }: { s: Session; tab: string; setTab: (t: string) => void; onClose: () => void }) {
  const v = s.view, data = useData();
  const [chat, setChat] = useState('');
  const [pic, setPic] = useState(-1);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { if (chat) { s.read(chat); end.current?.scrollIntoView(); } }, [chat, s]);
  const id = s.story.id, prog = data.prog[id];
  const calls = Object.entries(v.chats).flatMap(([k, list]) => list.filter(m => m.k).map(m => ({ k, m }))).reverse();
  const pics = (prog?.pics ?? []).map(i => ({ i, ch: s.story.chapters[i] })).filter(x => x.ch);
  const actors = (show: [string, string][]) => show.map(([w, mood]) => { const c = s.story.cast.find(x => x.id === w); return { key: w, mood: mood || 'calm', art: c?.art ?? '-', outfit: c?.outfit ?? 'evening' }; }).filter(a => hasFace(a.art));
  const people = actors([]).length === 0 && s.story.cast.filter(c => v.contacts[`${id}:${c.id}`]);

  return (
    <div className="phone-wrap" onClick={onClose}>
      <div className="phone" onClick={e => e.stopPropagation()}>
        <div className="status"><span>{s.time()}</span><i /><span><Icon n="lock" s={11} /> offline</span></div>
        {chat ? (
          <>
            <header><button className="ib" onClick={() => setChat('')} aria-label="Back"><Icon n="back" /></button><Avatar art={(v.contacts[chat] ?? nobody).art} name={(v.contacts[chat] ?? nobody).name} size={34} /><b>{(v.contacts[chat] ?? nobody).name}</b></header>
            <div className="thread">
              {(v.chats[chat] ?? []).map((m, i, all) => m.k
                ? <div key={i} className="event">{m.k === 'missed' ? 'Missed call' : 'Call'} · {m.s}</div>
                : <div key={i} className={`bub ${m.me ? 'me' : 'them'}`}>{!m.me && m.who !== chat && all[i - 1]?.who !== m.who && <small>{v.contacts[m.who]?.name}</small>}<Rich t={m.t} /><time>{m.s}{m.me ? ' ✓✓' : ''}</time></div>)}
              <div ref={end} />
            </div>
          </>
        ) : pic >= 0 ? (
          <>
            <header><button className="ib" onClick={() => setPic(-1)} aria-label="Back"><Icon n="back" /></button><b>{s.story.chapters[pic]?.title}</b></header>
            <div className="bigpic"><Scene bg={s.story.chapters[pic].bg} actors={actors(s.story.chapters[pic].show)} seed={id} /></div>
          </>
        ) : (
          <>
            <header><h3>{{ chats: 'Messages', calls: 'Calls', gallery: 'Gallery', board: 'Clue board' }[tab]}</h3><button className="ib" onClick={onClose} aria-label="Close phone"><Icon n="close" /></button></header>
            <div className="pane">
              {tab === 'chats' && (v.order.length ? v.order.filter(k => v.chats[k]?.length).map(k => {
                const c = v.contacts[k] ?? nobody, m = v.chats[k][v.chats[k].length - 1], n = v.unread.includes(k);
                return (
                  <button key={k} className={`who${n ? ' new' : ''}`} onClick={() => setChat(k)}>
                    <Avatar art={c.art} name={c.name} size={48} /><span><b>{c.name}</b><small>{m.me ? 'You: ' : ''}{m.t.replace(/\*/g, '')}</small></span><time>{m.s}{n && <i />}</time>
                  </button>
                );
              }) : <p className="none">Nobody has written to you yet.</p>)}
              {tab === 'calls' && (calls.length ? calls.map(({ k, m }, i) => <div key={i} className={`who${m.k === 'missed' ? ' miss' : ''}`}><Avatar art={(v.contacts[k] ?? nobody).art} name={(v.contacts[k] ?? nobody).name} size={44} /><span><b>{(v.contacts[k] ?? nobody).name}</b><small>{m.k === 'missed' ? 'Missed call' : 'Answered'}</small></span><time>{m.s}</time></div>) : <p className="none">No calls tonight.</p>)}
              {tab === 'gallery' && (pics.length ? <div className="grid">{pics.map(({ i, ch }) => <button key={i} onClick={() => setPic(i)}><Scene bg={ch.bg} actors={actors(ch.show)} seed={id} small /><small>{ch.title}</small></button>)}</div> : <p className="none">Pictures of the chapters you reach are kept here.</p>)}
              {tab === 'board' && (
                <div className="board">
                  {people && people.length > 0 && <div className="faces">{people.map(c => <figure key={c.id}><Avatar art={c.art} name={c.name} size={56} /><figcaption><b>{c.name}</b>{c.role}</figcaption></figure>)}</div>}
                  {s.story.clues.map((c, i) => v.clues.includes(`${id}:${c.id}`)
                    ? <article key={c.id} style={{ rotate: `${((i * 37) % 5) - 2}deg` }}><b>{c.title}</b><p><Rich t={c.text} /></p></article>
                    : <article key={c.id} className="blank" style={{ rotate: `${((i * 53) % 5) - 2}deg` }}><b>?</b></article>)}
                  {!s.story.clues.length && <p className="none">Nothing pinned here.</p>}
                </div>
              )}
            </div>
            <nav>{[['chats', 'chat', 'Messages'], ['calls', 'call', 'Calls'], ['gallery', 'photo', 'Gallery'], ['board', 'board', 'Clues']].map(([k, ic, n]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}><Icon n={ic} s={21} /><small>{n}</small>{k === 'chats' && v.unread.length > 0 && <i className="badge">{v.unread.length}</i>}</button>)}</nav>
          </>
        )}
      </div>
    </div>
  );
}
