import { Button, Input, Select } from "./ui";

export type DashboardFilters = {
  preset: string;
  from: string;
  to: string;
  clientId: string;
  employeeId: string;
  serviceId: string;
  packageId: string;
  orderStatus: string;
  taskStatus: string;
  paymentStatus: string;
};

export const DEFAULT_FILTERS: DashboardFilters = {
  preset: "this_year",
  from: "",
  to: "",
  clientId: "",
  employeeId: "",
  serviceId: "",
  packageId: "",
  orderStatus: "",
  taskStatus: "",
  paymentStatus: "",
};

export function filtersToQuery(filters: DashboardFilters) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value) params.set(key, value);
  });
  return params.toString();
}

export function DashboardToolbar({
  filters,
  onChange,
  showEntities = true,
}: {
  filters: DashboardFilters;
  onChange: (next: DashboardFilters) => void;
  showEntities?: boolean;
}) {
  function set<K extends keyof DashboardFilters>(key: K, value: DashboardFilters[K]) {
    onChange({ ...filters, [key]: value });
  }
  return (
    <div className="mb-5 grid gap-3 rounded-xl border border-[#E2E8F0] bg-white p-3 md:grid-cols-4 xl:grid-cols-6">
      <Select aria-label="Date range" value={filters.preset} onChange={(event) => set("preset", event.target.value)}>
        <option value="today">Today</option>
        <option value="last_7">Last 7 days</option>
        <option value="last_30">Last 30 days</option>
        <option value="this_month">This month</option>
        <option value="last_month">Last month</option>
        <option value="this_quarter">This quarter</option>
        <option value="this_year">This year</option>
        <option value="custom">Custom range</option>
      </Select>
      {filters.preset === "custom" ? (
        <>
          <Input type="date" aria-label="From date" value={filters.from} onChange={(event) => set("from", event.target.value)} />
          <Input type="date" aria-label="To date" value={filters.to} onChange={(event) => set("to", event.target.value)} />
        </>
      ) : null}
      {showEntities ? (
        <>
          <Select aria-label="Order status" value={filters.orderStatus} onChange={(event) => set("orderStatus", event.target.value)}>
            <option value="">All order stages</option>
            {["submitted", "requirements_review", "assigned", "production", "quality_review", "client_review", "final_delivery", "completed"].map((item) => (
              <option key={item} value={item}>{item.replace(/_/g, " ")}</option>
            ))}
          </Select>
          <Select aria-label="Task status" value={filters.taskStatus} onChange={(event) => set("taskStatus", event.target.value)}>
            <option value="">All task statuses</option>
            {["submitted", "in_production", "review", "completed", "cancelled"].map((item) => (
              <option key={item} value={item}>{item.replace(/_/g, " ")}</option>
            ))}
          </Select>
          <Select aria-label="Payment status" value={filters.paymentStatus} onChange={(event) => set("paymentStatus", event.target.value)}>
            <option value="">All payment statuses</option>
            {["pending", "partial", "paid", "overdue"].map((item) => <option key={item} value={item}>{item}</option>)}
          </Select>
        </>
      ) : null}
      <Button type="button" variant="secondary" onClick={() => onChange(DEFAULT_FILTERS)}>Reset</Button>
    </div>
  );
}
