/**
 * Loaded before the website's server starts (see Dockerfile: node --import).
 *
 * Next.js forwards /api requests to the backend without adding the client's address to
 * X-Forwarded-For, and passes on whatever that header already says. The backend's login
 * limits then see either no address or one the client made up (DEF-13). This adds the
 * address the request really came from to the end of the header, as a reverse proxy does,
 * so the backend can trust the last entry (TRUST_PROXY=1).
 */
import http from 'node:http';

const emit = http.Server.prototype.emit;

http.Server.prototype.emit = function emitWithClientAddress(event, req, ...rest) {
  if (event === 'request' && req.socket?.remoteAddress) {
    const previous = req.headers['x-forwarded-for'];
    req.headers['x-forwarded-for'] = previous ? `${previous}, ${req.socket.remoteAddress}` : req.socket.remoteAddress;
  }
  return emit.call(this, event, req, ...rest);
};
