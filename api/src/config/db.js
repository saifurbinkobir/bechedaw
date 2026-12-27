import { MongoClient } from "mongodb";

let client;
let database;
let connectionPromise;

export async function connectDB() {
  if (database) return database;

  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI is not configured");
  }

  if (!connectionPromise) {
    client = new MongoClient(process.env.MONGODB_URI);
    connectionPromise = client
      .connect()
      .then(() => {
        // Use the same database as BetterAuth in web/ unless MONGODB_DB_NAME overrides it.
        const databaseName = process.env.MONGODB_DB_NAME || "BecheDawDataBase";
        database = client.db(databaseName);
        console.log(
          `Successfully connected to MongoDB (database: ${database.databaseName})`
        );
        return database;
      })
      .catch((error) => {
        client = undefined;
        connectionPromise = undefined;
        throw error;
      });
  }

  return connectionPromise;
}

export function getDB() {
  if (!database) {
    throw new Error("Database is not connected. Call connectDB() first.");
  }
  return database;
}
