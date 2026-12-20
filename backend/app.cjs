// Startup file for hosts that load Node apps with require(), such as cPanel's
// "Setup Node.js App" (Phusion Passenger or LiteSpeed). The API is an ES module
// with top-level await, so it is loaded with a dynamic import. Those hosts also
// take over server.listen(), so PORT is ignored there. See DEPLOY-CPANEL.md.
// Run from this folder so the .env file next to it is found.
process.chdir(__dirname);

import('./dist/server.js').catch((error) => {
  console.error('Failed to start the API:', error);
  process.exit(1);
});
