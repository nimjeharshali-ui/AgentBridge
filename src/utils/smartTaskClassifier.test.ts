import assert from 'node:assert/strict';
import test from 'node:test';
import { classifyTaskCategory } from './smartTaskClassifier';

test('classifies the requested task domains distinctly', () => {
  const cases = [
    ['Plan a 5-day trip to Osaka', 'Travel'],
    ['Compare prices for a new camera', 'Shopping'],
    ['Help me prepare for a job search', 'Career'],
    ['Find courses to learn data analysis', 'Education'],
    ['Conduct market research on home solar', 'Business Research'],
    ['Plan a relocation to Berlin', 'Relocation'],
    ['Build a React web app for inventory', 'Software Development'],
    ['Research the history of public libraries', 'General Research'],
  ] as const;

  for (const [prompt, expected] of cases) {
    assert.equal(classifyTaskCategory(prompt), expected, prompt);
  }
});
