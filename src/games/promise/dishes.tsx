// 25 dishes seen from above, 64 × 64. Order = questions.ts: red, yellow, brown, green, white, five times over.
// They must be told apart in half a second: every dish has its own dish or board, one big shape, 2-4 flat colours.
import type { ReactNode } from 'react';

const RIM = '#cdbb9f';
const Plate = ({ c = '#ffffff', rim = RIM }: { c?: string; rim?: string }) => (
  <>
    <circle cx="32" cy="32" r="31" fill={rim} />
    <circle cx="32" cy="32" r="28.5" fill={c} />
  </>
);
const Bowl = ({ rim, soup }: { rim: string; soup: string }) => (
  <>
    <circle cx="32" cy="32" r="31" fill={rim} />
    <circle cx="32" cy="32" r="25" fill={soup} />
  </>
);
const Wood = () => <rect x="2" y="8" width="60" height="48" rx="6" fill="#c08a4c" />;
/** the same thing at several places: [x, y, turn] */
const Many = ({ at, children }: { at: [number, number, number?][]; children: ReactNode }) =>
  at.map(([x, y, r = 0], i) => (
    <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}>
      {children}
    </g>
  ));
const line = (d: string, stroke: string, w: number) => <path d={d} fill="none" stroke={stroke} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;

export const DISH: { name: string; pic: ReactNode }[] = [
  {
    name: '찌개',
    pic: (
      <>
        <path d="M0 24h10v16H0zM54 24h10v16H54z" fill="#3a3231" />
        <circle cx="32" cy="32" r="29" fill="#3a3231" />
        <circle cx="32" cy="32" r="23" fill="#d63a22" />
        <Many at={[[22, 24, 10], [40, 23, -15], [31, 41, 5]]}>
          <rect x="-7" y="-6" width="14" height="12" rx="2" fill="#fff6e4" />
        </Many>
        <Many at={[[31, 27], [44, 37], [19, 38]]}>
          <circle r="3" fill="#4f9e3f" />
        </Many>
      </>
    ),
  },
  {
    name: '카레',
    pic: (
      <>
        <Plate />
        <path d="M32 9a23 23 0 0 1 0 46q-9-11 0-23t0-23z" fill="#eda01c" />
        <path d="M30 11a21.5 21.5 0 0 0 0 42q-8-10 0-21t0-21z" fill="#fbf5e6" stroke="#e2d6bf" strokeWidth="1.5" />
        <Many at={[[43, 23, 20], [46, 38, -10]]}>
          <rect x="-5" y="-5" width="10" height="10" rx="2" fill="#e4571f" />
        </Many>
        <circle cx="38" cy="45" r="4" fill="#5aa345" />
      </>
    ),
  },
  {
    name: '짜장면',
    pic: (
      <>
        <Bowl rim="#e9dcc6" soup="#4a2a1b" />
        {line('M14 28q9-9 18 0t18 0M13 37q9-9 19 0t19 0M19 46q7-7 13 0t13 0M20 20q6-6 12 0t12 0', '#8a5a3a', 3.4)}
        <Many at={[[29, 27, 35], [36, 33, 60], [28, 37, 10]]}>
          <rect x="-9" y="-2" width="18" height="4" rx="2" fill="#6cc04a" />
        </Many>
      </>
    ),
  },
  {
    name: '샐러드',
    pic: (
      <>
        <Bowl rim="#a8713a" soup="#dff0c0" />
        <Many at={[[22, 22, -30], [42, 21, 25], [47, 38, 80], [32, 46, 180], [17, 38, -90]]}>
          <path d="M0 11q-12-4-9-14 3-7 9-8 6 1 9 8 3 10-9 14z" fill="#4fa23c" />
          <path d="M0 9V-7" stroke="#b9e08d" strokeWidth="2" />
        </Many>
        <Many at={[[31, 30], [43, 45], [22, 47]]}>
          <circle r="5.5" fill="#e23b2e" />
        </Many>
      </>
    ),
  },
  {
    name: '계란',
    pic: (
      <>
        <Plate c="#6fa8d6" rim="#3f7cae" />
        <path d="M32 11c8-3 12 5 17 9s5 13 1 18-6 14-15 14-10-3-16-6-9-9-8-16 4-10 9-13 6-4 12-6z" fill="#fffdf6" />
        <circle cx="32" cy="32" r="9.5" fill="#fbb21d" />
      </>
    ),
  },
  {
    name: '떡볶이',
    pic: (
      <>
        <rect x="1" y="10" width="62" height="44" rx="10" fill="#3f8f7b" />
        <rect x="6" y="15" width="52" height="34" rx="6" fill="#d9301f" />
        <Many at={[[20, 24, -20], [40, 23, 15], [24, 39, 12], [44, 38, -25]]}>
          <rect x="-10" y="-4.5" width="20" height="9" rx="4.5" fill="#ffd9c2" />
        </Many>
      </>
    ),
  },
  {
    name: '오믈렛',
    pic: (
      <>
        <Plate />
        <path d="M8 34c2-14 14-19 25-19s22 6 23 17-10 17-24 17S7 44 8 34z" fill="#fbc52d" />
        {line('M15 34l7-8 5 13 7-14 6 13 9-11', '#d9301f', 4.5)}
      </>
    ),
  },
  {
    name: '돈가스',
    pic: (
      <>
        <Plate c="#f4efe6" />
        <Many at={[[17, 35], [26, 34], [35, 33], [44, 32]]}>
          <rect x="-4" y="-15" width="8" height="30" rx="4" fill="#a5601f" />
          <path d="M-1.5-10v20" stroke="#d28d3f" strokeWidth="2" />
        </Many>
        <path d="M34 53c-9 3-15-1-16-3 8 2 18-1 33-10-1 6-8 11-17 13z" fill="#a9d66c" />
      </>
    ),
  },
  {
    name: '김밥',
    pic: (
      <Many at={[[18, 17], [46, 17], [32, 33], [17, 48], [47, 48]]}>
        <circle r="13.5" fill="#1f3b2c" />
        <circle r="10" fill="#fdf9ee" />
        <path d="M-5-5h5v5h-5z" fill="#f28c1f" />
        <path d="M0-5h5v5H0z" fill="#ffd23f" />
        <path d="M-5 0h5v5h-5z" fill="#4fa23c" />
        <path d="M0 0h5v5H0z" fill="#d9483a" />
      </Many>
    ),
  },
  {
    name: '만두',
    pic: (
      <>
        <circle cx="32" cy="32" r="31" fill="#b57c3d" />
        <circle cx="32" cy="32" r="26" fill="#e3bd84" />
        <path d="M8 23h48M6 32h52M8 41h48" stroke="#c99a5b" strokeWidth="2" />
        <Many at={[[32, 20, 0], [21, 41, -25], [44, 40, 25]]}>
          <path d="M-13 6Q-12-9 0-9T13 6q-13 5-26 0z" fill="#fffaf0" stroke="#d9c6a4" strokeWidth="1.5" />
          <path d="M-6-3l2 5M0-5v6M6-3l-2 5" stroke="#cdb690" strokeWidth="1.8" />
        </Many>
      </>
    ),
  },
  {
    name: '피자',
    pic: (
      <>
        <circle cx="32" cy="32" r="31" fill="#d18a38" />
        <circle cx="32" cy="32" r="26" fill="#e2472f" />
        <Many at={[[32, 16], [48, 32], [32, 48], [16, 32]]}>
          <circle r="5.5" fill="#fff0c9" />
        </Many>
        <path d="M11 11l42 42M53 11L11 53" stroke="#fff6e0" strokeWidth="3.5" />
      </>
    ),
  },
  {
    name: '새우튀김',
    pic: (
      <>
        <Wood />
        <Many at={[[22, 33, -8], [44, 33, -8]]}>
          <path d="M-7-13C-8-20 6-20 7-10S5 12 2 13s-7 0-6-5 0-14-3-21z" fill="#f7b733" />
          <path d="M-4-10l7-2M-3-3l8-1M-3 4l7 0" stroke="#d98a16" strokeWidth="2.2" />
          <path d="M-1 12l-8 8 9-1 5 4 1-11z" fill="#e2401f" />
        </Many>
      </>
    ),
  },
  {
    name: '햄버거',
    pic: (
      <>
        <Many at={[[32, 5], [51, 13], [59, 32], [51, 51], [32, 59], [13, 51], [5, 32], [13, 13]]}>
          <circle r="6" fill="#58ab42" />
        </Many>
        <circle cx="32" cy="32" r="26" fill="#c47a2c" />
        <circle cx="32" cy="30" r="21" fill="#d9923f" />
        <Many at={[[24, 20, 30], [38, 18, -20], [32, 29, 80], [20, 33, -30], [44, 30, 20], [28, 42, 10], [41, 41, 60]]}>
          <ellipse rx="3.6" ry="2.1" fill="#fff2d2" />
        </Many>
      </>
    ),
  },
  {
    name: '미역국',
    pic: (
      <>
        <Bowl rim="#f5f0e6" soup="#7fa36a" />
        <circle cx="32" cy="32" r="30" fill="none" stroke="#3f6fb0" strokeWidth="2.5" />
        {line('M15 27q6-8 12-1t13-3M20 40q7-7 12 0t15-4M29 17q8-3 11 3M27 50q7-5 12-1', '#1f4a2f', 6)}
      </>
    ),
  },
  {
    name: '우동',
    pic: (
      <>
        <Bowl rim="#2b4a7f" soup="#e7c98d" />
        {line('M12 30q10-10 20 0t20 0M12 39q10-10 20 0t20 0M18 48q7-7 14 0t14 0M18 21q7-7 14 0t14 0', '#fffaf0', 5)}
        <circle cx="42" cy="26" r="8.5" fill="#ffffff" stroke="#d9c6a4" strokeWidth="1.5" />
        {line('M38 27a4 4 0 1 1 5 3', '#e8629a', 3)}
      </>
    ),
  },
  {
    name: '파스타',
    pic: (
      <>
        <Plate c="#fbf8f1" rim="#e3a7a0" />
        <circle cx="32" cy="32" r="17" fill="#d43a24" />
        {line('M32 32a4 4 0 1 1 4 4 8 8 0 1 1 4-10 12.5 12.5 0 1 1-13-8', '#ffb59a', 2.6)}
        <Many at={[[27, 24, -35], [38, 25, 40]]}>
          <path d="M0 5Q-6-1 0-8 6-1 0 5z" fill="#3f9a3a" />
        </Many>
      </>
    ),
  },
  {
    name: '옥수수',
    pic: (
      <g transform="rotate(38 32 32)">
        <path d="M20 40Q10 52 24 66q8 4 16 0 14-14 4-26z" fill="#5aa345" />
        <path d="M32-4c9 0 13 12 13 26s-3 28-13 28-13-14-13-28S23-4 32-4z" fill="#fcc932" />
        <path d="M27 0v48M37 0v48M20 10h24M19 19h26M19 28h26M20 37h24" stroke="#d99512" strokeWidth="2" />
        <path d="M18 42q4 16 14 26 10-10 14-26-8 10-14 10t-14-10z" fill="#7cc25a" />
      </g>
    ),
  },
  {
    name: '치킨',
    pic: (
      <>
        <Plate c="#fff3df" rim="#d9483a" />
        <Many at={[[23, 29, 25], [43, 34, 205]]}>
          <path d="M-2.5 6h5v13h-5z" fill="#fffaf0" stroke="#d9c6a4" strokeWidth="1" />
          <circle cx="-2.8" cy="20" r="3.4" fill="#fffaf0" stroke="#d9c6a4" strokeWidth="1" />
          <circle cx="2.8" cy="20" r="3.4" fill="#fffaf0" stroke="#d9c6a4" strokeWidth="1" />
          <path d="M0-18c8 0 11 8 9 16S4 11 0 11-7 6-9-2-8-18 0-18z" fill="#a85a1a" />
          <path d="M-4-10q4-4 8 0" stroke="#dc9445" strokeWidth="2.6" fill="none" />
        </Many>
      </>
    ),
  },
  {
    name: '아보카도',
    pic: (
      <>
        <Plate />
        <Many at={[[21, 32, -12], [44, 32, 12]]}>
          <path d="M0-20C6-20 7-8 9-3s2 21-9 21-11-15-9-21 3-17 9-17z" fill="#2f5f2a" />
          <path d="M0-16c4 0 4 9 6 14s2 16-6 16-8-11-6-16 2-14 6-14z" fill="#c5dd7a" />
        </Many>
        <circle cx="21.5" cy="37" r="5.5" fill="#7a4a24" />
        <circle cx="43.5" cy="37" r="5.5" fill="#9fbf4f" />
      </>
    ),
  },
  {
    name: '주먹밥',
    pic: (
      <>
        <Wood />
        <path d="M32 6c5 0 8 5 12 13l9 18c4 9 1 14-7 14H18c-8 0-11-5-7-14l9-18C24 11 27 6 32 6z" fill="#fffdf6" stroke="#d9c6a4" strokeWidth="1.5" />
        <path d="M22 34h20v17H22z" fill="#1f3b2c" />
      </>
    ),
  },
  {
    name: '토마토',
    pic: (
      <>
        <Plate c="#fbf8f1" />
        <Many at={[[32, 19], [20, 40], [44, 40]]}>
          <circle r="12" fill="#d9301f" />
          <circle r="9" fill="#ef6a4c" />
          <path d="M0-8V8M-7-4L7 4M-7 4L7-4" stroke="#d9301f" strokeWidth="2.6" />
        </Many>
      </>
    ),
  },
  {
    name: '호박죽',
    pic: (
      <>
        <Bowl rim="#7a4b8c" soup="#f5a81c" />
        {line('M32 32a4 4 0 1 1 4 4 8.5 8.5 0 1 1 4-11 13 13 0 1 1-13-8', '#fff3d6', 3.6)}
      </>
    ),
  },
  {
    name: '스테이크',
    pic: (
      <>
        <rect x="42" y="42" width="26" height="9" rx="4" transform="rotate(45 45 46)" fill="#2d2a2b" />
        <circle cx="29" cy="29" r="28" fill="#2d2a2b" />
        <circle cx="29" cy="29" r="23" fill="#4a4546" />
        <path d="M14 24c3-9 13-12 22-9s13 11 9 18-10 5-15 9-13 2-16-4-2-9 0-14z" fill="#8a4524" />
        <path d="M20 21l18 18M28 17l14 14M15 28l13 13" stroke="#552612" strokeWidth="3" />
        <rect x="24" y="23" width="10" height="9" rx="1.5" fill="#ffd95a" />
      </>
    ),
  },
  {
    name: '파전',
    pic: (
      <>
        <path d="M32 2c9 0 12 3 18 8s12 12 11 22-3 15-10 21-11 9-20 9-15-3-21-9S2 41 3 31 7 15 13 10 23 2 32 2z" fill="#d9b13c" />
        <circle cx="32" cy="32" r="24" fill="#e9cf6b" />
        {line('M18 15v34M27 10v44M37 10v44M46 15v34', '#3f8f36', 5)}
        <Many at={[[22, 27, 30], [42, 36, -30], [32, 20, 0]]}>
          <path d="M-5 0a5 5 0 0 1 10 0" stroke="#ef7a5a" strokeWidth="3.4" fill="none" />
        </Many>
      </>
    ),
  },
  {
    name: '초밥',
    pic: (
      <>
        <rect x="1" y="12" width="62" height="40" rx="3" fill="#26221f" />
        <Many at={[[20, 32, 12], [44, 32, 12]]}>
          <rect x="-9" y="-17" width="18" height="34" rx="8" fill="#fffdf6" />
          <rect x="-8.5" y="-13" width="17" height="26" rx="6" fill="#ff8d4d" />
          <path d="M-7-6L7-10M-7 1L7-3M-7 8L7 4" stroke="#ffd9bd" strokeWidth="2.4" />
        </Many>
      </>
    ),
  },
];

export function DishPic({ dish }: { dish: number }) {
  return (
    <svg viewBox="0 0 64 64" role="img" aria-label={DISH[dish].name}>
      {DISH[dish].pic}
    </svg>
  );
}
