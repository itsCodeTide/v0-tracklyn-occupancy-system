const { createServerlessApp } = require("../../apps/api/dist/serverless-app.js");

let appPromise;

module.exports = async function handler(req, res) {
  appPromise ||= createServerlessApp();
  const app = await appPromise;
  const expressApp = app.getHttpAdapter().getInstance();
  const originalUrl = req.url || "/";
  req.url = originalUrl.replace(/^\/api\/backend(?=\/|\?|$)/, "") || "/";
  return expressApp(req, res);
};
