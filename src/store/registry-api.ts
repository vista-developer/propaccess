import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import type { listOwnerProperties, listRegistry } from "@/lib/services/registration";
import type { getDashboard } from "@/lib/services/dashboard";
import type { RegistryKind } from "@/lib/validators/registration";
import type { listAccessRequests, ownerVisitTimeline } from "@/lib/services/access";
import type { listUsers } from "@/lib/services/users";
import type { OwnerProperty } from "@/components/shared/property-card";
import type { NocRow } from "@/app/(portal)/noc-list";
import type { nocStatuses } from "@/lib/validators/noc";

export type RegistryQuery = { kind: RegistryKind | "users"; query: string; page: number };
export type RegistryResult = Awaited<ReturnType<typeof listRegistry | typeof listUsers>>;
export type OwnerPropertiesQuery = { viewerId: string; page: number; query: string };

export const registryApi = createApi({
  reducerPath: "registryApi",
  tagTypes: ["Workflow", "Nocs"],
  baseQuery: fetchBaseQuery({ baseUrl: "/api", credentials: "same-origin" }),
  endpoints: (builder) => ({
    dashboard: builder.query<Awaited<ReturnType<typeof getDashboard>>, string>({
      query: () => "workspace/dashboard",
      providesTags: ["Workflow"],
      keepUnusedDataFor: 0,
    }),
    registry: builder.query<RegistryResult, RegistryQuery>({
      query: ({ kind, query, page }) => `${kind === "users" ? "workspace" : "registry"}/${kind}?page=${page}&${query}`,
      keepUnusedDataFor: 60,
    }),
    // viewerId partitions cached visits. The server always derives ownership from the session.
    workflow: builder.query<Awaited<ReturnType<typeof listAccessRequests>>, { type: "requests" | "visits"; query?: string; page: number; viewerId?: string }>({
      query: ({ type, page, query }) => `workspace/${type}?page=${page}&${query ?? ""}`,
      providesTags: ["Workflow"],
      keepUnusedDataFor: 60,
    }),
    ownerProperties: builder.query<Awaited<ReturnType<typeof listOwnerProperties>>, OwnerPropertiesQuery>({
      query: ({ page, query }) => `workspace/properties?page=${page}&${query}`,
      keepUnusedDataFor: 60,
    }),
    ownerProperty: builder.query<{ property: OwnerProperty; timeline: Awaited<ReturnType<typeof ownerVisitTimeline>> }, { id: string; page: number }>({
      query: ({ id, page }) => `workspace/property?id=${encodeURIComponent(id)}&page=${page}`,
      keepUnusedDataFor: 60,
    }),
    nocs: builder.query<{ rows: NocRow[]; hasNext: boolean }, { status?: (typeof nocStatuses)[number]; page: number }>({
      query: ({ status, page }) => `nocs?${new URLSearchParams({ page: String(page), ...(status ? { status } : {}) })}`,
      providesTags: ["Nocs"],
      keepUnusedDataFor: 60,
    }),
  }),
});

export const { useDashboardQuery, useRegistryQuery, useWorkflowQuery, useOwnerPropertiesQuery, useOwnerPropertyQuery, useNocsQuery, usePrefetch } = registryApi;
