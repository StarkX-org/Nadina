import { studentProfileSchema } from '../schema';

describe('studentProfileSchema', () => {
  it('trims and accepts a valid profile', () => {
    expect(studentProfileSchema.parse({ displayName: '  Sam Lee ', university: 'Example University' })).toEqual({
      displayName: 'Sam Lee',
      university: 'Example University',
    });
  });

  it('rejects blank and too-long values', () => {
    const result = studentProfileSchema.safeParse({ displayName: '   ', university: 'x'.repeat(151) });
    expect(result.success).toBe(false);
    const fields = result.error?.issues.map((issue) => issue.path[0]);
    expect(fields).toEqual(expect.arrayContaining(['displayName', 'university']));
  });
});
