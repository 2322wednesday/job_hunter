// What Hamchiz says (pure). Short lines in the pixel font: at most two lines in the bubble on a 360 px phone
// (lines.test.ts measures them). It never scolds, begs, worries or mentions a missed day.
import type { StreakEvent } from '../types/state';
import { foodName } from '../pet/foods';
import { josa, type Bites, type PetMood, type PetStage } from '../pet/pet';

export interface Moment {
  stage: PetStage;
  mood: PetMood;
  /** 0-23 in Seoul */
  hour: number;
  /** today's snacks, oldest first */
  foods: readonly string[];
  bites: Bites;
}

type Part = 'morning' | 'day' | 'evening' | 'night';
export const partOf = (hour: number): Part => (hour < 4 || hour >= 22 ? 'night' : hour < 12 ? 'morning' : hour < 17 ? 'day' : 'evening');

// The first line of a list is what the learner sees on opening the app, one more each day: at least six per moment,
// so that the same words do not come back every third morning. WAKING is said by a hamster with its eyes closed.
const WAKING: Record<Part, string[]> = {
  morning: ['좋은 아침이에요', '하암, 잘 잤어요?', '아침이라 볼이 가벼워요', '음냐, 치즈 꿈을 꿨어요', '기지개부터 켤게요', '톱밥이 폭신폭신해요'],
  day: ['볕이 좋아서 졸았어요', '밥 먹고 나면 졸려요', '낮잠 자기 좋은 날이에요', '음냐, 씨앗 꿈을 꿨어요', '볼을 베고 누웠어요', '하암, 눈이 스르르 감겨요'],
  evening: ['오늘 하루 어땠어요?', '저녁이면 노곤해요', '하암, 하품이 나와요', '동그랗게 말고 있었어요', '저녁 바람이 좋아요', '톱밥이 폭신폭신해요'],
  night: ['조용해서 좋은 밤이에요', '별을 세다가 졸았어요', '음냐, 달이 치즈였어요', '눈꺼풀이 무거워요', '하암, 밤이 깊었어요', '볼을 베고 누웠어요'],
};
const BUSY = ['볼이 조금 무거워졌어요', '배운 것도 볼에 넣어 뒀어요', '지금 딱 좋아요', '귀가 쫑긋해졌어요', '쳇바퀴 돌린 기분이에요', '발바닥이 따끈해요'];
const FULL: Record<Part, string[]> = {
  morning: ['아침부터 볼이 빵빵해요', '오늘 몫을 벌써 채웠어요', '볼에 빈자리가 없어요', '든든한 아침이에요', '콧노래가 나와요', '볼이 묵직해서 좋아요'],
  day: ['볼이 빵빵해요', '오늘 몫을 다 채웠어요', '볼에 빈자리가 없어요', '배도 볼도 든든해요', '콧노래가 나와요', '볼이 묵직해서 좋아요'],
  evening: ['볼이 빵빵해요', '오늘 몫을 다 채웠어요', '이제 푹 쉬어도 돼요', '볼에 빈자리가 없어요', '콧노래가 나와요', '볼이 묵직해서 좋아요'],
  night: ['오늘 몫을 다 채웠어요', '이제 푹 쉬어도 돼요', '잘 자요, 내일 또 봐요', '볼을 베고 잘래요', '좋은 꿈 꿔요', '볼이 빵빵해요'],
};
const TOUCH = ['앗, 간지러워요', '쓰담쓰담 좋아요', '볼은 살살 만져 주세요', '코가 벌름벌름해요', '찍찍, 반가워요', '귀 뒤가 제일 좋아요'];
const OWN: Record<PetStage, string[]> = {
  0: [],
  1: ['머리에 치즈 묻었어요?', '밖은 참 넓네요'],
  2: ['저 조금 컸어요', '볼에 몇 개나 들어갈까요?'],
  3: ['넥타이 똑바로 맸나요?', '면접 가는 날엔 넥타이죠'],
};
const INSIDE = ['치즈 안은 따뜻해요', '사각사각, 갉는 중이에요', '밖에서 좋은 냄새가 나요'];
const INSIDE_OPEN = ['구멍이 조금 생겼어요', '빛이 보여요', '곧 나갈 것 같아요'];
const KNOCK = ['똑똑, 저 여기 있어요', '치즈가 흔들흔들해요'];

const turn = <T,>(list: readonly T[], by: number): T[] => list.map((_, i) => list[(((i + by) % list.length) + list.length) % list.length]);

/** The lines for this moment: the first is shown, every tap brings the next. `seed` varies the start from day to day. */
export function linesFor(m: Moment, seed = 0): string[] {
  if (m.stage === 0) return [...turn(m.bites ? INSIDE_OPEN : INSIDE, seed), ...turn(KNOCK, seed)];
  const part = partOf(m.hour);
  const last = m.foods.at(-1);
  const talk =
    m.mood === 'sleepy'
      ? turn(WAKING[part], seed)
      : m.mood === 'happy'
        ? turn(FULL[part], seed)
        : turn([...(last ? [`${foodName(last)}${josa(foodName(last), '을/를')} 볼에 넣어 뒀어요`] : []), ...BUSY], seed);
  const play = turn([...TOUCH, ...OWN[m.stage]], seed * 3);
  // said and touched by turns: a tap is answered as a tap
  const out: string[] = [];
  for (let i = 0; i < Math.max(talk.length, play.length); i++) {
    if (talk[i]) out.push(talk[i]);
    if (play[i]) out.push(play[i]);
  }
  return out;
}

export const everyLine = (): string[] => [
  ...Object.values(WAKING).flat(),
  ...BUSY,
  ...Object.values(FULL).flat(),
  ...TOUCH,
  ...Object.values(OWN).flat(),
  ...INSIDE,
  ...INSIDE_OPEN,
  ...KNOCK,
];

// ---------------------------------------------------------------- the end of a session

export interface ResultMoment {
  stage: PetStage;
  food?: string;
  /** the snack is eaten */
  ate: boolean;
  /** nothing was earned: left at once, or not a single answer */
  empty?: boolean;
  good?: boolean;
  /** this session reached today's goal */
  reached: boolean;
  /** the stage that has just begun */
  grew: PetStage | null;
}

export const GREW: Record<PetStage, string> = {
  0: '',
  1: '치즈를 다 뚫고 나왔어요',
  2: '어린이가 됐어요. 볼도 커졌어요',
  3: '넥타이를 맸어요. 어울려요?',
};

/** met every day at the goal, and after every good session: the words change from one to the next */
const REACHED = ['오늘 몫을 다 채웠어요', '볼이 꽉 찼어요. 고마워요', '오늘 볼은 만석이에요'];
const PRAISE = ['정말 잘했어요', '척척 해냈네요', '우아, 멋져요', '보는 내내 신났어요'];

export function resultLine(m: ResultMoment, seed = 0): string {
  if (m.grew) return GREW[m.grew];
  if (m.stage === 0) return m.empty ? '다음에 또 같이 해요' : '사각사각, 조금 더 갉았어요';
  const name = m.food && foodName(m.food);
  if (name && !m.ate) return `${name} 잘 먹을게요`;
  if (m.reached) return turn(REACHED, seed)[0];
  if (m.good) return `${turn(PRAISE, seed)[0]}${name ? '. 냠냠' : ''}`;
  return name ? `냠냠, ${name} 맛있어요` : '수고했어요';
}

/** What happened to the streak, in words; the day count comes first. */
export function streakLines(events: readonly StreakEvent[]): { icon: 'flame' | 'shield'; text: string }[] {
  const order: StreakEvent['type'][] = ['extended', 'started', 'freeze-used', 'freeze-earned'];
  const text = (e: StreakEvent): string => {
    switch (e.type) {
      case 'extended':
        return `연속 ${e.value}일째예요`;
      case 'started':
        return '연속 기록 1일째예요';
      case 'freeze-used':
        return `쉬는 날 ${e.value}일은 보호권이 채웠어요`;
      case 'freeze-earned':
        return `보호권이 생겼어요. 지금 ${e.value}개예요`;
    }
  };
  return [...events].sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type)).map((e) => ({ icon: e.type.startsWith('freeze') ? 'shield' : 'flame', text: text(e) }));
}

/** "콩이라고", "치즈라고" */
export const calledLine = (name: string): string => `이제 ${name}${josa(name, '이/가') === '이' ? '이' : ''}라고 부를게요`;
