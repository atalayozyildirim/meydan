import { handleStudioQuizRequest } from "../../../lib/studio/studioQuizApi";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return handleStudioQuizRequest(request);
}

export async function POST(request: Request) {
  return handleStudioQuizRequest(request);
}

export async function PATCH(request: Request) {
  return handleStudioQuizRequest(request);
}
