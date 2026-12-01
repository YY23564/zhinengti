import 'vitest';

// Vitest 5's mapped Chai chain loses `not` in the TypeScript 7 declaration merge.
// Runtime support is covered by the existing negative assertions.
declare module 'vitest' {
  interface Assertion<R, T> {
    not: Assertion<R, T>;
  }
}
