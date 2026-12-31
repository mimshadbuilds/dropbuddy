// Minimal ambient declarations for the Bun test runner used by client/tests/*.test.ts.
// Client devDependencies intentionally do not add @types/bun.
declare module "bun:test" {
    export function describe(name: string, fn: () => void): void;
    export function it(name: string, fn: () => void | Promise<void>): void;
    export function expect(value: unknown): {
        toBe(expected: unknown): void;
        toEqual(expected: unknown): void;
        toThrow(expected?: string | RegExp): void;
        toContain(expected: string): void;
        toBeInstanceOf(expected: unknown): void;
    };
}
