import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { csvField } from "@/lib/click-stats";

/** CSV export of the contact form messages of the signed-in user. */
export async function GET() {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const messages = await db.contactMessage.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
  });
  const rows = [
    ["date", "name", "email", "phone", "message"].join(";"),
    ...messages.map((m) => [m.createdAt.toISOString(), m.name, m.email, m.phone, m.message].map(csvField).join(";")),
  ];
  return new NextResponse("﻿" + rows.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="messages-liens.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
