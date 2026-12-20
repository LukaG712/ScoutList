import { NextRequest, NextResponse } from "next/server";
import { verifyBearerToken } from "@/lib/firebase-admin";

function isDisallowedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === "localhost" ||
    lower === "127.0.0.1" ||
    lower === "::1" ||
    lower === "0.0.0.0" ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal")
  ) {
    return true;
  }
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(lower);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }
  return false;
}

function readMeta(html: string, key: string): string {
  const patterns = [
    new RegExp(`<meta[^>]+property=["']${key}["'][^>]+content=["']([^"']+)["']`, "i"),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+property=["']${key}["']`, "i"),
    new RegExp(`<meta[^>]+name=["']${key}["'][^>]+content=["']([^"']+)["']`, "i"),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+name=["']${key}["']`, "i"),
  ];
  for (const re of patterns) {
    const m = re.exec(html);
    if (m?.[1]) return m[1].trim();
  }
  return "";
}

export async function POST(req: NextRequest) {
  try {
    await verifyBearerToken(req.headers.get("authorization"));
  } catch {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  let body: { url?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const rawUrl = (body.url || "").trim();
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    return NextResponse.json({ error: "Please enter a valid URL." }, { status: 400 });
  }

  if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
    return NextResponse.json({ error: "Only http/https URLs are supported." }, { status: 400 });
  }
  if (isDisallowedHostname(parsedUrl.hostname)) {
    return NextResponse.json({ error: "Private or local URLs are not allowed." }, { status: 400 });
  }

  try {
    const res = await fetch(parsedUrl.toString(), {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; ScoutList/1.0)",
        Accept: "text/html,application/xhtml+xml",
      },
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      return NextResponse.json({
        title: parsedUrl.hostname,
        description: "",
        priceEstimate: "",
        imageUrl: "",
        url: parsedUrl.toString(),
      });
    }

    const html = (await res.text()).slice(0, 250_000);
    const titleTag = /<title[^>]*>([^<]+)<\/title>/i.exec(html)?.[1]?.trim() || "";
    const title = (readMeta(html, "og:title") || readMeta(html, "twitter:title") || titleTag || parsedUrl.hostname).slice(0, 160);
    const description = (readMeta(html, "og:description") || readMeta(html, "description") || "").slice(0, 1000);
    const imageUrl = readMeta(html, "og:image").slice(0, 2048);
    const priceAmount = readMeta(html, "product:price:amount") || readMeta(html, "og:price:amount");
    const priceCurrency = readMeta(html, "product:price:currency") || readMeta(html, "og:price:currency");
    const priceEstimate = priceAmount ? `${priceCurrency ? priceCurrency + " " : ""}${priceAmount}`.slice(0, 60) : "";

    return NextResponse.json({
      title,
      description,
      priceEstimate,
      imageUrl: imageUrl.startsWith("http") ? imageUrl : "",
      url: parsedUrl.toString(),
    });
  } catch {
    return NextResponse.json({
      title: parsedUrl.hostname,
      description: "",
      priceEstimate: "",
      imageUrl: "",
      url: parsedUrl.toString(),
    });
  }
}
