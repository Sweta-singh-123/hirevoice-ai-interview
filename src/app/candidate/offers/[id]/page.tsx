"use client";

import { useState, useTransition } from "react";
import { useParams } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { recordOfferResponse } from "@/server/actions/workflow";

export default function OfferDetailPage() {
  const params = useParams();
  const offerId = params.id as string;
  const [isPending, startTransition] = useTransition();
  const [showConfirmDialog, setShowConfirmDialog] = useState<
    "accept" | "decline" | null
  >(null);
  const [declineMessage, setDeclineMessage] = useState("");
  const [acceptanceMessage, setAcceptanceMessage] = useState("");
  const [responseStatus, setResponseStatus] = useState<
    "success" | "error" | null
  >(null);
  const [responseMessage, setResponseMessage] = useState("");

  // In a real app, we'd fetch the offer data
  // For now, this is a placeholder component
  const offer = null;

  if (!offer) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Offer" description="Loading..." />
        <Card className="p-12 text-center">
          <p className="text-muted">Loading offer details...</p>
        </Card>
      </div>
    );
  }

  const handleAccept = () => {
    startTransition(async () => {
      const result = await recordOfferResponse({
        offerId,
        accepted: true,
        candidateMessage: acceptanceMessage,
      });
      if (result.ok) {
        setResponseStatus("success");
        setResponseMessage("Offer accepted! Congratulations!");
        setShowConfirmDialog(null);
      } else {
        setResponseStatus("error");
        setResponseMessage(result.error);
      }
    });
  };

  const handleDecline = () => {
    startTransition(async () => {
      const result = await recordOfferResponse({
        offerId,
        accepted: false,
        candidateMessage: declineMessage,
      });
      if (result.ok) {
        setResponseStatus("success");
        setResponseMessage("Your response has been recorded.");
        setShowConfirmDialog(null);
      } else {
        setResponseStatus("error");
        setResponseMessage(result.error);
      }
    });
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Offer Details" description="Review your offer" />

      <Card className="p-8">
        <div className="space-y-6">
          {/* Status Message */}
          {responseStatus === "success" && (
            <div className="bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-700 rounded p-4">
              <p className="text-green-900 dark:text-green-300 font-medium">{responseMessage}</p>
            </div>
          )}
          {responseStatus === "error" && (
            <div className="bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-700 rounded p-4">
              <p className="text-red-900 dark:text-red-300 font-medium">{responseMessage}</p>
            </div>
          )}

          {/* Placeholder content */}
          <div className="text-center py-12">
            <p className="text-muted">Offer details loading...</p>
          </div>

          {/* Action Buttons */}
          {!responseStatus && (
            <div className="flex gap-3 pt-6 border-t border-input">
              <Button
                onClick={() => setShowConfirmDialog("accept")}
                disabled={isPending}
                className="flex-1 bg-green-600 hover:bg-green-700 text-white"
              >
                {isPending ? "Processing..." : "Accept Offer"}
              </Button>
              <Button
                onClick={() => setShowConfirmDialog("decline")}
                disabled={isPending}
                variant="outline"
                className="flex-1"
              >
                {isPending ? "Processing..." : "Decline Offer"}
              </Button>
            </div>
          )}
        </div>
      </Card>

      {/* Confirm Dialog */}
      {showConfirmDialog && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <Card className="max-w-md w-full p-6">
            <h3 className="text-lg font-semibold mb-4">
              {showConfirmDialog === "accept"
                ? "Accept Offer?"
                : "Decline Offer?"}
            </h3>

            {showConfirmDialog === "accept" && (
              <>
                <p className="text-sm text-muted mb-4">
                  By accepting this offer, you&apos;re confirming your interest in
                  the position. We&apos;ll reach out with next steps.
                </p>
                <div className="mb-4">
                  <label className="block text-sm font-medium mb-2">
                    Message (optional)
                  </label>
                  <textarea
                    value={acceptanceMessage}
                    onChange={(e) => setAcceptanceMessage(e.target.value)}
                    placeholder="Any additional comments..."
                    maxLength={500}
                    className="w-full p-2 border border-input rounded text-sm"
                    rows={3}
                  />
                </div>
              </>
            )}

            {showConfirmDialog === "decline" && (
              <>
                <p className="text-sm text-muted mb-4">
                  We understand. Would you like to share any feedback about
                  this opportunity?
                </p>
                <div className="mb-4">
                  <label className="block text-sm font-medium mb-2">
                    Reason (optional)
                  </label>
                  <textarea
                    value={declineMessage}
                    onChange={(e) => setDeclineMessage(e.target.value)}
                    placeholder="Tell us why you're declining..."
                    maxLength={500}
                    className="w-full p-2 border border-input rounded text-sm"
                    rows={3}
                  />
                </div>
              </>
            )}

            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setShowConfirmDialog(null)}
                disabled={isPending}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                onClick={
                  showConfirmDialog === "accept"
                    ? handleAccept
                    : handleDecline
                }
                disabled={isPending}
                className={
                  showConfirmDialog === "accept"
                    ? "flex-1 bg-green-600 hover:bg-green-700 text-white"
                    : "flex-1 bg-red-600 hover:bg-red-700 text-white"
                }
              >
                {isPending ? "Processing..." : "Confirm"}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
