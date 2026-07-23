"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import type { BadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { candidateStages, interviewStatuses } from "@/lib/mock-data";
import type { Candidate, CandidateStage, InterviewStatus, Job } from "@/lib/mock-data";

const stageVariant: Record<CandidateStage, BadgeVariant> = {
  Applied: "neutral",
  Screening: "warning",
  Interview: "brand",
  Offer: "success",
  Hired: "success",
  Rejected: "dark",
};

const interviewStatusVariant: Record<InterviewStatus, BadgeVariant> = {
  "Not Scheduled": "neutral",
  Scheduled: "warning",
  "In Progress": "brand",
  Completed: "success",
  Cancelled: "dark",
  Expired: "dark",
};

type CandidatesListViewProps = {
  candidates: Candidate[];
  jobs: Job[];
};

export function CandidatesListView({ candidates, jobs }: CandidatesListViewProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [jobFilter, setJobFilter] = useState("All");
  const [stageFilter, setStageFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");

  useEffect(() => {
    const timer = setTimeout(() => setIsLoading(false), 500);
    return () => clearTimeout(timer);
  }, []);

  const filteredCandidates = useMemo(() => {
    const query = search.trim().toLowerCase();
    return candidates.filter((candidate) => {
      const matchesSearch = query.length === 0 || candidate.name.toLowerCase().includes(query);
      const matchesJob = jobFilter === "All" || candidate.appliedRole === jobFilter;
      const matchesStage = stageFilter === "All" || candidate.stage === stageFilter;
      const matchesStatus = statusFilter === "All" || candidate.interviewStatus === statusFilter;
      return matchesSearch && matchesJob && matchesStage && matchesStatus;
    });
  }, [candidates, search, jobFilter, stageFilter, statusFilter]);

  const hasFilters =
    search.trim().length > 0 ||
    jobFilter !== "All" ||
    stageFilter !== "All" ||
    statusFilter !== "All";

  const clearFilters = () => {
    setSearch("");
    setJobFilter("All");
    setStageFilter("All");
    setStatusFilter("All");
  };

  return (
    <Card className="bg-white p-0">
      <div className="flex flex-col gap-4 border-b border-border p-6">
        <label htmlFor="candidate-search" className="sr-only">
          Search candidates
        </label>
        <Input
          id="candidate-search"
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
              {jobs.map((job) => (
                <option key={job.id} value={job.title}>
                  {job.title}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label htmlFor="stage-filter" className="sr-only">
              Filter by stage
            </label>
            <Select
              id="stage-filter"
              value={stageFilter}
              onChange={(event) => setStageFilter(event.target.value)}
            >
              <option value="All">All stages</option>
              {candidateStages.map((stage) => (
                <option key={stage} value={stage}>
                  {stage}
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
              <option value="All">All interview statuses</option>
              {interviewStatuses.map((option) => (
                <option key={option} value={option}>
                  {option}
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
      ) : filteredCandidates.length === 0 ? (
        <EmptyState
          title={hasFilters ? "No candidates match your filters" : "No candidates yet"}
          description={
            hasFilters
              ? "Try adjusting your search or filters to find what you're looking for."
              : "Add your first candidate to start tracking their progress."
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
                <th className="px-6 py-3 font-medium">Applied Role</th>
                <th className="px-6 py-3 font-medium">Experience</th>
                <th className="px-6 py-3 font-medium">Stage</th>
                <th className="px-6 py-3 font-medium">Interview Status</th>
                <th className="px-6 py-3 font-medium">Recruiter</th>
                <th className="px-6 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredCandidates.map((candidate) => (
                <tr key={candidate.id} className="border-b border-border last:border-0 hover:bg-surface-muted">
                  <td className="px-6 py-4 font-medium text-foreground">{candidate.name}</td>
                  <td className="px-6 py-4 text-muted">{candidate.appliedRole}</td>
                  <td className="px-6 py-4 text-muted">{candidate.experience}</td>
                  <td className="px-6 py-4">
                    <Badge variant={stageVariant[candidate.stage]}>{candidate.stage}</Badge>
                  </td>
                  <td className="px-6 py-4">
                    <Badge variant={interviewStatusVariant[candidate.interviewStatus]}>
                      {candidate.interviewStatus}
                    </Badge>
                  </td>
                  <td className="px-6 py-4 text-muted">{candidate.recruiter}</td>
                  <td className="px-6 py-4">
                    <Link
                      href={`/dashboard/candidates/${candidate.id}`}
                      className="text-sm font-medium text-brand-600 hover:underline"
                    >
                      View
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
