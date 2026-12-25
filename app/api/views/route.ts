import { NextResponse } from "next/server";
import { getMongoClient } from "../../../lib/mongodb";

/** Without a database the counter simply hides itself. */
export async function GET() {
  if (!process.env.MONGODB_URI) return NextResponse.json({ views: null });

  try {
    const client = await getMongoClient();
    const db = client.db(process.env.MONGODB_DB || "bio");
    const document = await db
      .collection("stats")
      .findOneAndUpdate(
        { id: "site-stats" },
        {
          $inc: { views: 1 },
          $set: { updatedAt: new Date() },
          $setOnInsert: { createdAt: new Date() },
        },
        { upsert: true, returnDocument: "after" },
      );

    return NextResponse.json({ views: document?.views ?? 0 });
  } catch {
    return NextResponse.json({ views: null });
  }
}
