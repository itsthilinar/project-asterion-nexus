import { attachDatabasePool } from "@vercel/functions";
import mongoose, { type ClientSession, type ConnectOptions, type Connection, type Model, type Schema } from "mongoose";

// Lets queries inside db.transaction() pick up the session without passing it around by hand.
mongoose.set("transactionAsyncLocalStorage", true);

export interface Db {
  connection: Connection;
  transaction<T>(work: (session: ClientSession) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

export interface Store {
  transaction: Db["transaction"];
}

export function modelOf<T>(connection: Connection, name: string, build: () => Schema<T>): Model<T> {
  return (connection.models[name] as Model<T> | undefined) ?? connection.model<T>(name, build());
}

export async function openDb(uri: string, dbName?: string): Promise<Db> {
  const options: ConnectOptions = { maxPoolSize: 5, maxIdleTimeMS: 10_000, serverSelectionTimeoutMS: 8000, bufferCommands: false };
  if (dbName) options.dbName = dbName;
  const connection = await mongoose.createConnection(uri, options).asPromise();
  if (process.env.VERCEL) attachDatabasePool(connection.getClient());
  return {
    connection,
    transaction: (work) => connection.transaction(work),
    close: async () => {
      await connection.close();
    },
  };
}

const globalForDb = globalThis as unknown as { nexusDb?: Promise<Db> };

export function getDb(): Promise<Db> {
  if (!globalForDb.nexusDb) {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error("MONGODB_URI is not set");
    globalForDb.nexusDb = openDb(uri, process.env.MONGODB_DB ?? "asterion-nexus").catch((error) => {
      globalForDb.nexusDb = undefined;
      throw error;
    });
  }
  return globalForDb.nexusDb;
}
