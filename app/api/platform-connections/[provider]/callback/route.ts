import { handlePlatformConnectionCallback } from "../../platformConnectionCallback";

export async function GET(
  request: Request,
  context: { params: Promise<{ provider: string }> },
) {
  const { provider } = await context.params;
  return handlePlatformConnectionCallback(request, provider);
}
