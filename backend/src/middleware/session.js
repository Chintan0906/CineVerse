const { getUserForSession } = require("../../services/authService");

const COOKIE_NAME = "cineverse_session";

function readSessionToken(req) {
  if (req.cookies?.[COOKIE_NAME]) return req.cookies[COOKIE_NAME];
  const part = (req.headers.cookie || "")
    .split(";")
    .map((p) => p.trim())
    .find((p) => p.startsWith(`${COOKIE_NAME}=`));
  return part ? part.slice(COOKIE_NAME.length + 1) : "";
}

function getSessionUser(req) {
  const token = readSessionToken(req);
  return token ? getUserForSession(token) : null;
}

function requireUser(req, res, next) {
  const user = getSessionUser(req);
  if (!user) return res.status(401).json({ success: false, message: "Not signed in." });
  req.user = user;
  return next();
}

module.exports = { COOKIE_NAME, readSessionToken, getSessionUser, requireUser };
