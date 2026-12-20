# Chess Context Lab patch

Base: tiny_http 0.12.0 from crates.io. Original crate checksum:
`389915df6413a2e74fb181895f933386023c71110878cd0825588928e64cdc82`.
Upstream: <https://github.com/tiny-http/tiny-http>, MIT OR Apache-2.0.
Both licenses are retained. Source, manifests, and README are copied from
the pinned crate; unrelated upstream examples and tests are omitted.

Only `src/util/task_pool.rs` has changed. Dispatch counts queued tasks as
reservations against sleeping workers. Previously, a waiter notified but
not yet scheduled could be counted available again for several connections.
Once each worker blocked reading a persistent connection, further queued
connections could remain unhandled until an existing connection closed.

The regression reproduces that scheduling boundary using real blocking
jobs and pending reservations. It failed before the one-condition fix.
Run `cargo test -p ccl-alive --test http_pool`. The app's Chrome startup
stress test is `node scripts/test-ui-startup.mjs` and checks complete static
loads and application readiness; it does not qualify native WebView2.

This patch does not change HTTP parsing, routes, application data, or UI.
It preserves upstream's elastic thread policy; it is not a claim of a
bounded HTTP connection pool. The server remains bound to loopback.
