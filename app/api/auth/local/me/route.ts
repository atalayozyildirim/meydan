import { NextResponse } from "next/server";
import { verifyAuthToken } from "../../../../../lib/server/serverAuth";

export async function GET(request: Request) {
  const auth = await verifyAuthToken(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  return NextResponse.json({
    user: {
      uid: auth.uid,
      email: auth.email,
      displayName: auth.displayName,
      photoURL: auth.photoURL,
    },
  });
}
