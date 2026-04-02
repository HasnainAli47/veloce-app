export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { addSSEClient, removeSSEClient } from "@/lib/utils";

export async function GET(req: NextRequest) {
  let controller: ReadableStreamDefaultController;

  const stream = new ReadableStream({
    start(c) {
      controller = c;
      addSSEClient(controller);
      controller.enqueue(new TextEncoder().encode("event: ping\ndata: connected\n\n"));
    },
    cancel() {
      removeSSEClient(controller);
    },
  });

  const keepAlive = setInterval(() => {
    try {
      controller.enqueue(new TextEncoder().encode("event: ping\ndata: keep-alive\n\n"));
    } catch {
      clearInterval(keepAlive);
      removeSSEClient(controller);
    }
  }, 30_000);

  req.signal.addEventListener("abort", () => {
    clearInterval(keepAlive);
    removeSSEClient(controller);
  });

  return new NextResponse(stream, {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" },
  });
}
