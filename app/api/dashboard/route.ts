/**
 * GET /api/dashboard — Returns aggregated dashboard data with AI insights
 */

import { NextResponse } from "next/server";
import { getDashboardData, getAIInsights } from "@/lib/services/dashboard.service";
import { DEMO_USER_ID } from "@/lib/constants";

export async function GET() {
  try {
    const data = await getDashboardData(DEMO_USER_ID);
    const insights = getAIInsights(data);

    return NextResponse.json({ ...data, insights });
  } catch (error) {
    console.error("[GET /api/dashboard]", error);
    return NextResponse.json({ error: "Failed to fetch dashboard data" }, { status: 500 });
  }
}
