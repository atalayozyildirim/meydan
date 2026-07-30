import { handlePlatformConnectionCallback } from "../platformConnectionCallback";

export async function GET(request: Request) {
  return handlePlatformConnectionCallback(request);
}
