// no-op stub — see vitest.config.ts alias. The real "server-only" package
// throws when imported outside Next's bundler context, which includes
// Vitest; these tests intentionally exercise server-only modules directly.
export {};
