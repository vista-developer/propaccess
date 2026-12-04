import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import type { RegistrationRow } from "@/app/(portal)/admin/[collection]/registration-list";
import type { RegistryKind } from "@/lib/validators/registration";
import type { listAccessRequests, ownerVisitTimeline } from "@/lib/services/access";
import type { ManagedUser } from "@/lib/services/users";
import type { OwnerProperty } from "@/components/shared/property-card";
import type { NocRow } from "@/app/(portal)/noc-list";
import type { nocStatuses } from "@/lib/validators/noc";

export type RegistryQuery = { kind: RegistryKind; q: string; page: number };
export type RegistryResult = { rows: RegistrationRow[]; hasNext: boolean; canRegister: boolean };

export const registryApi = createApi({
  reducerPath: "registryApi",
  tagTypes: ["Workflow", "Nocs"],
  baseQuery: fetchBaseQuery({ baseUrl: "/api", credentials: "same-origin" }),
  endpoints: (builder) => ({
    registry: builder.query<RegistryResult, RegistryQuery>({
      query: ({ kind, q, page }) => `registry/${kind}?${new URLSearchParams({ q, page: String(page) })}`,
      keepUnusedDataFor: 60,
    }),
    workflow: builder.query<Awaited<ReturnType<typeof listAccessRequests>>, { type: "requests" | "visits"; page: number }>({
      query: ({ type, page }) => `workspace/${type}?page=${page}`,
      providesTags: ["Workflow"],
      keepUnusedDataFor: 60,
    }),
    users: builder.query<{ users: ManagedUser[]; nextPage: boolean }, { q: string; page: number }>({
      query: ({ q, page }) => `workspace/users?${new URLSearchParams({ q, page: String(page) })}`,
      keepUnusedDataFor: 60,
    }),
    ownerProperties: builder.query<OwnerProperty[], void>({ query: () => "workspace/properties", keepUnusedDataFor: 60 }),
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

export const { useRegistryQuery, useWorkflowQuery, useUsersQuery, useOwnerPropertiesQuery, useOwnerPropertyQuery, useNocsQuery, usePrefetch } = registryApi;
