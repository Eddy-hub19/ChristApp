import { BUG_LIMITS, cleanBugField, cleanBugText, isBugStatus, sniffImage } from './kingdom.bugs';

const pad = (b: number[]) => Buffer.concat([Buffer.from(b), Buffer.alloc(16)]);

describe('kingdom bug reports', () => {
  it('определяет картинки по содержимому', () => {
    expect(sniffImage(pad([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
    expect(sniffImage(pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe('image/png');
    expect(sniffImage(Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBPVP8 ')]))).toBe('image/webp');
  });
  it('отвергает не картинки и подделки', () => {
    expect(sniffImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBeNull();
    expect(sniffImage(Buffer.from('%PDF-1.7 some text here'))).toBeNull();
    expect(sniffImage(Buffer.alloc(4))).toBeNull();
  });
  it('чистит текст и поля', () => {
    expect(cleanBugText('  hi\u0000 there  ')).toBe('hi there');
    expect(cleanBugText('a'.repeat(BUG_LIMITS.maxText + 50)).length).toBe(BUG_LIMITS.maxText);
    expect(cleanBugText(5)).toBe('');
    expect(cleanBugField('Mozilla\n  x', 5)).toBe('Mozil');
  });
  it('статусы', () => {
    expect(isBugStatus('new') && isBugStatus('work') && isBugStatus('fixed')).toBe(true);
    expect(isBugStatus('done')).toBe(false);
  });
});
