import { NextResponse } from "next/server";
import { DatabaseNotConfiguredError } from "@/server/db";
import { ForbiddenError, requireOrgSession, UnauthorizedError } from "@/server/permissions";
import { PERMISSIONS } from "@/server/permission-map";
import { createStaffMember } from "@/server/actions/staff";
import { getStaffList } from "@/server/data/staff-management";

/**
 * Protected staff-management API. Both handlers re-verify the session and
 * user:manage permission themselves — the same defense-in-depth used
 * throughout src/server/actions/* — mapped here to proper HTTP status
 * codes, since Server Actions (used by the dashboard UI) instead return a
 * typed ActionResult.
 */
function mapAuthError(error: unknown): NextResponse | null {
  if (error instanceof DatabaseNotConfiguredError) {
    return NextResponse.json({ error: error.message }, { status: 503 });
  }
  if (error instanceof UnauthorizedError) {
    return NextResponse.json({ error: error.message }, { status: 401 });
  }
  if (error instanceof ForbiddenError) {
    return NextResponse.json({ error: error.message }, { status: 403 });
  }
  return null;
}

export async function GET(request: Request) {
  try {
    await requireOrgSession(PERMISSIONS.USER_MANAGE);
  } catch (error) {
    const mapped = mapAuthError(error);
    if (mapped) return mapped;
    console.error("[api/staff] GET auth check failed", error);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }

  const staff = await getStaffList();

  const url = new URL(request.url);
  const search = url.searchParams.get("search")?.trim().toLowerCase() ?? "";
  const role = url.searchParams.get("role") ?? "";
  const status = url.searchParams.get("status") ?? "";

  const filtered = staff.filter((member) => {
    const matchesSearch =
      search.length === 0 ||
      member.name.toLowerCase().includes(search) ||
      member.email.toLowerCase().includes(search);
    const matchesRole = !role || role === "All" || member.roleName === role;
    const matchesStatus =
      !status ||
      status === "All" ||
      (status === "active" && member.isActive) ||
      (status === "inactive" && !member.isActive);
    return matchesSearch && matchesRole && matchesStatus;
  });

  return NextResponse.json({ data: filtered }, { status: 200 });
}

export async function POST(request: Request) {
  try {
    await requireOrgSession(PERMISSIONS.USER_MANAGE);
  } catch (error) {
    const mapped = mapAuthError(error);
    if (mapped) return mapped;
    console.error("[api/staff] POST auth check failed", error);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const result = await createStaffMember(body);

  if (!result.ok) {
    const status = result.error.includes("already exists") ? 409 : 400;
    return NextResponse.json({ error: result.error }, { status });
  }

  return NextResponse.json({ data: result.data }, { status: 201 });
}
