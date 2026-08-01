import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./src/generated/prisma/client";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const db = new PrismaClient({ adapter });

async function diagnose() {
  try {
    // Get the ENF-INT-2026-YQF6WA interview
    const interview = await db.interview.findFirst({
      where: { uid: { uid: "ENF-INT-2026-YQF6WA" } },
      include: {
        application: { include: { candidate: true } },
        invitations: { orderBy: { createdAt: "desc" } },
        uid: true,
      },
    });

    if (!interview) {
      console.log("Interview not found");
      return;
    }

    console.log("Interview: ENF-INT-2026-YQF6WA");
    console.log("Scheduled:", interview.scheduledAt?.toISOString());
    console.log("Updated:", interview.updatedAt.toISOString());
    console.log("");

    // Check latest invitation
    if (interview.invitations.length > 0) {
      const inv = interview.invitations[0];
      console.log("Latest Invitation:");
      console.log("  Status:", inv.status);
      console.log("  Sent At:", inv.sentAt?.toISOString() || "(NOT SET)");
      console.log("  Created:", inv.createdAt.toISOString());
    }
    console.log("");

    // Check all email logs for this interview
    const emailLogs = await db.emailLog.findMany({
      where: { interviewId: interview.id },
      orderBy: { createdAt: "desc" },
    });

    console.log(`Found ${emailLogs.length} email log(s):`);
    for (const log of emailLogs) {
      console.log("");
      console.log("  Template:", log.template);
      console.log("  Status:", log.status);
      console.log("  Provider Message ID:", log.providerMessageId || "(NONE)");
      console.log("  Error Code:", log.errorCode || "(NONE)");
      console.log("  Error Message:", log.errorMessage || "(NONE)");
      console.log("  Created:", log.createdAt.toISOString());
    }

    console.log("");
    console.log("═══════════════════════════════════════════");
    console.log("DIAGNOSIS:");
    if (emailLogs.length === 0) {
      console.log("❌ NO EMAIL LOG RECORDS");
      console.log("   Email code didn't execute or failed before logging");
    } else {
      const latest = emailLogs[0];
      if (latest.status === "FAILED") {
        console.log("❌ EMAIL SEND FAILED");
        console.log("   Error:", latest.errorMessage);
        console.log("   Code:", latest.errorCode);
      } else if (latest.status === "SENT") {
        console.log("✅ EMAIL SENT SUCCESSFULLY");
        console.log("   Message ID:", latest.providerMessageId);
      } else {
        console.log("⚠️  Status:", latest.status);
      }
    }

  } finally {
    await db.$disconnect();
  }
}

diagnose();
