import { NextResponse } from "next/server";
import { readJsonData, writeJsonData } from "@/lib/github";

export async function GET() {
  try {
    const leads = await readJsonData<any[]>("data/leads.json");
    return NextResponse.json({ success: true, leads });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to load lead data" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!Array.isArray(body.leads)) {
      return NextResponse.json(
        { success: false, error: "Invalid leads array payload" },
        { status: 400 }
      );
    }
    await writeJsonData("data/leads.json", body.leads);
    return NextResponse.json({ success: true, leads: body.leads });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to update lead data" },
      { status: 500 }
    );
  }
}
