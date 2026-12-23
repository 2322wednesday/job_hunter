import { describe, expect, it } from 'vitest';
import { readKey, typeDigit } from './typed';

const key = (k: string, code = '', mod = {}) => readKey({ key: k, code, ctrlKey: false, metaKey: false, altKey: false, ...mod });

describe('typeDigit', () => {
  it('takes 3-9 at once and lets 1 and 2 wait', () => {
    for (let d = 3; d <= 9; d++) expect(typeDigit('', d)).toEqual({ text: String(d), done: true });
    expect(typeDigit('', 1)).toEqual({ text: '1', done: false });
    expect(typeDigit('', 2)).toEqual({ text: '2', done: false });
  });
  it('takes two digits at once and ignores a leading 0', () => {
    expect(typeDigit('1', 0)).toEqual({ text: '10', done: true });
    expect(typeDigit('2', 6)).toEqual({ text: '26', done: true });
    expect(typeDigit('', 0)).toEqual({ text: '', done: false });
  });
});

describe('readKey', () => {
  it('reads letters also with the Hangul layout or an open composition', () => {
    expect(key('q', 'KeyQ')).toEqual({ k: 'letter', l: 'Q' });
    expect(key('ㅂ', 'KeyQ')).toEqual({ k: 'letter', l: 'Q' });
    expect(key('Process', 'KeyM')).toEqual({ k: 'letter', l: 'M' });
  });
  it('reads digits, Enter and Backspace, and leaves shortcuts alone', () => {
    expect(key('7', 'Numpad7')).toEqual({ k: 'digit', d: 7 });
    expect(key('Enter', 'NumpadEnter')).toEqual({ k: 'enter' });
    expect(key('Backspace', 'Backspace')).toEqual({ k: 'back' });
    expect(key('r', 'KeyR', { metaKey: true })).toBeNull();
    expect(key('F5', 'F5')).toBeNull();
  });
});
