// Startup file for cPanel "Setup Node.js App" (Phusion Passenger or LiteSpeed).
// It starts the Next.js standalone server kept in ./standalone. Keeping that
// server's own node_modules out of the application root leaves the root free for
// the node_modules link cPanel manages. The host takes over server.listen(), so
// PORT is ignored. See DEPLOY-CPANEL.md.
require('./standalone/server.js');
