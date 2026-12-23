// 16 places of a small town, 64 × 64 each: 4 quarters × 4. The place on the map is what counts; the pictures help
// to give it a name, so every one has its own silhouette.
import type { ReactNode } from 'react';

const win = (d: string, c = '#ffe9a8') => <path d={d} fill={c} />;

export const TOWN: { name: string; pic: ReactNode }[] = [
  {
    name: '집',
    pic: (
      <>
        <path d="M44 10h7v14h-7z" fill="#8f4a33" />
        <path d="M12 30h40v28H12z" fill="#f6dfb4" />
        <path d="M32 6L4 33h56z" fill="#d6492f" />
        <path d="M27 40h11v18H27z" fill="#8a5a32" />
        {win('M16 38h8v8h-8zM41 38h8v8h-8z', '#6fb3d9')}
      </>
    ),
  },
  {
    name: '병원',
    pic: (
      <>
        <path d="M8 14h48v44H8z" fill="#eef3f5" />
        <path d="M8 14h48v5H8z" fill="#9db4bf" />
        <path d="M27 21h10v7h7v9h-7v7H27v-7h-7v-9h7z" fill="#1f9a62" />
        {win('M12 24h6v7h-6zM46 24h6v7h-6zM12 38h6v7h-6zM46 38h6v7h-6z', '#7fb6d6')}
        <path d="M26 48h12v10H26z" fill="#5d7885" />
      </>
    ),
  },
  {
    name: '학교',
    pic: (
      <>
        <path d="M31 2h3v18h-3z" fill="#7a6a58" />
        <path d="M34 2l14 5-14 5z" fill="#2f7fd0" />
        <path d="M2 30h60v28H2z" fill="#e89a4a" />
        <path d="M32 14l16 14v30H16V28z" fill="#f4bd74" />
        <circle cx="32" cy="31" r="7" fill="#fff" />
        <path d="M32 27v4h4" stroke="#5b3418" strokeWidth="2" fill="none" />
        {win('M6 37h7v8H6zM51 37h7v8h-7z', '#fff3d2')}
        <path d="M26 44h12v14H26z" fill="#7d4a22" />
      </>
    ),
  },
  {
    name: '빵집',
    pic: (
      <>
        <path d="M8 30h48v28H8z" fill="#fff1d6" />
        <path d="M14 8c-7 0-9 8-4 11v6h44v-6c5-3 3-11-4-11z" fill="#c9843a" />
        <path d="M22 11l-4 8M33 11l-4 8M44 11l-4 8" stroke="#f3cc8b" strokeWidth="3" />
        <path d="M4 27h56v8a4.6 4.6 0 0 1-9.3 0 4.6 4.6 0 0 1-9.4 0 4.6 4.6 0 0 1-9.3 0 4.6 4.6 0 0 1-9.3 0 4.6 4.6 0 0 1-9.4 0A4.6 4.6 0 0 1 4 35z" fill="#e5637a" />
        {win('M13 44h22v10H13z', '#8fd0e0')}
        <path d="M40 43h11v15H40z" fill="#a5602b" />
      </>
    ),
  },
  {
    name: '은행',
    pic: (
      <>
        <path d="M32 6l28 17H4z" fill="#4c6a92" />
        <path d="M8 23h48v5H8z" fill="#6f8db5" />
        <path d="M10 28h8v22h-8zM23 28h7v22h-7zM35 28h7v22h-7zM47 28h8v22h-8z" fill="#dbe4ee" />
        <path d="M4 50h56v8H4z" fill="#8ca3bf" />
        <circle cx="32" cy="17" r="4.5" fill="#ffd34d" />
      </>
    ),
  },
  {
    name: '카페',
    pic: (
      <>
        <path d="M10 24h36v18c0 10-7 16-18 16s-18-6-18-16z" fill="#7a4a2a" />
        <path d="M46 28h4a9 9 0 0 1 0 18h-5" fill="none" stroke="#7a4a2a" strokeWidth="6" />
        <path d="M10 24h36v6H10z" fill="#f7e6cb" />
        <path d="M20 5q-5 5 0 9t0 6M32 5q-5 5 0 9t0 6" stroke="#a99683" strokeWidth="4" fill="none" />
        <path d="M28 51l-8-8a4.6 4.6 0 0 1 8-5 4.6 4.6 0 0 1 8 5z" fill="#f4bd74" />
      </>
    ),
  },
  {
    name: '영화관',
    pic: (
      <>
        <path d="M5 22h54v36H5z" fill="#4a3f8f" />
        <path d="M3 20L56 5l3 10L6 30z" fill="#26213f" />
        <path d="M12 17.500l9-2.6 3 9-9 2.600zM30 12.400l9-2.6 3 9-9 2.600zM48 7.300l7-2 3 9-7 2z" fill="#fff" />
        <path d="M26 32l16 10-16 10z" fill="#ffd34d" />
      </>
    ),
  },
  {
    name: '서점',
    pic: (
      <>
        <path d="M32 16C24 8 12 8 3 10v42c9-2 21-2 29 5 8-7 20-7 29-5V10c-9-2-21-2-29 6z" fill="#1e8f8a" />
        <path d="M32 20c-7-6-15-6-23-5v31c8-1 16 0 23 5 7-5 15-6 23-5V15c-8-1-16-1-23 5z" fill="#fffaf0" />
        <path d="M32 20v31M15 24q7 0 11 3M15 32q7 0 11 3M49 24q-7 0-11 3M49 32q-7 0-11 3" stroke="#1e8f8a" strokeWidth="3" fill="none" />
      </>
    ),
  },
  {
    name: '공원',
    pic: (
      <>
        <path d="M16 36h6v22h-6zM43 42h6v16h-6z" fill="#8a5a32" />
        <circle cx="19" cy="24" r="17" fill="#3f9a46" />
        <path d="M46 14l15 34H31z" fill="#226b3c" />
        <circle cx="13" cy="20" r="3" fill="#e2472f" />
        <circle cx="25" cy="28" r="3" fill="#e2472f" />
      </>
    ),
  },
  {
    name: '분수',
    pic: (
      <>
        <path d="M32 40V13M32 15q-14-10-19 10M32 15q14-10 19 10M32 24q-8-7-11 6M32 24q8-7 11 6" stroke="#39a0de" strokeWidth="5" fill="none" strokeLinecap="round" />
        <path d="M18 34h28l-6 9H24z" fill="#a9a29b" />
        <path d="M28 42h8v8h-8z" fill="#8b847d" />
        <path d="M4 46h56l-6 12H10z" fill="#a9a29b" />
        <path d="M8 46h48v4H8z" fill="#7cc6ee" />
      </>
    ),
  },
  {
    name: '시계탑',
    pic: (
      <>
        <path d="M32 1l13 16H19z" fill="#7b3f98" />
        <path d="M20 17h24v41H20z" fill="#d9b48a" />
        <path d="M14 52h36v6H14z" fill="#a27c56" />
        <circle cx="32" cy="29" r="9.5" fill="#fff" stroke="#7b3f98" strokeWidth="2.5" />
        <path d="M32 23v6l4 3" stroke="#2a211a" strokeWidth="2.6" fill="none" />
        {win('M28 43h8v9h-8z', '#7a5638')}
      </>
    ),
  },
  {
    name: '놀이공원',
    pic: (
      <>
        <path d="M32 29L18 59M32 29l14 30" stroke="#5d7885" strokeWidth="4" />
        <circle cx="32" cy="29" r="20" fill="none" stroke="#d94f8a" strokeWidth="4" />
        <path d="M12 29h40M32 9v40M18 15l28 28M46 15L18 43" stroke="#d94f8a" strokeWidth="2" />
        {[['32', '9', '#ffd34d'], ['52', '29', '#39a0de'], ['32', '49', '#ffd34d'], ['12', '29', '#39a0de'], ['18', '15', '#5fbf5a'], ['46', '15', '#ef7a3a'], ['46', '43', '#5fbf5a'], ['18', '43', '#ef7a3a']].map(([x, y, c]) => (
          <circle key={x + y} cx={x} cy={y} r="5.5" fill={c} />
        ))}
      </>
    ),
  },
  {
    name: '기차역',
    pic: (
      <>
        <path d="M20 52l-8 8M44 52l8 8" stroke="#6b5f55" strokeWidth="4" />
        <path d="M14 14Q14 5 32 5t18 9v32q0 8-8 8H22q-8 0-8-8z" fill="#d6492f" />
        <path d="M19 16h26v15H19z" fill="#bfe3f2" />
        <path d="M14 36h36v4H14z" fill="#fff" />
        <circle cx="22" cy="46" r="3.5" fill="#ffe27a" />
        <circle cx="42" cy="46" r="3.5" fill="#ffe27a" />
      </>
    ),
  },
  {
    name: '풍차',
    pic: (
      <>
        <path d="M24 26h16l6 32H18z" fill="#f0e4cf" />
        <path d="M22 26q10-14 20 0z" fill="#8f4a33" />
        <path d="M28 46h8v12h-8z" fill="#8f4a33" />
        <g transform="rotate(20 32 25)" fill="#3f78b8">
          <path d="M31 25V1h9v18zM33 25v24h-9V31zM32 24H8v9h18zM32 26h24v-9H38z" />
        </g>
        <circle cx="32" cy="25" r="3.5" fill="#2a211a" />
      </>
    ),
  },
  {
    name: '온실',
    pic: (
      <>
        <path d="M6 56V34C6 18 18 8 32 8s26 10 26 26v22z" fill="#b5e6cf" />
        <path d="M6 56V34C6 18 18 8 32 8s26 10 26 26v22M32 8v48M19 13v43M45 13v43M6 34h52" fill="none" stroke="#2f8f6a" strokeWidth="3.5" />
        <circle cx="25.5" cy="43" r="5" fill="#e5637a" />
        <circle cx="38.5" cy="46" r="5" fill="#f7b22c" />
        <path d="M2 55h60v5H2z" fill="#8a5a32" />
      </>
    ),
  },
  {
    name: '등대',
    pic: (
      <>
        <path d="M2 10l22 5v5L2 25z" fill="#ffd95a" />
        <path d="M24 12h16v11H24z" fill="#ffe9a8" />
        <path d="M32 2l11 10H21z" fill="#2b4a7f" />
        <path d="M23 23h18l5 31H18z" fill="#fbf6ee" />
        <path d="M22 31h20l1.5 8h-23zM19.5 46h25l1.5 8H18z" fill="#e2472f" />
        <path d="M6 54h52v5H6z" fill="#4b93bd" />
      </>
    ),
  },
];

const SIDE = ['왼쪽 위', '오른쪽 위', '왼쪽 아래', '오른쪽 아래'];
/** "왼쪽 위 병원" */
export const placeName = (p: number): string => `${SIDE[p >> 2]} ${TOWN[p].name}`;

export function PlacePic({ place }: { place: number }) {
  return (
    <svg viewBox="0 0 64 64" role="img" aria-label={placeName(place)}>
      {TOWN[place].pic}
    </svg>
  );
}
