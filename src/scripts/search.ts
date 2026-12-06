/** Site search: a dialog over a small index built with the site. Opens with the header button, "/" or Ctrl/Cmd+K. */
type Row = [title: string, kind: string, href: string, extra: string];
const dlg = document.getElementById('search') as HTMLDialogElement | null;
if (dlg) {
  const input = dlg.querySelector('input')!;
  const list = dlg.querySelector<HTMLElement>('[data-s-results]')!;
  const note = dlg.querySelector<HTMLElement>('[data-s-note]')!;
  let rows: (Row & { hay?: string })[] | null = null;
  let hits: Row[] = [];
  let at = 0;
  const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  const load = async () => {
    if (rows) return;
    try {
      rows = await (await fetch(dlg.dataset.index!)).json();
      for (const r of rows!) (r as any).hay = norm(`${r[0]} ${r[1]} ${r[3]}`);
    } catch {
      rows = [];
      note.textContent = 'Search could not load. Check your connection and try again.';
    }
  };
  const render = () => {
    list.replaceChildren(
      ...hits.map((r, i) => {
        const a = document.createElement('a');
        a.href = r[2];
        a.setAttribute('role', 'option');
        a.id = `s-opt-${i}`;
        if (i === at) a.setAttribute('aria-selected', 'true');
        const t = document.createElement('span');
        t.textContent = r[0];
        const k = document.createElement('small');
        k.textContent = r[1];
        a.append(t, k);
        return a;
      }),
    );
    input.setAttribute('aria-activedescendant', hits.length ? `s-opt-${at}` : '');
    list.querySelector('[aria-selected]')?.scrollIntoView({ block: 'nearest' });
  };
  const search = () => {
    const words = norm(input.value).split(/\s+/).filter(Boolean);
    at = 0;
    if (!rows || !words.length) {
      hits = (rows ?? []).filter((r) => r[1] === 'Page').slice(0, 8);
      note.textContent = rows?.length ? `Try a country, a disease or an indicator. ${rows.length} entries.` : note.textContent;
      return render();
    }
    const scored: [number, Row][] = [];
    for (const r of rows) {
      const hay = (r as any).hay as string;
      if (!words.every((w) => hay.includes(w))) continue;
      const title = norm(r[0]);
      let s = 0;
      for (const w of words) s += title.startsWith(w) ? 6 : new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(title) ? 4 : title.includes(w) ? 2 : 0;
      if (r[1] === 'Country') s += 1;
      scored.push([s - title.length / 200, r]);
    }
    hits = scored.sort((a, b) => b[0] - a[0]).slice(0, 12).map((x) => x[1]);
    note.textContent = hits.length ? `${scored.length} ${scored.length === 1 ? 'result' : 'results'}` : `Nothing matches "${input.value}".`;
    render();
  };
  const open = async () => {
    if (dlg.open) return;
    dlg.showModal();
    input.value = '';
    input.focus();
    await load();
    search();
  };
  document.querySelectorAll('[data-search-open]').forEach((b) => b.addEventListener('click', open));
  document.addEventListener('keydown', (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as Element).tagName) || (e.target as HTMLElement).isContentEditable;
    if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey)) {
      e.preventDefault();
      open();
    }
  });
  input.addEventListener('input', search);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (hits.length) at = (at + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length;
      render();
    } else if (e.key === 'Enter' && hits[at]) {
      e.preventDefault();
      location.href = hits[at][2];
    }
  });
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close();
  });
}
// Print buttons anywhere on the site.
document.addEventListener('click', (e) => {
  if ((e.target as Element).closest?.('[data-print]')) window.print();
});
// Copy buttons: data-copy holds a selector for the element whose text is copied.
document.addEventListener('click', async (e) => {
  const b = (e.target as Element).closest?.('[data-copy]') as HTMLElement | null;
  if (!b) return;
  const src = document.querySelector(b.dataset.copy!);
  if (!src) return;
  try {
    await navigator.clipboard.writeText((src.textContent ?? '').trim());
    const old = b.textContent;
    b.textContent = 'Copied';
    setTimeout(() => (b.textContent = old), 1600);
  } catch {
    const r = document.createRange();
    r.selectNodeContents(src);
    const s = getSelection();
    s?.removeAllRanges();
    s?.addRange(r);
  }
});
