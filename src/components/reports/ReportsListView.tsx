"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { AiAdvisoryNotice } from "@/components/reports/AiAdvisoryNotice";
import { interviews, jobs } from "@/lib/mock-data";
import {
  aiRecommendations,
  humanReviewStatusBadgeVariant,
  recommendationBadgeVariant,
  reports,
} from "@/lib/mock-reports";

const completionStatuses = ["Completed", "Incomplete"] as const;

const reportRows = reports.map((report) => {
  const interview = interviews.find((entry) => entry.id === report.interviewId);
  return {
    report,
    candidate: interview?.candidate ?? "Unknown candidate",
    job: interview?.job ?? "Unknown role",
    uid: interview?.uid ?? "—",
  };
});

export function ReportsListView() {
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [jobFilter, setJobFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [recommendationFilter, setRecommendationFilter] = useState("All");

  useEffect(() => {
    const timer = setTimeout(() => setIsLoading(false), 500);
    return () => clearTimeout(timer);
  }, []);

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return reportRows.filter((row) => {
      const matchesSearch =
        query.length === 0 ||
        row.candidate.toLowerCase().includes(query) ||
        row.uid.toLowerCase().includes(query);
      const matchesJob = jobFilter === "All" || row.job === jobFilter;
      const matchesStatus = statusFilter === "All" || row.report.completionStatus === statusFilter;
      const matchesRecommendation =
        recommendationFilter === "All" || row.report.aiRecommendation === recommendationFilter;
      return matchesSearch && matchesJob && matchesStatus && matchesRecommendation;
    });
  }, [search, jobFilter, statusFilter, recommendationFilter]);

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
            placeholder="Search by candidate or interview UID..."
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
                {jobs.map((job) => (
                  <option key={job.id} value={job.title}>
                    {job.title}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label htmlFor="status-filter" className="sr-only">
                Filter by interview status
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
                    {recommendation}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </div>

        {isLoading ? (
          <div className="flex flex-col gap-3 p-6">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-12 w-full" />
            ))}
          </div>
        ) : filteredRows.length === 0 ? (
          <EmptyState
            title={hasFilters ? "No reports match your filters" : "No reports yet"}
            description={
              hasFilters
                ? "Try adjusting your search or filters to find what you're looking for."
                : "Reports appear here once a scheduled interview has been completed."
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
                  <th className="px-6 py-3 font-medium">Interview UID</th>
                  <th className="px-6 py-3 font-medium">Completion Date</th>
                  <th className="px-6 py-3 font-medium">Evidence Score</th>
                  <th className="px-6 py-3 font-medium">Recommendation</th>
                  <th className="px-6 py-3 font-medium">Human Review</th>
                  <th className="px-6 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map(({ report, candidate, job, uid }) => (
                  <tr key={report.id} className="border-b border-border last:border-0 hover:bg-surface-muted">
                    <td className="px-6 py-4 font-medium text-foreground">{candidate}</td>
                    <td className="px-6 py-4 text-muted">{job}</td>
                    <td className="px-6 py-4 font-mono text-xs text-muted">{uid}</td>
                    <td className="px-6 py-4 text-muted">{report.completionDate}</td>
                    <td className="px-6 py-4 text-muted">
                      {report.overallScore !== null ? (
                        <span className="font-semibold text-foreground">
                          {report.overallScore.toFixed(1)} / 10
                        </span>
                      ) : (
                        <Badge variant="neutral">Insufficient Evidence</Badge>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant={recommendationBadgeVariant[report.aiRecommendation]}>
                        {report.aiRecommendation}
                      </Badge>
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant={humanReviewStatusBadgeVariant[report.humanReviewStatus]}>
                        {report.humanReviewStatus}
                      </Badge>
                    </td>
                    <td className="px-6 py-4">
                      <Link
                        href={`/dashboard/reports/${report.id}`}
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
