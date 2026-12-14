export default function SectionNav({ items }: { items: string[][] }) {
  return (
    <nav className="fi-secnav no-print" aria-label="페이지 내 이동">
      {items.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}
    </nav>
  );
}
