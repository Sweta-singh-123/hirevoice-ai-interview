"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type { RecruiterCandidateRow } from "@/server/data/recruiter-candidates";

export function CandidateComparisonTable({
  candidates,
  isLoading,
  selectedIds,
  onSelectionChange,
}: {
  candidates: RecruiterCandidateRow[];
  isLoading?: boolean;
  selectedIds: Set<string>;
  onSelectionChange: (ids: Set<string>) => void;
}) {
  const [sortBy, setSortBy] = useState<string>("updatedAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");

  const sorted = useMemo(() => {
    const copy = [...candidates];
    copy.sort((a, b) => {
      let aVal = a[sortBy as keyof RecruiterCandidateRow];
      let bVal = b[sortBy as keyof RecruiterCandidateRow];

      // Handle null values
      if (aVal === null) aVal = sortOrder === "asc" ? -Infinity : Infinity;
      if (bVal === null) bVal = sortOrder === "asc" ? -Infinity : Infinity;

      // String comparison
      if (typeof aVal === "string" && typeof bVal === "string") {
        return sortOrder === "asc" ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
      }

      // Numeric comparison
      if (typeof aVal === "number" && typeof bVal === "number") {
        return sortOrder === "asc" ? aVal - bVal : bVal - aVal;
      }

      // Date comparison
      if (aVal instanceof Date && bVal instanceof Date) {
        return sortOrder === "asc" ? aVal.getTime() - bVal.getTime() : bVal.getTime() - aVal.getTime();
      }

      // Fallback
      return 0;
    });
    return copy;
  }, [candidates, sortBy, sortOrder]);

  const toggleAll = () => {
    if (selectedIds.size === candidates.length) {
      onSelectionChange(new Set());
    } else {
      onSelectionChange(new Set(candidates.map((c) => c.id)));
    }
  };

  const toggleCandidate = (id: string) => {
    const newSet = new Set(selectedIds);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    onSelectionChange(newSet);
  };

  if (isLoading) {
    return <div className="text-center py-8 text-muted">Loading candidates...</div>;
  }

  if (candidates.length === 0) {
    return (
      <Card className="">
        <div className="text-center py-12 text-muted">No candidates match your filters.</div>
      </Card>
    );
  }

  return (
    <div className="overflow-x-auto">
      <Card className="">
        <table className="w-full text-sm">
          <thead className="border-b bg-gray-50 dark:bg-gray-900 sticky top-0">
            <tr>
              <th className="p-3 text-left">
                <input
                  type="checkbox"
                  checked={selectedIds.size === candidates.length && candidates.length > 0}
                  onChange={toggleAll}
                  className="cursor-pointer"
                  aria-label="Select all candidates"
                />
              </th>
              {[
                { key: "fullName", label: "Candidate" },
                { key: "email", label: "Email" },
                { key: "jobTitle", label: "Job" },
                { key: "interviewType", label: "Interview Type" },
                { key: "scheduledAt", label: "Scheduled" },
                { key: "completedAt", label: "Completed" },
                { key: "interviewStatus", label: "Status" },
                { key: "evaluationStatus", label: "Evaluation" },
                { key: "overallScore", label: "Score" },
                { key: "aiRecommendation", label: "Recommendation" },
                { key: "humanDecision", label: "Decision" },
              ].map(({ key, label }) => (
                <th
                  key={key}
                  className="p-3 text-left cursor-pointer font-semibold text-foreground hover:bg-gray-100 dark:hover:bg-gray-800"
                  onClick={() => {
                    if (sortBy === key) {
                      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
                    } else {
                      setSortBy(key);
                      setSortOrder("desc");
                    }
                  }}
                >
                  {label}
                </th>
              ))}
              <th className="p-3 text-left">Actions</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((candidate) => (
              <tr key={candidate.id} className="border-b hover:bg-gray-100 dark:hover:bg-gray-800">
                <td className="p-3">
                  <input
                    type="checkbox"
                    checked={selectedIds.has(candidate.id)}
                    onChange={() => toggleCandidate(candidate.id)}
                    className="cursor-pointer"
                    aria-label={`Select ${candidate.fullName}`}
                  />
                </td>
                <td className="p-3 font-medium text-foreground">{candidate.fullName}</td>
                <td className="p-3 text-muted text-xs">{candidate.email}</td>
                <td className="p-3">{candidate.jobTitle}</td>
                <td className="p-3">{candidate.interviewType || "—"}</td>
                <td className="p-3 text-xs">
                  {candidate.scheduledAt ? new Date(candidate.scheduledAt).toLocaleDateString() : "—"}
                </td>
                <td className="p-3 text-xs">
                  {candidate.completedAt ? new Date(candidate.completedAt).toLocaleDateString() : "—"}
                </td>
                <td className="p-3">
                  {candidate.interviewStatus ? (
                    <Badge variant={candidate.interviewStatus === "COMPLETED" ? "success" : "warning"}>
                      {candidate.interviewStatus}
                    </Badge>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="p-3">
                  {candidate.evaluationStatus ? (
                    <Badge variant={candidate.evaluationStatus === "REVIEWED" ? "success" : "neutral"}>
                      {candidate.evaluationStatus}
                    </Badge>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="p-3 font-semibold">{candidate.overallScore?.toFixed(1) || "—"}</td>
                <td className="p-3 text-xs">{candidate.aiRecommendation || "—"}</td>
                <td className="p-3">{candidate.humanDecision ? <Badge>{candidate.humanDecision}</Badge> : "—"}</td>
                <td className="p-3">
                  <Link href={`/dashboard/reports/${candidate.interviewId}`}>
                    <Button variant="ghost" size="sm" className="text-xs">
                      View
                    </Button>
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
