import { setupServer } from "msw/node";

/**
 * Every test that touches the network declares its own handlers with
 * `server.use(...)`. An unhandled request fails the test on purpose.
 */
export const server = setupServer();
