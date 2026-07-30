import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    storage: "localStorage",
    links: [],
  });
}

export async function PATCH() {
  return NextResponse.json({
    storage: "localStorage",
    ok: true,
  });
}
