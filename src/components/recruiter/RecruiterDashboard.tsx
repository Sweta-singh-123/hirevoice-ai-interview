"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CandidateComparisonTable } from "./CandidateComparisonTable";
import { bulkShortlistCandidates, bulkRejectCandidates, bulkNextRound, exportCandidatesCSV } from "@/server/actions/recruiter-bulk";
import type { RecruiterCandidateRow } from "@/server/data/recruiter-candidates";

export function RecruiterDashboard({
  candidates,
  jobId,
}: {
  candidates: RecruiterCandidateRow[];
  jobId: string;
}) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isPending, startTransition] = useTransition();

  const handleBulkShortlist = () => {
    if (selectedIds.size === 0) return;
    startTransition(async () => {
      const result = await bulkShortlistCandidates({
        candidateIds: Array.from(selectedIds),
        jobId,
      });
      if (result.ok) {
        setSelectedIds(new Set());
        // Trigger page refresh
        window.location.reload();
      } else {
        alert(result.error);
      }
    });
  };

  const handleBulkReject = () => {
    if (selectedIds.size === 0) return;
    if (!confirm(`Reject ${selectedIds.size} candidate(s)?`)) return;
    startTransition(async () => {
      const result = await bulkRejectCandidates({
        candidateIds: Array.from(selectedIds),
        jobId,
      });
      if (result.ok) {
        setSelectedIds(new Set());
        window.location.reload();
      } else {
        alert(result.error);
      }
    });
  };

  const handleMoveNextRound = () => {
    if (selectedIds.size === 0) return;
    startTransition(async () => {
      const result = await bulkNextRound({
        candidateIds: Array.from(selectedIds),
        jobId,
      });
      if (result.ok) {
        setSelectedIds(new Set());
        window.location.reload();
      } else {
        alert(result.error);
      }
    });
  };

  const handleExportCSV = () => {
    startTransition(async () => {
      const result = await exportCandidatesCSV({
        jobId,
        candidateIds: selectedIds.size > 0 ? Array.from(selectedIds) : undefined,
      });
      if (result.ok) {
        const blob = new Blob([result.data.csv], { type: "text/csv" });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `candidates-${new Date().toISOString().split("T")[0]}.csv`;
        link.click();
        window.URL.revokeObjectURL(url);
      } else {
        alert(result.error);
      }
    });
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Bulk Action Toolbar */}
      {selectedIds.size > 0 && (
        <Card className="bg-blue-50 dark:bg-blue-950 border-blue-200 dark:border-blue-700 p-4">
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm font-medium text-foreground">{selectedIds.size} candidate(s) selected</span>
            <div className="flex gap-2 flex-wrap">
              <Button
                size="sm"
                onClick={handleBulkShortlist}
                disabled={isPending}
                className="bg-green-600 hover:bg-green-700 text-white"
              >
                {isPending ? "Processing..." : "Shortlist"}
              </Button>
              <Button
                size="sm"
                onClick={handleMoveNextRound}
                disabled={isPending}
                className="bg-blue-600 hover:bg-blue-700 text-white"
              >
                {isPending ? "Processing..." : "Next Round"}
              </Button>
              <Button
                size="sm"
                onClick={handleBulkReject}
                disabled={isPending}
                variant="outline"
                className="border-red-300 dark:border-red-700 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950"
              >
                {isPending ? "Processing..." : "Reject"}
              </Button>
              <Button size="sm" onClick={handleExportCSV} disabled={isPending} variant="outline">
                {isPending ? "Exporting..." : "Export"}
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Candidate Table */}
      <CandidateComparisonTable
        candidates={candidates}
        selectedIds={selectedIds}
        onSelectionChange={setSelectedIds}
        isLoading={isPending}
      />
    </div>
  );
}
