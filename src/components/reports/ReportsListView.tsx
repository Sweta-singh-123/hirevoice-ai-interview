"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { AiAdvisoryNotice } from "@/components/reports/AiAdvisoryNotice";
import type { EvaluationDetail } from "@/server/data/evaluations";

const completionStatuses = ["COMPLETED", "INCOMPLETE"] as const;

const aiRecommendations = [
  "STRONGLY_RECOMMENDED_FOR_HUMAN_REVIEW",
  "RECOMMENDED_FOR_HUMAN_REVIEW",
  "ADDITIONAL_REVIEW_REQUIRED",
  "INSUFFICIENT_EVIDENCE",
  "INTERVIEW_INCOMPLETE",
] as const;

const recommendationBadgeVariant: Record<string, "success" | "warning" | "neutral" | "dark"> = {
  STRONGLY_RECOMMENDED_FOR_HUMAN_REVIEW: "success",
  RECOMMENDED_FOR_HUMAN_REVIEW: "success",
  ADDITIONAL_REVIEW_REQUIRED: "warning",
  INSUFFICIENT_EVIDENCE: "neutral",
  INTERVIEW_INCOMPLETE: "dark",
};

const humanReviewStatusBadgeVariant: Record<string, "success" | "warning" | "neutral" | "dark"> = {
  PENDING_REVIEW: "neutral",
  IN_REVIEW: "warning",
  REVIEWED: "success",
};

const recommendationDisplay: Record<string, string> = {
  STRONGLY_RECOMMENDED_FOR_HUMAN_REVIEW: "Strongly Recommended",
  RECOMMENDED_FOR_HUMAN_REVIEW: "Recommended",
  ADDITIONAL_REVIEW_REQUIRED: "Additional Review",
  INSUFFICIENT_EVIDENCE: "Insufficient Evidence",
  INTERVIEW_INCOMPLETE: "Incomplete Interview",
};

interface ReportsListViewProps {
  evaluations: EvaluationDetail[];
}

export function ReportsListView({ evaluations }: ReportsListViewProps) {
  const [search, setSearch] = useState("");
  const [jobFilter, setJobFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [recommendationFilter, setRecommendationFilter] = useState("All");

  const uniqueJobs = useMemo(() => {
    const jobs = new Set(evaluations.map((e) => e.jobTitle));
    return Array.from(jobs).sort();
  }, [evaluations]);

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return evaluations.filter((evaluation) => {
      const matchesSearch =
        query.length === 0 ||
        evaluation.candidateName.toLowerCase().includes(query);
      const matchesJob = jobFilter === "All" || evaluation.jobTitle === jobFilter;
      const matchesStatus = statusFilter === "All" || evaluation.completionStatus === statusFilter;
      const matchesRecommendation =
        recommendationFilter === "All" || evaluation.aiRecommendation === recommendationFilter;
      return matchesSearch && matchesJob && matchesStatus && matchesRecommendation;
    });
  }, [search, jobFilter, statusFilter, recommendationFilter, evaluations]);

  const hasFilters =
    search.trim().length > 0 ||
    jobFilter !== "All" ||
    statusFilter !== "All" ||
    recommendationFilter !== "All";

  const clearFilters = () => {
    setSearch("");
    setJobFilter("All");
    setStatusFilter("All");
    setRecommendationFilter("All");
  };

  return (
    <div className="flex flex-col gap-4">
      <AiAdvisoryNotice />

      <Card className="bg-white p-0">
        <div className="flex flex-col gap-4 border-b border-border p-6">
          <label htmlFor="report-search" className="sr-only">
            Search reports
          </label>
          <Input
            id="report-search"
            type="search"
            placeholder="Search by candidate name..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="sm:max-w-sm"
          />
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="job-filter" className="sr-only">
                Filter by job
              </label>
              <Select id="job-filter" value={jobFilter} onChange={(event) => setJobFilter(event.target.value)}>
                <option value="All">All jobs</option>
                {uniqueJobs.map((job) => (
                  <option key={job} value={job}>
                    {job}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label htmlFor="status-filter" className="sr-only">
                Filter by completion status
              </label>
              <Select
                id="status-filter"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                <option value="All">All completion statuses</option>
                {completionStatuses.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label htmlFor="recommendation-filter" className="sr-only">
                Filter by recommendation
              </label>
              <Select
                id="recommendation-filter"
                value={recommendationFilter}
                onChange={(event) => setRecommendationFilter(event.target.value)}
              >
                <option value="All">All recommendations</option>
                {aiRecommendations.map((recommendation) => (
                  <option key={recommendation} value={recommendation}>
                    {recommendationDisplay[recommendation]}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </div>

        {filteredRows.length === 0 ? (
          <EmptyState
            title={hasFilters ? "No evaluations match your filters" : "No evaluations yet"}
            description={
              hasFilters
                ? "Try adjusting your search or filters to find what you're looking for."
                : "Evaluations appear here once interviews are completed and analyzed."
            }
            action={
              hasFilters ? (
                <Button variant="secondary" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs uppercase tracking-wide text-muted">
                  <th className="px-6 py-3 font-medium">Candidate</th>
                  <th className="px-6 py-3 font-medium">Job Role</th>
                  <th className="px-6 py-3 font-medium">Completion Date</th>
                  <th className="px-6 py-3 font-medium">Overall Score</th>
                  <th className="px-6 py-3 font-medium">Recommendation</th>
                  <th className="px-6 py-3 font-medium">Review Status</th>
                  <th className="px-6 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((evaluation) => (
                  <tr key={evaluation.id} className="border-b border-border last:border-0 hover:bg-surface-muted">
                    <td className="px-6 py-4 font-medium text-foreground">{evaluation.candidateName}</td>
                    <td className="px-6 py-4 text-muted">{evaluation.jobTitle}</td>
                    <td className="px-6 py-4 text-muted">
                      {evaluation.interview.completedAt
                        ? new Date(evaluation.interview.completedAt).toLocaleDateString()
                        : "—"}
                    </td>
                    <td className="px-6 py-4 text-muted">
                      {evaluation.overallScore !== null ? (
                        <span className="font-semibold text-foreground">
                          {evaluation.overallScore.toFixed(1)} / 10
                        </span>
                      ) : (
                        <Badge variant="neutral">No score</Badge>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant={recommendationBadgeVariant[evaluation.aiRecommendation]}>
                        {recommendationDisplay[evaluation.aiRecommendation]}
                      </Badge>
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant={humanReviewStatusBadgeVariant[evaluation.humanReviewStatus]}>
                        {evaluation.humanReviewStatus}
                      </Badge>
                    </td>
                    <td className="px-6 py-4">
                      <Link
                        href={`/dashboard/reports/${evaluation.interviewId}`}
                        className="text-sm font-medium text-brand-600 hover:underline"
                      >
                        View report
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
