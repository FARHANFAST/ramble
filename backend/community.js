const crypto = require("crypto");
const { ObjectId } = require("mongodb");
const {
  getCommunityThreadsCollection,
  getCommunityMessagesCollection,
} = require("./db");

const VALID_CATEGORIES = new Set(["stays", "roads", "weather", "safety", "general"]);

function normalizeText(value) {
  return String(value || "").trim();
}

function toPublicThread(thread) {
  return {
    id: String(thread._id),
    title: thread.title,
    placeLabel: thread.placeLabel,
    category: thread.category,
    createdAt: thread.createdAt,
    updatedAt: thread.updatedAt,
    createdBy: thread.createdBy,
    latestMessagePreview: thread.latestMessagePreview || "",
    latestMessageAt: thread.latestMessageAt || thread.updatedAt,
    messageCount: Number(thread.messageCount || 0),
  };
}

function toPublicMessage(message) {
  return {
    id: String(message._id),
    threadId: String(message.threadId),
    text: message.text,
    kind: message.kind || "message",
    createdAt: message.createdAt,
    author: {
      id: message.author?.id || "",
      name: message.author?.name || "Unknown user",
    },
  };
}

async function listCommunityThreads({ search = "", category = "all" }) {
  const threadsCollection = await getCommunityThreadsCollection();
  const query = {};

  const cleanSearch = normalizeText(search);
  const cleanCategory = normalizeText(category).toLowerCase();

  if (cleanCategory && cleanCategory !== "all" && VALID_CATEGORIES.has(cleanCategory)) {
    query.category = cleanCategory;
  }

  if (cleanSearch) {
    query.$or = [
      { title: { $regex: cleanSearch, $options: "i" } },
      { placeLabel: { $regex: cleanSearch, $options: "i" } },
      { latestMessagePreview: { $regex: cleanSearch, $options: "i" } },
    ];
  }

  const threads = await threadsCollection
    .find(query)
    .sort({ latestMessageAt: -1, updatedAt: -1 })
    .limit(30)
    .toArray();

  return threads.map(toPublicThread);
}

async function listCommunityMessages(threadId) {
  if (!ObjectId.isValid(threadId)) {
    throw new Error("Invalid community thread.");
  }

  const threadsCollection = await getCommunityThreadsCollection();
  const thread = await threadsCollection.findOne({ _id: new ObjectId(threadId) });

  if (!thread) {
    throw new Error("Community thread not found.");
  }

  const messagesCollection = await getCommunityMessagesCollection();
  const messages = await messagesCollection
    .find({ threadId: new ObjectId(threadId) })
    .sort({ createdAt: 1 })
    .limit(200)
    .toArray();

  return {
    thread: toPublicThread(thread),
    messages: messages.map(toPublicMessage),
  };
}

async function createCommunityThread({ title, placeLabel, category, text, user }) {
  const cleanTitle = normalizeText(title);
  const cleanPlaceLabel = normalizeText(placeLabel);
  const cleanCategory = normalizeText(category).toLowerCase() || "general";
  const cleanText = normalizeText(text);

  if (!user) {
    throw new Error("Authentication required.");
  }

  if (cleanTitle.length < 4) {
    throw new Error("Thread title must be at least 4 characters long.");
  }

  if (cleanPlaceLabel.length < 2) {
    throw new Error("Place label must be at least 2 characters long.");
  }

  if (!VALID_CATEGORIES.has(cleanCategory)) {
    throw new Error("Choose a valid category.");
  }

  if (cleanText.length < 6) {
    throw new Error("Opening message must be at least 6 characters long.");
  }

  const now = new Date().toISOString();
  const threadsCollection = await getCommunityThreadsCollection();
  const messagesCollection = await getCommunityMessagesCollection();

  const thread = {
    title: cleanTitle,
    placeLabel: cleanPlaceLabel,
    category: cleanCategory,
    createdAt: now,
    updatedAt: now,
    latestMessageAt: now,
    latestMessagePreview: cleanText.slice(0, 220),
    messageCount: 1,
    createdBy: {
      id: user.id,
      name: user.name,
    },
  };

  const insertResult = await threadsCollection.insertOne(thread);

  const message = {
    threadId: insertResult.insertedId,
    text: cleanText,
    kind: "message",
    createdAt: now,
    author: {
      id: user.id,
      name: user.name,
    },
    clientMessageId: crypto.randomUUID(),
  };

  const messageInsertResult = await messagesCollection.insertOne(message);

  const createdThread = await threadsCollection.findOne({ _id: insertResult.insertedId });

  return {
    thread: toPublicThread(createdThread),
    message: toPublicMessage({
      ...message,
      _id: messageInsertResult.insertedId,
    }),
  };
}

async function createCommunityMessage(threadId, { text, user }) {
  const cleanText = normalizeText(text);

  if (!user) {
    throw new Error("Authentication required.");
  }

  if (!ObjectId.isValid(threadId)) {
    throw new Error("Invalid community thread.");
  }

  if (cleanText.length < 2) {
    throw new Error("Message must be at least 2 characters long.");
  }

  const threadObjectId = new ObjectId(threadId);
  const threadsCollection = await getCommunityThreadsCollection();
  const messagesCollection = await getCommunityMessagesCollection();
  const thread = await threadsCollection.findOne({ _id: threadObjectId });

  if (!thread) {
    throw new Error("Community thread not found.");
  }

  const now = new Date().toISOString();
  const message = {
    threadId: threadObjectId,
    text: cleanText,
    kind: "message",
    createdAt: now,
    author: {
      id: user.id,
      name: user.name,
    },
    clientMessageId: crypto.randomUUID(),
  };

  const insertResult = await messagesCollection.insertOne(message);

  await threadsCollection.updateOne(
    { _id: threadObjectId },
    {
      $set: {
        updatedAt: now,
        latestMessageAt: now,
        latestMessagePreview: cleanText.slice(0, 220),
      },
      $inc: {
        messageCount: 1,
      },
    },
  );

  return toPublicMessage({
    ...message,
    _id: insertResult.insertedId,
  });
}

module.exports = {
  listCommunityThreads,
  listCommunityMessages,
  createCommunityThread,
  createCommunityMessage,
};
