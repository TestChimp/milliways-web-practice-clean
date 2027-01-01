import { mergeTests } from '@playwright/test';
import { test as user } from './user.fixture.js';

export const test = mergeTests(user);
export { expect } from '@playwright/test';
