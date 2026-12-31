process.env.NODE_ENV = "test";
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  "postgresql://postgres:postgres@localhost:55433/fmh_partnerhub_test";
process.env.JWT_SECRET = "test-secret-at-least-32-characters-long-value";
process.env.JWT_ACCESS_TTL_SECONDS = "900";
process.env.REFRESH_TOKEN_TTL_DAYS = "30";
process.env.CORS_ORIGIN = "http://localhost:3000";
