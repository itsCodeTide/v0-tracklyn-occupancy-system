const { createServerlessApp } = require("../../apps/api/dist/serverless-app.js");

let appPromise;

module.exports = async function handler(req, res) {
  appPromise ||= createServerlessApp();
  const app = await appPromise;
  const expressApp = app.getHttpAdapter().getInstance();
  const requestUrl = new URL(req.url || "/", "http://localhost");
  requestUrl.pathname = requestUrl.pathname.replace(/^\/(?:api\/)?backend(?=\/|$)/, "") || "/";

  // Vercel adds the catch-all segment as a `path` query parameter. It is a
  // routing detail, not part of the request Nest should receive.
  const catchAllPath = requestUrl.searchParams.get("path");
  const forwardedPath = requestUrl.pathname.replace(/^\//, "");
  if (catchAllPath === forwardedPath) requestUrl.searchParams.delete("path");

  req.url = `${requestUrl.pathname}${requestUrl.search}`;
  return expressApp(req, res);
};
