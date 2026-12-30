import * as Sentry from "@sentry/nextjs";

// Error reports only. Visit recordings (Session Replay) are tracking: they need the
// visitor's consent, and the cookie notice no longer asks for any.
Sentry.init({
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
});
