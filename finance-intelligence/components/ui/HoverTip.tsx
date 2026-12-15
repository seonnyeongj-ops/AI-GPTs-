'use client';
// 전역 호버 툴팁: data-tip="제목\n값1\n값2" 속성 또는 SVG <title>·title 속성을 가진 요소에 마우스를 올리면 수치를 보여줌
import { useEffect, useRef } from 'react';

function tipOf(el: Element | null): { el: Element; text: string } | null {
  for (let n: Element | null = el; n && n !== document.body; n = n.parentElement) {
    const t = n.getAttribute('data-tip');
    if (t) return { el: n, text: t };
    // SVG <title> 자식 → data-tip으로 옮김 (브라우저 기본 툴팁과 겹치지 않게)
    const title = Array.from(n.children).find((c) => c.tagName.toLowerCase() === 'title');
    if (title?.textContent) { n.setAttribute('data-tip', title.textContent); title.remove(); return { el: n, text: n.getAttribute('data-tip')! }; }
    const attr = n.getAttribute('title');
    if (attr && n.closest('.bi-panel, .fi-panel, .fi-page')) { n.setAttribute('data-tip', attr); n.removeAttribute('title'); return { el: n, text: attr }; }
    if (n.tagName.toLowerCase() === 'svg' || n.classList?.contains('bi-panel')) break;
  }
  return null;
}

export default function HoverTip() {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const div = box.current!; let cur: Element | null = null;
    const place = (x: number, y: number) => {
      const r = div.getBoundingClientRect(); const pad = 14;
      let left = x + pad, top = y + pad;
      if (left + r.width > window.innerWidth - 8) left = x - r.width - pad;
      if (top + r.height > window.innerHeight - 8) top = y - r.height - pad;
      div.style.transform = `translate(${Math.max(8, left)}px, ${Math.max(8, top)}px)`;
    };
    const over = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const hit = tipOf(e.target as Element);
      if (!hit) { if (cur) { cur.classList.remove('is-tip'); cur = null; div.dataset.on = '0'; } return; }
      if (hit.el !== cur) {
        cur?.classList.remove('is-tip'); cur = hit.el; cur.classList.add('is-tip');
        const [head, ...rest] = hit.text.split('\n');
        div.replaceChildren();
        const b = document.createElement('b'); b.textContent = head; div.append(b);
        for (const line of rest) { const s = document.createElement('span'); s.textContent = line; div.append(s); }
        div.dataset.on = '1';
      }
      place(e.clientX, e.clientY);
    };
    let raf = 0;
    const move = (e: PointerEvent) => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; over(e); }); };
    const leave = () => { cur?.classList.remove('is-tip'); cur = null; div.dataset.on = '0'; };
    document.addEventListener('pointerover', over);
    document.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('scroll', leave, { passive: true, capture: true });
    document.documentElement.addEventListener('pointerleave', leave);
    return () => { document.removeEventListener('pointerover', over); document.removeEventListener('pointermove', move); document.removeEventListener('scroll', leave, true); document.documentElement.removeEventListener('pointerleave', leave); };
  }, []);
  return <div ref={box} className="hover-tip" role="tooltip" aria-hidden="true" data-on="0" />;
}
