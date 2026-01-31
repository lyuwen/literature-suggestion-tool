// tests/setup.ts
// Global test setup
import 'jest';

// Increase timeout for tests that might take longer
jest.setTimeout(10000);

// Mock console methods to keep test output clean
const originalConsoleLog = console.log;
const originalConsoleError = console.error;

beforeAll(() => {
  console.log = jest.fn();
  console.error = jest.fn();
});

afterAll(() => {
  console.log = originalConsoleLog;
  console.error = originalConsoleError;
});