"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type { OfferStatus } from "@/generated/prisma/client";

interface OfferCardProps {
  offerId: string;
  status: OfferStatus;
  candidateName: string;
  jobTitle: string;
  createdAt: Date;
  sentAt?: Date | null;
  expiryDate?: Date | null;
  responseDate?: Date | null;
  publicMessage?: string | null;
  notes?: string | null;
  onCreateOffer?: () => Promise<void>;
  onSendOffer?: (expiryDate: Date, message?: string) => Promise<void>;
  onWithdraw?: () => Promise<void>;
  isLoading?: boolean;
}

export function OfferCard({
  offerId,
  status,
  candidateName,
  jobTitle,
  createdAt,
  sentAt,
  expiryDate,
  responseDate,
  publicMessage,
  notes,
  onCreateOffer,
  onSendOffer,
  onWithdraw,
  isLoading = false,
}: OfferCardProps) {
  const [showSendForm, setShowSendForm] = useState(false);
  const [expiryInput, setExpiryInput] = useState("");
  const [messageInput, setMessageInput] = useState("");

  const statusColors: Record<OfferStatus, string> = {
    PREPARATION: "bg-gray-100 border-gray-300",
    SENT: "bg-blue-100 border-blue-300",
    ACCEPTED: "bg-green-100 border-green-300",
    DECLINED: "bg-red-100 border-red-300",
    EXPIRED: "bg-yellow-100 border-yellow-300",
    WITHDRAWN: "bg-gray-100 border-gray-300",
  };

  const statusLabels: Record<OfferStatus, string> = {
    PREPARATION: "In Preparation",
    SENT: "Sent",
    ACCEPTED: "Accepted",
    DECLINED: "Declined",
    EXPIRED: "Expired",
    WITHDRAWN: "Withdrawn",
  };

  const handleSendOffer = async () => {
    if (!expiryInput) {
      alert("Please select an expiry date");
      return;
    }
    await onSendOffer?.(new Date(expiryInput), messageInput);
    setShowSendForm(false);
    setExpiryInput("");
    setMessageInput("");
  };

  return (
    <Card className={`p-6 border-2 ${statusColors[status]}`}>
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="font-semibold text-foreground">Offer</h3>
          <p className="text-sm text-muted">{jobTitle}</p>
          <p className="text-xs text-muted mt-1">For: {candidateName}</p>
        </div>
        <div className="text-right">
          <div className="text-sm font-medium px-3 py-1 rounded-full bg-white border">
            {statusLabels[status]}
          </div>
        </div>
      </div>

      {/* Status-specific content */}
      {status === "PREPARATION" && (
        <div className="space-y-3 mb-4">
          <p className="text-sm text-muted">Offer is being prepared. Ready to send?</p>
          {!showSendForm ? (
            <Button
              onClick={() => setShowSendForm(true)}
              disabled={isLoading}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white"
            >
              Send Offer
            </Button>
          ) : (
            <div className="space-y-3 bg-white p-3 rounded">
              <div>
                <label className="block text-xs font-medium mb-1">Expiry Date</label>
                <input
                  type="date"
                  value={expiryInput}
                  onChange={(e) => setExpiryInput(e.target.value)}
                  className="w-full p-2 border border-input rounded text-sm"
                  min={new Date().toISOString().split("T")[0]}
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Public Message (optional)
                </label>
                <textarea
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  placeholder="Welcome to our team..."
                  maxLength={500}
                  className="w-full p-2 border border-input rounded text-xs"
                  rows={2}
                />
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => setShowSendForm(false)}
                  size="sm"
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleSendOffer}
                  size="sm"
                  disabled={isLoading || !expiryInput}
                  className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                >
                  {isLoading ? "Sending..." : "Send"}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {status === "SENT" && sentAt && expiryDate && (
        <div className="space-y-3 mb-4">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <div className="text-xs text-muted">Sent</div>
              <div className="font-medium">
                {new Date(sentAt).toLocaleDateString()}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted">Expires</div>
              <div className="font-medium">
                {new Date(expiryDate).toLocaleDateString()}
              </div>
            </div>
          </div>
          {publicMessage && (
            <div className="bg-white p-3 rounded">
              <div className="text-xs text-muted mb-1">Your Message</div>
              <p className="text-sm">{publicMessage}</p>
            </div>
          )}
          <p className="text-sm text-muted">Waiting for candidate response...</p>
        </div>
      )}

      {status === "ACCEPTED" && responseDate && (
        <div className="space-y-3 mb-4">
          <div className="bg-green-50 p-3 rounded">
            <p className="text-sm font-medium text-green-900">✓ Offer accepted</p>
            <p className="text-xs text-green-700 mt-1">
              Accepted on {new Date(responseDate).toLocaleDateString()}
            </p>
          </div>
          <p className="text-sm text-muted">Next steps: Onboarding and contract finalization.</p>
        </div>
      )}

      {status === "DECLINED" && responseDate && (
        <div className="space-y-3 mb-4">
          <div className="bg-red-50 p-3 rounded">
            <p className="text-sm font-medium text-red-900">✗ Offer declined</p>
            <p className="text-xs text-red-700 mt-1">
              Declined on {new Date(responseDate).toLocaleDateString()}
            </p>
          </div>
        </div>
      )}

      {status === "EXPIRED" && expiryDate && (
        <div className="space-y-3 mb-4">
          <div className="bg-yellow-50 p-3 rounded">
            <p className="text-sm font-medium text-yellow-900">⏰ Offer expired</p>
            <p className="text-xs text-yellow-700 mt-1">
              Expired on {new Date(expiryDate).toLocaleDateString()}
            </p>
          </div>
        </div>
      )}

      {status === "WITHDRAWN" && (
        <div className="space-y-3 mb-4">
          <div className="bg-gray-50 p-3 rounded">
            <p className="text-sm font-medium text-gray-900">Offer withdrawn</p>
          </div>
        </div>
      )}

      {/* Private Notes */}
      {notes && (
        <div className="mt-4 pt-4 border-t border-current border-opacity-10">
          <div className="text-xs text-muted font-medium mb-2">Private Notes</div>
          <p className="text-sm text-muted">{notes}</p>
        </div>
      )}

      {/* Actions */}
      {(status === "PREPARATION" || status === "SENT") && !isLoading && (
        <div className="mt-4 pt-4 border-t border-current border-opacity-10">
          <Button
            variant="outline"
            onClick={onWithdraw}
            className="w-full text-red-600 border-red-300 hover:bg-red-50"
            size="sm"
          >
            Withdraw Offer
          </Button>
        </div>
      )}
    </Card>
  );
}
