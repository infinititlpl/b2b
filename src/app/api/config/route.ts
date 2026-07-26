import { NextResponse } from "next/server";
import { readJsonData, writeJsonData } from "@/lib/github";

export async function GET() {
  try {
    const config = await readJsonData<any>("config/sources.json");
    return NextResponse.json({ success: true, config });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to load crawler config" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body.config) {
      return NextResponse.json(
        { success: false, error: "Missing config object" },
        { status: 400 }
      );
    }
    await writeJsonData("config/sources.json", body.config);
    return NextResponse.json({ success: true, config: body.config });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || "Failed to update config" },
      { status: 500 }
    );
  }
}
