import { statusLabels } from "@/lib/validators/registration";

export const statusFilter = { key: "status", label: "Status", options: { ALL: "All statuses", ...statusLabels } };
export const propertyFilters = [
  statusFilter,
  { key: "building", label: "Building", placeholder: "All buildings" },
  { key: "type", label: "Property type", placeholder: "All types" },
];
