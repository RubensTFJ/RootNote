import { getMoveTargetMatchScore } from '../move-target-search';

describe('move destination search ranking', () => {
  it('ranks a task title above descendants that only match through their path', () => {
    const parentScore = getMoveTargetMatchScore('Marriage', 'My Tasks / Marriage', 'marriage');
    const childScore = getMoveTargetMatchScore('Book the venue', 'My Tasks / Marriage / Book the venue', 'marriage');

    expect(parentScore).not.toBeNull();
    expect(childScore).not.toBeNull();
    expect(parentScore!).toBeLessThan(childScore!);
  });

  it('ranks exact, prefix, and partial title matches in that order', () => {
    expect(getMoveTargetMatchScore('Marriage', 'My Tasks / Marriage', 'marriage')).toBe(0);
    expect(getMoveTargetMatchScore('Marriage planning', 'My Tasks / Marriage planning', 'marriage')).toBe(1);
    expect(getMoveTargetMatchScore('Plan the marriage', 'My Tasks / Plan the marriage', 'marriage')).toBe(2);
  });
});
