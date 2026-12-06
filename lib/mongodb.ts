import { MongoClient } from "mongodb";
import type { Document } from "mongodb";

type DailyProgressDocument = {
  _id: string;
  userId: string;
  date: string;
  checked: Partial<Record<string, boolean>>;
  updatedAt: Date;
};

const globalForMongo = globalThis as typeof globalThis & {
  mongoClientPromise?: Promise<MongoClient>;
};

function getMongoClient() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not configured.");

  if (!globalForMongo.mongoClientPromise) {
    globalForMongo.mongoClientPromise = new MongoClient(uri).connect().catch((error: unknown) => {
      globalForMongo.mongoClientPromise = undefined;
      throw error;
    });
  }
  return globalForMongo.mongoClientPromise;
}

export async function getCollection<T extends Document = Document>(name: string) {
  const client = await getMongoClient();
  const database = process.env.MONGODB_DB || "jlpt_n2";
  return client.db(database).collection<T>(name);
}

export async function getDailyProgressCollection() {
  return getCollection<DailyProgressDocument>("daily_progress");
}
