import type { Metadata } from "next";
import { Card } from "@/components/ui/Card";
import { CandidateShell } from "@/components/candidate/CandidateShell";
import { siteConfig } from "@/config/site";
import { db } from "@/server/db";
import { requireCandidateSession } from "@/server/candidate-guard-auth";
import Link from "next/link";

export const metadata: Metadata = {
  title: `My Offers | ${siteConfig.fullName}`,
  description: "View and manage your job offers.",
};

export const dynamic = "force-dynamic";

export default async function CandidateOffersPage() {
  const { candidateId, organizationId } = await requireCandidateSession();

  const candidate = await db.candidate.findUnique({
    where: { id: candidateId },
  });

  if (!candidate) {
    return <div>Candidate not found</div>;
  }

  const offers = await db.offer.findMany({
    where: {
      candidateId,
      organizationId,
    },
    include: {
      job: true,
      organization: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  const statusLabels: Record<string, string> = {
    PREPARATION: "In Preparation",
    SENT: "Awaiting Your Response",
    ACCEPTED: "Accepted ✓",
    DECLINED: "Declined",
    EXPIRED: "Expired",
    WITHDRAWN: "Withdrawn by Company",
  };

  const statusColors: Record<string, string> = {
    PREPARATION: "bg-gray-100 text-gray-900",
    SENT: "bg-blue-100 text-blue-900",
    ACCEPTED: "bg-green-100 text-green-900",
    DECLINED: "bg-red-100 text-red-900",
    EXPIRED: "bg-yellow-100 text-yellow-900",
    WITHDRAWN: "bg-gray-100 text-gray-900",
  };

  if (offers.length === 0) {
    return (
      <CandidateShell candidateName={candidate.fullName}>
        <div className="flex flex-col gap-6">
          <div className="space-y-2">
            <h1 className="text-3xl font-bold">My Offers</h1>
            <p className="text-muted">Job offers you&apos;ve received</p>
          </div>
          <Card className="p-12 text-center">
            <p className="text-muted">No offers yet</p>
          </Card>
        </div>
      </CandidateShell>
    );
  }

  return (
    <CandidateShell candidateName={candidate.fullName}>
      <div className="flex flex-col gap-6">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold">My Offers</h1>
          <p className="text-muted">You have {offers.length} offer{offers.length !== 1 ? "s" : ""}</p>
        </div>

        <div className="grid grid-cols-1 gap-4">
        {offers.map((offer) => {
          const isExpired =
            offer.expiryDate && offer.expiryDate < new Date();
          const isActive =
            offer.status === "SENT" && !isExpired;

          return (
            <Link
              key={offer.id}
              href={`/candidate/offers/${offer.id}`}
              className="block"
            >
              <Card className="p-6 hover:shadow-md transition-shadow cursor-pointer">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <h3 className="font-semibold text-lg text-foreground">
                      {offer.job.title}
                    </h3>
                    <p className="text-sm text-muted mt-1">
                      {offer.organization.name}
                    </p>

                    <div className="flex items-center gap-4 mt-4">
                      <div>
                        <p className="text-xs text-muted">Received</p>
                        <p className="text-sm font-medium">
                          {new Date(offer.createdAt).toLocaleDateString()}
                        </p>
                      </div>

                      {offer.expiryDate && (
                        <div>
                          <p className="text-xs text-muted">
                            {isExpired ? "Expired" : "Expires"}
                          </p>
                          <p className="text-sm font-medium">
                            {new Date(offer.expiryDate).toLocaleDateString()}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="text-right flex-shrink-0">
                    <div
                      className={`px-3 py-1 rounded-full text-sm font-medium ${
                        statusColors[offer.status] || "bg-gray-100 text-gray-900"
                      }`}
                    >
                      {statusLabels[offer.status] || offer.status}
                    </div>

                    {isActive && (
                      <p className="text-xs text-blue-600 font-medium mt-2">
                        Action required
                      </p>
                    )}
                  </div>
                </div>
              </Card>
            </Link>
          );
        })}
        </div>
      </div>
    </CandidateShell>
  );
}
