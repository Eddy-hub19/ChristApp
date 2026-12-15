import { NextRequest, NextResponse } from "next/server";

import { fetchBibleUpstream } from "@/lib/bibleUpstream";

export async function GET(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const pathParam = req.nextUrl.pathname.replace("/api/bibleProxy", "");
    const result = await fetchBibleUpstream(pathParam, url.search);

    if (result.status < 200 || result.status >= 300) {
      console.error("UPSTREAM ERROR:", result.status, result.source);
      return NextResponse.json({ error: "Upstream error", status: result.status }, { status: result.status });
    }

    return NextResponse.json(result.data, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        // Текст Библии не меняется: браузер и CDN держат ответ, дальше обновляют в фоне.
        "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
      },
    });
  } catch (err) {
    const details = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: "Proxy failed", details }, { status: 500 });
  }
}
