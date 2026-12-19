import { ArcElement, BarElement, CategoryScale, Chart as ChartJS, Filler, Legend, LinearScale, LineElement, PointElement, Tooltip } from "chart.js";
import { Bar, Doughnut, Line } from "react-chartjs-2";
import { Card, EmptyState, ErrorState, LoadingState } from "./ui";
import { Sparkline } from "./Sparkline";

export { Sparkline };

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, ArcElement, Tooltip, Legend, Filler);

const palette = ["#163C6D", "#6E95D1", "#3D6AA3", "#8FB0DC", "#102846", "#4F7FBF"];

export type ChartKind = "bar" | "line" | "area" | "doughnut" | "horizontalBar" | "stackedBar";

export function ChartPanel({
  title,
  description,
  type,
  labels,
  values,
  datasets,
  loading,
  error,
}: {
  title: string;
  description?: string;
  type: ChartKind;
  labels: string[];
  values?: number[];
  datasets?: Array<{ label: string; values: number[] }>;
  loading?: boolean;
  error?: string;
}) {
  const series = datasets || [{ label: title, values: values || [] }];
  const empty = series.every((item) => item.values.every((value) => !value));
  const data = {
    labels,
    datasets: series.map((item, index) => ({
      label: item.label,
      data: item.values,
      backgroundColor: type === "doughnut" ? labels.map((_, slice) => palette[slice % palette.length]) : type === "line" || type === "area" ? "rgba(110,149,209,0.18)" : palette[index % palette.length],
      borderColor: palette[index % palette.length],
      fill: type === "area",
      tension: 0.35,
      stack: type === "stackedBar" ? "stack" : undefined,
    })),
  };
  const options = {
    maintainAspectRatio: false,
    indexAxis: type === "horizontalBar" ? ("y" as const) : ("x" as const),
    plugins: { legend: { display: series.length > 1 || type === "doughnut" } },
    scales: type === "doughnut" ? undefined : { x: { stacked: type === "stackedBar" }, y: { stacked: type === "stackedBar", beginAtZero: true } },
  };

  return (
    <Card className="card-hover">
      <h2 className="text-sm font-semibold text-[#0F172A]">{title}</h2>
      {description ? <p className="mt-1 text-xs text-[#64748B]">{description}</p> : null}
      {loading ? <div className="mt-4"><LoadingState /></div> : null}
      {error ? <div className="mt-4"><ErrorState message={error} /></div> : null}
      {!loading && !error && empty ? <div className="mt-4"><EmptyState title="No chart data" message="No authorized records match the current filters." /></div> : null}
      {!loading && !error && !empty ? (
        <>
          <div className="mt-4 h-56">
            {type === "doughnut" ? <Doughnut data={data} options={options} /> : null}
            {type === "line" || type === "area" ? <Line data={data} options={options} /> : null}
            {type === "bar" || type === "horizontalBar" || type === "stackedBar" ? <Bar data={data} options={options} /> : null}
          </div>
          <table className="sr-only">
            <caption>{title} data summary</caption>
            <thead><tr><th>Label</th>{series.map((item) => <th key={item.label}>{item.label}</th>)}</tr></thead>
            <tbody>
              {labels.map((label, index) => (
                <tr key={label}><td>{label}</td>{series.map((item) => <td key={item.label}>{item.values[index] ?? 0}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </>
      ) : null}
    </Card>
  );
}

export function FunnelChart({ title, stages }: { title: string; stages: Array<{ label: string; value: number }> }) {
  const max = Math.max(...stages.map((stage) => stage.value), 1);
  return (
    <Card className="card-hover">
      <h2 className="text-sm font-semibold">{title}</h2>
      {stages.every((stage) => !stage.value) ? <div className="mt-4"><EmptyState title="No pipeline data" message="Lead stages will appear here when records exist." /></div> : (
        <ol className="mt-4 space-y-2">
          {stages.map((stage) => (
            <li key={stage.label}>
              <div className="mb-1 flex justify-between text-xs text-[#64748B]"><span>{stage.label}</span><span className="tabular">{stage.value}</span></div>
              <div className="h-2 rounded-full bg-[#E2E8F0]"><div className="h-full rounded-full bg-[#163C6D]" style={{ width: `${(stage.value / max) * 100}%` }} /></div>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
