import { NextResponse } from "next/server";

// CORS untuk /api/*: website statis (Live Server di :5500, atau domain lain) boleh memanggil API ini.
// Isi ALLOWED_ORIGIN di .env.local, contoh: http://127.0.0.1:5500,https://kantinku.vercel.app
// Kosong / "*" = semua origin boleh (nyaman untuk lokal; saat produksi sebaiknya dibatasi).
export function middleware(req) {
  const origin = req.headers.get("origin") || "";
  const allowed = (process.env.ALLOWED_ORIGIN || "*")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const any = allowed.includes("*");

  const headers = {
    "Access-Control-Allow-Origin": any ? "*" : allowed.includes(origin) ? origin : allowed[0],
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, x-webhook-secret",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };

  if (req.method === "OPTIONS") return new NextResponse(null, { status: 204, headers });

  const res = NextResponse.next();
  for (const [k, v] of Object.entries(headers)) res.headers.set(k, v);
  return res;
}

export const config = { matcher: "/api/:path*" };
