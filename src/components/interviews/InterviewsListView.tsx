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
import { interviewTypes, interviewStatuses } from "@/lib/mock-data";
import type { Interview, InterviewStatus, InterviewType } from "@/lib/mock-data";

const statusVariant: Record<InterviewStatus, BadgeVariant> = {
  "Not Scheduled": "neutral",
  Scheduled: "warning",
  "In Progress": "brand",
  Completed: "success",
  Cancelled: "dark",
  Expired: "dark",
};

type InterviewsListViewProps = {
  interviews: Interview[];
};

export function InterviewsListView({ interviews }: InterviewsListViewProps) {
  const uniqueDates = useMemo(
    () => Array.from(new Set(interviews.map((interview) => interview.date))),
    [interviews],
  );
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [dateFilter, setDateFilter] = useState("All");
  const [typeFilter, setTypeFilter] = useState<"All" | InterviewType>("All");
  const [statusFilter, setStatusFilter] = useState<"All" | InterviewStatus>("All");

  useEffect(() => {
    const timer = setTimeout(() => setIsLoading(false), 500);
    return () => clearTimeout(timer);
  }, []);

  const filteredInterviews = useMemo(() => {
    const query = search.trim().toLowerCase();
    return interviews.filter((interview) => {
      const matchesSearch =
        query.length === 0 ||
        interview.candidate.toLowerCase().includes(query) ||
        interview.uid.toLowerCase().includes(query);
      const matchesDate = dateFilter === "All" || interview.date === dateFilter;
      const matchesType = typeFilter === "All" || interview.type === typeFilter;
      const matchesStatus = statusFilter === "All" || interview.status === statusFilter;
      return matchesSearch && matchesDate && matchesType && matchesStatus;
    });
  }, [interviews, search, dateFilter, typeFilter, statusFilter]);

  const hasFilters =
    search.trim().length > 0 ||
    dateFilter !== "All" ||
    typeFilter !== "All" ||
    statusFilter !== "All";

  const clearFilters = () => {
    setSearch("");
    setDateFilter("All");
    setTypeFilter("All");
    setStatusFilter("All");
  };

  return (
    <Card className="bg-white p-0">
      <div className="flex flex-col gap-4 border-b border-border p-6">
        <label htmlFor="interview-search" className="sr-only">
          Search interviews
        </label>
        <Input
          id="interview-search"
          type="search"
          placeholder="Search by candidate or interview UID..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="sm:max-w-sm"
        />
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="date-filter" className="sr-only">
              Filter by date
            </label>
            <Select id="date-filter" value={dateFilter} onChange={(event) => setDateFilter(event.target.value)}>
              <option value="All">All dates</option>
              {uniqueDates.map((date) => (
                <option key={date} value={date}>
                  {date}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label htmlFor="type-filter" className="sr-only">
              Filter by interview type
            </label>
            <Select
              id="type-filter"
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value as "All" | InterviewType)}
            >
              <option value="All">All types</option>
              {interviewTypes.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label htmlFor="status-filter" className="sr-only">
              Filter by status
            </label>
            <Select
              id="status-filter"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as "All" | InterviewStatus)}
            >
              <option value="All">All statuses</option>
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
      ) : filteredInterviews.length === 0 ? (
        <EmptyState
          title={hasFilters ? "No interviews match your filters" : "No interviews scheduled yet"}
          description={
            hasFilters
              ? "Try adjusting your search or filters to find what you're looking for."
              : "Schedule your first interview to see it appear here."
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
                <th className="px-6 py-3 font-medium">Job</th>
                <th className="px-6 py-3 font-medium">Interview UID</th>
                <th className="px-6 py-3 font-medium">Date & Time</th>
                <th className="px-6 py-3 font-medium">Type</th>
                <th className="px-6 py-3 font-medium">Status</th>
                <th className="px-6 py-3 font-medium">Recruiter</th>
                <th className="px-6 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredInterviews.map((interview) => (
                <tr key={interview.id} className="border-b border-border last:border-0 hover:bg-surface-muted">
                  <td className="px-6 py-4 font-medium text-foreground">{interview.candidate}</td>
                  <td className="px-6 py-4 text-muted">{interview.job}</td>
                  <td className="px-6 py-4 font-mono text-xs text-muted">{interview.uid}</td>
                  <td className="px-6 py-4 text-muted">
                    {interview.date} · {interview.time}
                  </td>
                  <td className="px-6 py-4 text-muted">{interview.type}</td>
                  <td className="px-6 py-4">
                    <Badge variant={statusVariant[interview.status]}>{interview.status}</Badge>
                  </td>
                  <td className="px-6 py-4 text-muted">{interview.recruiter}</td>
                  <td className="px-6 py-4">
                    <Link
                      href={`/dashboard/interviews/${interview.id}`}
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
