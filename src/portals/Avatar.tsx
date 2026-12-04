// Illustrated demo picture, drawn here so no photo of a real person is used. Colours vary by account.
const LOOKS = [
  { bg: '#cfeaf2', skin: '#f1c7a5', hair: '#4a2f23', top: '#0e7490' },
  { bg: '#fde8d7', skin: '#c98e68', hair: '#1f1a17', top: '#9a5b2f' },
  { bg: '#e3ecd9', skin: '#f6d3b8', hair: '#a8672f', top: '#4d7c3f' },
  { bg: '#ece4f4', skin: '#8d5a3c', hair: '#17110e', top: '#6d4a9c' },
];

export function Avatar({ seed }: { seed: string }) {
  const look = LOOKS[[...seed].reduce((n, c) => n + c.charCodeAt(0), 0) % LOOKS.length];
  return (
    <svg className="avatar" viewBox="0 0 48 48" aria-hidden="true">
      <rect width="48" height="48" fill={look.bg} />
      <path d="M12 24a12 14 0 0 1 24 0v10H12z" fill={look.hair} />
      <path d="M7 48c1-10 8-14 17-14s16 4 17 14z" fill={look.top} />
      <rect x="20" y="27" width="8" height="9" rx="4" fill={look.skin} />
      <circle cx="24" cy="22" r="9.5" fill={look.skin} />
      <path d="M14 21c0-7 4-11 10-11s10 4 10 11c-5 0-9-2-11-6-2 4-5 6-9 6z" fill={look.hair} />
      <circle cx="20.5" cy="23" r="1.2" fill="#2b2220" />
      <circle cx="27.5" cy="23" r="1.2" fill="#2b2220" />
      <path d="M20.5 27q3.5 2.6 7 0" fill="none" stroke="#2b2220" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}
