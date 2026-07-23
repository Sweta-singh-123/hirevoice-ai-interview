"use client";

import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import type { BadgeVariant } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/dashboard/EmptyState";
import { RowAction } from "@/components/dashboard/RowAction";
import { departments, jobStatuses, locations } from "@/lib/mock-data";
import type { Job, JobStatus } from "@/lib/mock-data";

const statusVariant: Record<JobStatus, BadgeVariant> = {
  Open: "success",
  Draft: "neutral",
  "On Hold": "warning",
  Closed: "dark",
};

type JobsListViewProps = {
  jobs: Job[];
};

export function JobsListView({ jobs }: JobsListViewProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<string>("All");
  const [department, setDepartment] = useState<string>("All");
  const [location, setLocation] = useState<string>("All");

  useEffect(() => {
    const timer = setTimeout(() => setIsLoading(false), 500);
    return () => clearTimeout(timer);
  }, []);

  const filteredJobs = useMemo(() => {
    const query = search.trim().toLowerCase();
    return jobs.filter((job) => {
      const matchesSearch = query.length === 0 || job.title.toLowerCase().includes(query);
      const matchesStatus = status === "All" || job.status === status;
      const matchesDepartment = department === "All" || job.department === department;
      const matchesLocation = location === "All" || job.location === location;
      return matchesSearch && matchesStatus && matchesDepartment && matchesLocation;
    });
  }, [jobs, search, status, department, location]);

  const hasFilters =
    search.trim().length > 0 || status !== "All" || department !== "All" || location !== "All";

  const clearFilters = () => {
    setSearch("");
    setStatus("All");
    setDepartment("All");
    setLocation("All");
  };

  return (
    <Card className="bg-white p-0">
      <div className="flex flex-col gap-4 border-b border-border p-6">
        <label htmlFor="job-search" className="sr-only">
          Search jobs
        </label>
        <Input
          id="job-search"
          type="search"
          placeholder="Search by job title..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="sm:max-w-sm"
        />
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="status-filter" className="sr-only">
              Filter by status
            </label>
            <Select
              id="status-filter"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option value="All">All statuses</option>
              {jobStatuses.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label htmlFor="department-filter" className="sr-only">
              Filter by department
            </label>
            <Select
              id="department-filter"
              value={department}
              onChange={(event) => setDepartment(event.target.value)}
            >
              <option value="All">All departments</option>
              {departments.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label htmlFor="location-filter" className="sr-only">
              Filter by location
            </label>
            <Select
              id="location-filter"
              value={location}
              onChange={(event) => setLocation(event.target.value)}
            >
              <option value="All">All locations</option>
              {locations.map((option) => (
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
      ) : filteredJobs.length === 0 ? (
        <EmptyState
          title={hasFilters ? "No jobs match your filters" : "No jobs yet"}
          description={
            hasFilters
              ? "Try adjusting your search or filters to find what you're looking for."
              : "Create your first job posting to start receiving applications."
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
                <th className="px-6 py-3 font-medium">Job Title</th>
                <th className="px-6 py-3 font-medium">Department</th>
                <th className="px-6 py-3 font-medium">Location</th>
                <th className="px-6 py-3 font-medium">Status</th>
                <th className="px-6 py-3 font-medium">Candidates</th>
                <th className="px-6 py-3 font-medium">Created</th>
                <th className="px-6 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredJobs.map((job) => (
                <tr key={job.id} className="border-b border-border last:border-0 hover:bg-surface-muted">
                  <td className="px-6 py-4 font-medium text-foreground">{job.title}</td>
                  <td className="px-6 py-4 text-muted">{job.department}</td>
                  <td className="px-6 py-4 text-muted">{job.location}</td>
                  <td className="px-6 py-4">
                    <Badge variant={statusVariant[job.status]}>{job.status}</Badge>
                  </td>
                  <td className="px-6 py-4 text-muted">{job.candidateCount}</td>
                  <td className="px-6 py-4 text-muted">{job.createdDate}</td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-4">
                      <RowAction label="View" />
                      <RowAction label="Edit" />
                    </div>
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
