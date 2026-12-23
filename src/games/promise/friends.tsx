// The three friends. 16 × 16 pixels, as in ../art.
import { HamFace, makeFace } from '../art';

const RabbitFace = makeFace({
  colors: { K: '#5b4a58', W: '#fdf8f3', S: '#dccfd2', P: '#f4a3ad', B: '#ffb3ab', E: '#2c1a10', H: '#ffffff' },
  rows: [
    '..KK........KK..',
    '.KWWK......KWWK.',
    '.KWPK......KPWK.',
    '.KWPK......KPWK.',
    '.KWPWKKKKKKWPWK.',
    '.KWWWWWWWWWWWWK.',
    'KWWWWWWWWWWWWWWK',
    'KWWHEWWWWWWEHWWK',
    'KWWEEWWWWWWEEWWK',
    'KWWEEWWPPWWEEWWK',
    'KBBWWKWKKWKWWBBK',
    'KBBWWWKWWKWWWBBK',
    'KWWWWWWWWWWWWWSK',
    'KSWWWWWWWWWWWSSK',
    '.KKSSSSSSSSSSKK.',
    '...KKKKKKKKKK...',
  ],
});

const BearFace = makeFace({
  colors: { K: '#3a2117', N: '#9a6440', S: '#7c4d2f', Q: '#d59b78', M: '#f1dcbf', B: '#d9785c', E: '#24130b', H: '#ffffff' },
  rows: [
    '.KKK........KKK.',
    'KNNNK......KNNNK',
    'KNQNNKKKKKKNNQNK',
    'KNNNNNNNNNNNNNNK',
    '.KNNNNNNNNNNNNK.',
    '.KNNNNNNNNNNNNK.',
    'KNNNNNNNNNNNNNNK',
    'KNNHENNNNNNEHNNK',
    'KNNEENNNNNNEENNK',
    'KNNEENMMMMNEENNK',
    'KBBNNMMEEMMNNBBK',
    'KBBNNMEMMEMNNBBK',
    'KNNNNMMEEMMNNNSK',
    '.KNNNNMMMMNNNSK.',
    '..KKSSSSSSSSKK..',
    '....KKKKKKKK....',
  ],
});

export const FRIENDS = [
  { name: '콩이', Face: HamFace },
  { name: '두부', Face: RabbitFace },
  { name: '밤이', Face: BearFace },
];
