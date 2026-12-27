import { page } from '@/test/render';
import { combinePages } from '../combinePages';

const item = (id: string) => ({ id });

describe('combinePages', () => {
  it('flattens pages in server order and keeps only the first copy of each id', () => {
    const pages = [page([item('c'), item('b')], 'next'), page([item('b'), item('a'), item('c'), item('d')])];
    expect(combinePages(pages).map((i) => i.id)).toEqual(['c', 'b', 'a', 'd']);
  });

  it('keeps the first occurrence object when a duplicate differs', () => {
    const first = { id: 'x', title: 'first' };
    const later = { id: 'x', title: 'later' };
    expect(combinePages([page([first]), page([later])])).toEqual([first]);
  });

  it('returns an empty list for no data', () => {
    expect(combinePages(undefined)).toEqual([]);
    expect(combinePages([])).toEqual([]);
    expect(combinePages([page([])])).toEqual([]);
  });
});
