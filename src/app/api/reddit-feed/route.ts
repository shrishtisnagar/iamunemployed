import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const subreddit = searchParams.get("subreddit");

  if (!subreddit) {
    return NextResponse.json({ error: "subreddit param required" }, { status: 400 });
  }

  const rssUrl = `https://www.reddit.com/r/${subreddit}/new/.rss?limit=25`;

  try {
    const res = await fetch(rssUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; iamunemployed/1.0)",
      },
      cache: "no-store",
    });

    if (!res.ok) {
      return NextResponse.json({ error: `Reddit returned ${res.status}` }, { status: res.status });
    }

    const xml = await res.text();

    const entries: { title: string; url: string; subreddit: string; timestamp: string }[] = [];

    const entryRegex = /<entry>([\s\S]*?)<\/entry>/g;
    let match;

    while ((match = entryRegex.exec(xml)) !== null) {
      const block = match[1];

      const titleMatch = block.match(/<title[^>]*>([\s\S]*?)<\/title>/);
      const linkMatch = block.match(/<link[^>]*href="([^"]+)"/);
      const updatedMatch = block.match(/<updated>([\s\S]*?)<\/updated>/);
      const categoryMatch = block.match(/<category term="([^"]+)"/);

      if (titleMatch && linkMatch) {
        const rawTitle = titleMatch[1]
          .replace(/&amp;/g, "&")
          .replace(/&lt;/g, "<")
          .replace(/&gt;/g, ">")
          .replace(/&quot;/g, '"')
          .replace(/&#39;/g, "'")
          .trim();

        entries.push({
          title: rawTitle,
          url: linkMatch[1],
          subreddit: categoryMatch?.[1] ?? subreddit,
          timestamp: updatedMatch?.[1] ?? new Date().toISOString(),
        });
      }
    }

    return NextResponse.json(entries);
  } catch (err) {
    return NextResponse.json({ error: "Failed to fetch feed" }, { status: 500 });
  }
}
