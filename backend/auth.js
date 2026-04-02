const crypto = require("crypto");
const { getUsersCollection } = require("./db");
const AUTH_SECRET = process.env.AUTH_SECRET || "ramble-dev-auth-secret";

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  const [salt, originalHash] = String(storedHash || "").split(":");

  if (!salt || !originalHash) {
    return false;
  }

  const candidateHash = crypto.scryptSync(password, salt, 64);
  const originalBuffer = Buffer.from(originalHash, "hex");

  if (candidateHash.length !== originalBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(candidateHash, originalBuffer);
}

function createToken(user) {
  const payload = {
    id: user.id,
    email: user.email,
    name: user.name,
    issuedAt: Date.now(),
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = crypto
    .createHmac("sha256", AUTH_SECRET)
    .update(encodedPayload)
    .digest("base64url");

  return `${encodedPayload}.${signature}`;
}

function verifyToken(token) {
  const [encodedPayload, signature] = String(token || "").split(".");

  if (!encodedPayload || !signature) {
    return null;
  }

  const expectedSignature = crypto
    .createHmac("sha256", AUTH_SECRET)
    .update(encodedPayload)
    .digest("base64url");

  const signatureBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expectedSignature);

  if (signatureBuffer.length !== expectedBuffer.length) {
    return null;
  }

  if (!crypto.timingSafeEqual(signatureBuffer, expectedBuffer)) {
    return null;
  }

  try {
    return JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

function toPublicUser(user) {
  return {
    id: String(user.id || user._id),
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
}

async function signupUser({ name, email, password }) {
  const cleanName = String(name || "").trim();
  const cleanEmail = normalizeEmail(email);
  const cleanPassword = String(password || "");

  if (cleanName.length < 2) {
    throw new Error("Name must be at least 2 characters long.");
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error("Enter a valid email address.");
  }

  if (cleanPassword.length < 8) {
    throw new Error("Password must be at least 8 characters long.");
  }

  const usersCollection = await getUsersCollection();
  const existingUser = await usersCollection.findOne({ email: cleanEmail });

  if (existingUser) {
    throw new Error("An account with this email already exists.");
  }

  const user = {
    id: crypto.randomUUID(),
    name: cleanName,
    email: cleanEmail,
    passwordHash: hashPassword(cleanPassword),
    createdAt: new Date().toISOString(),
  };

  await usersCollection.insertOne(user);

  return {
    user: toPublicUser(user),
    token: createToken(user),
  };
}

async function loginUser({ email, password }) {
  const cleanEmail = normalizeEmail(email);
  const cleanPassword = String(password || "");
  const usersCollection = await getUsersCollection();
  const user = await usersCollection.findOne({ email: cleanEmail });

  if (!user || !verifyPassword(cleanPassword, user.passwordHash)) {
    throw new Error("Invalid email or password.");
  }

  return {
    user: toPublicUser(user),
    token: createToken(user),
  };
}

async function getUserFromToken(token) {
  const payload = verifyToken(token);

  if (!payload?.email) {
    return null;
  }

  const usersCollection = await getUsersCollection();
  const user = await usersCollection.findOne({
    email: normalizeEmail(payload.email),
  });

  return user ? toPublicUser(user) : null;
}

module.exports = {
  signupUser,
  loginUser,
  getUserFromToken,
};
