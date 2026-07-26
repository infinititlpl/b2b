import { NextResponse } from "next/server";
import { runScraperPipeline } from "@/lib/pipeline";

export async function POST(req: Request) {
  try {
    let customSourceUrl: string | undefined;
    let customRegionId: string | undefined;

    try {
      const body = await req.json();
      if (body.url) customSourceUrl = body.url;
      if (body.regionId) customRegionId = body.regionId;
    } catch (e) {
      // Body may be empty if triggered as a bulk run
    }

    const result = await runScraperPipeline(customSourceUrl, customRegionId);

    return NextResponse.json(result);
  } catch (error: any) {
    console.error("Pipeline API Error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Scraper pipeline execution failed" },
      { status: 500 }
    );
  }
}
