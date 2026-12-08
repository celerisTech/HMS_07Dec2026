import { withAuth } from '@/lib/api-auth';
import { NextResponse } from "next/server";
export const dynamic = 'force-dynamic';
import { prisma } from "@/lib/prisma";
import { serverCache } from "@/lib/services/server-cache.service";

async function _hms_GET() {
  try {
    const departments = await serverCache.getOrSet(
      'master:departments:all',
      () => prisma.department.findMany({ orderBy: { name: "asc" } }),
      { freshTtlMs: 300_000, staleTtlMs: 900_000 }
    );
    return NextResponse.json(departments);
  } catch (error: any) {
    console.error("Error fetching departments:", error);
    return NextResponse.json(
      { error: "Failed to fetch departments" },
      { status: 500 }
    );
  }
}

async function _hms_POST(request: Request) {
  try {
    const body = await request.json();
    const { name, description } = body;

    if (!name) {
      return NextResponse.json(
        { error: "Department name is required" },
        { status: 400 }
      );
    }

    const department = await prisma.department.create({
      data: {
        name,
        description,
      },
    });

    return NextResponse.json(department, { status: 201 });
  } catch (error: any) {
    console.error("Error creating department:", error);
    if (error.code === 'P2002') {
      return NextResponse.json(
        { error: "Department name must be unique" },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Failed to create department" },
      { status: 500 }
    );
  }
}
async function _hms_PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, name, description } = body;

    if (!id || !name) {
      return NextResponse.json(
        { error: "Department ID and name are required" },
        { status: 400 }
      );
    }

    const department = await prisma.department.update({
      where: { id },
      data: {
        name: name.trim(),
        description: description ? description.trim() : null,
      },
    });

    return NextResponse.json(department);
  } catch (error: any) {
    console.error("Error updating department:", error);
    if (error.code === 'P2002') {
      return NextResponse.json(
        { error: "Department name must be unique" },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Failed to update department", details: error?.message },
      { status: 500 }
    );
  }
}

async function _hms_DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { error: "Department ID is required" },
        { status: 400 }
      );
    }

    // Check if referenced by assets
    const assetCount = await prisma.asset.count({
      where: { departmentId: id },
    });
    if (assetCount > 0) {
      return NextResponse.json(
        { error: `Cannot delete: ${assetCount} asset(s) are assigned to this department.` },
        { status: 400 }
      );
    }

    // Check if referenced by asset assignments
    const assignmentCount = await prisma.assetAssignment.count({
      where: { departmentId: id },
    });
    if (assignmentCount > 0) {
      return NextResponse.json(
        { error: `Cannot delete: ${assignmentCount} asset assignment(s) are linked to this department.` },
        { status: 400 }
      );
    }

    await prisma.department.delete({
      where: { id },
    });

    return NextResponse.json({ success: true, message: "Department deleted successfully" });
  } catch (error: any) {
    console.error("Error deleting department:", error);
    return NextResponse.json(
      { error: "Failed to delete department", details: error?.message },
      { status: 500 }
    );
  }
}

// Role-based authorization wrappers [C1, C2]
export const GET = withAuth(_hms_GET, '*');
export const POST = withAuth(_hms_POST, ['ADMIN']);
export const PUT = withAuth(_hms_PUT, ['ADMIN']);
export const DELETE = withAuth(_hms_DELETE, ['ADMIN']);
