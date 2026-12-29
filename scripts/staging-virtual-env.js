// FORAY Staging Virtual Environment Module
// Prevents Expo's development transform-worker from overlaying .env.local on top of staging env vars.
export const env = process.env;

