export default function AvatarCharacter({ hat, outfit, shoes, size = 180, className = '' }) {
  const shirt = outfit?.color || '#4387d8';
  return <svg className={className} width={size} height={size} viewBox="0 0 180 260" role="img" aria-label={`Cartoon avatar wearing ${[hat?.name, outfit?.name, shoes?.name].filter(Boolean).join(', ') || 'starter clothes'}`}>
    <ellipse cx="90" cy="250" rx="48" ry="8" fill="#0e2748" opacity=".12" />
    <path d="M63 200h22v40H63zM96 200h22v40H96z" fill="#e7ad83" />
    <path d="M54 232h34v15H53q-7 0-7-7t8-8M93 232h34q7 0 8 8t-7 7H93z" fill={shoes?.color || '#fff'} stroke="#17365f" strokeWidth="3" />
    <path d="M52 121q38-20 76 0l12 83q-50 15-100 0z" fill={shirt} stroke="#17365f" strokeWidth="4" />
    <path d="M52 130 35 177M128 130l17 47" stroke="#e7ad83" strokeWidth="14" strokeLinecap="round" />
    <rect x="78" y="102" width="24" height="25" rx="8" fill="#e7ad83" />
    <circle cx="90" cy="72" r="43" fill="#e7ad83" stroke="#17365f" strokeWidth="4" />
    <path d="M48 68q0-43 42-43t42 43q-16-20-42-18T48 68" fill="#30241e" />
    <circle cx="75" cy="76" r="3.5" fill="#17365f"/><circle cx="105" cy="76" r="3.5" fill="#17365f"/>
    <path d="M80 91q10 9 20 0" fill="none" stroke="#8a3b2e" strokeWidth="3" strokeLinecap="round" />
    {outfit && <path d="M72 122v65m36-65v65" stroke="#fff" strokeOpacity=".55" strokeWidth="3" />}
    {hat && <g><path d="M52 48q5-28 38-28t38 28" fill={hat.color} stroke="#17365f" strokeWidth="4"/><path d="M41 48h98" stroke={hat.color} strokeWidth="12" strokeLinecap="round"/>{hat.slug.includes('crown') && <path d="m57 42 4-20 17 15 12-28 12 28 17-15 4 20z" fill={hat.color} stroke="#a26a11" strokeWidth="3"/>}</g>}
  </svg>;
}
