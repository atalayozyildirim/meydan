import { NextResponse } from "next/server";
import { requireAdminOrModerator } from "../../../lib/admin/adminAuth";
import { ApiError } from "../../../lib/feedService/feedService";
import {
  createReport,
  deleteReport,
  listReports,
} from "../../../lib/security/reportService";

function errorResponse(error: unknown) {
  if (error instanceof ApiError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  return NextResponse.json({ error: "Sikayet islemi tamamlanamadi." }, { status: 500 });
}

export async function GET(request: Request) {
  try {
    const access = await requireAdminOrModerator(request);
    if (!access.ok) return access.response;
    return NextResponse.json(await listReports());
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);

  try {
    return NextResponse.json(await createReport({ ...body, request }));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request) {
  const body = await request.json().catch(() => null);

  try {
    const access = await requireAdminOrModerator(request);
    if (!access.ok) return access.response;
    return NextResponse.json(await deleteReport({ id: body?.id }));
  } catch (error) {
    return errorResponse(error);
  }
}
