import { describe, expect, it } from 'vitest';
import { EARTH_FORMS, FLUID_FORMS, pickForm } from '../src/strikeForms';

describe('strike forms', () => {
  it('never shows the same form twice in a row for one element', () => {
    let prev = '';
    for (let i = 0; i < 200; i++) {
      const form = pickForm('water', FLUID_FORMS);
      expect(form).not.toBe(prev);
      prev = form;
    }
  });

  it('reaches every form', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) seen.add(pickForm('earth', EARTH_FORMS));
    expect([...seen].sort()).toEqual([...EARTH_FORMS].sort());
  });

  it('keeps each element on its own turn', () => {
    const fire = pickForm('fire', FLUID_FORMS, () => 0);
    pickForm('water', FLUID_FORMS, () => 0.99);
    expect(pickForm('fire', FLUID_FORMS, () => 0)).not.toBe(fire);
  });
});
