/// <reference types="jest" />
import { isValidEmail, passwordProblem } from './validation';

describe('isValidEmail', () => {
  it('accepts normal addresses', () => {
    expect(isValidEmail('noa@gmail.com')).toBe(true);
    expect(isValidEmail(' noa.cohen+uni@mail.jct.ac.il ')).toBe(true);
  });
  it('rejects broken ones', () => {
    for (const bad of ['', 'noa', 'noa@', 'noa@gmail', '@gmail.com', 'no a@gmail.com', 'noa@gmail.c']) {
      expect(isValidEmail(bad)).toBe(false);
    }
  });
});

describe('passwordProblem', () => {
  it('needs 8 characters', () => expect(passwordProblem('abc123')).toMatch('8'));
  it('needs a letter', () => expect(passwordProblem('12345678')).toMatch('אות'));
  it('needs a digit', () => expect(passwordProblem('abcdefgh')).toMatch('ספרה'));
  it('accepts Hebrew letters', () => expect(passwordProblem('שלום1234')).toBeNull());
  it('accepts a good password', () => expect(passwordProblem('orbit2026')).toBeNull());
});
