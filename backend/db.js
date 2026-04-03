const { MongoClient } = require("mongodb");

const MONGODB_URI = process.env.MONGODB_URI;
const MONGODB_DB_NAME = process.env.MONGODB_DB_NAME || "RambleDb";

let client;
let clientPromise;

function ensureMongoConfig() {
  if (!MONGODB_URI) {
    throw new Error(
      "MONGODB_URI is missing. Add your MongoDB Atlas connection string to the backend environment.",
    );
  }
}

async function getMongoClient() {
  ensureMongoConfig();

  if (client) {
    return client;
  }

  if (!clientPromise) {
    clientPromise = MongoClient.connect(MONGODB_URI);
  }

  client = await clientPromise;
  return client;
}

async function getDatabase() {
  const mongoClient = await getMongoClient();
  return mongoClient.db(MONGODB_DB_NAME);
}

async function getUsersCollection() {
  const db = await getDatabase();
  return db.collection("users");
}

async function getCommunityThreadsCollection() {
  const db = await getDatabase();
  return db.collection("communityThreads");
}

async function getCommunityMessagesCollection() {
  const db = await getDatabase();
  return db.collection("communityMessages");
}

async function getTripsCollection() {
  const db = await getDatabase();
  return db.collection("trips");
}

module.exports = {
  getDatabase,
  getUsersCollection,
  getCommunityThreadsCollection,
  getCommunityMessagesCollection,
  getTripsCollection,
};
