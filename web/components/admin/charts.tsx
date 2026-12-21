"use client";

import { ArcElement, CategoryScale, Chart, Filler, Legend, LinearScale, LineController, LineElement, PieController, PointElement, Tooltip } from "chart.js";
import { useEffect, useRef } from "react";

Chart.register(LineController, LineElement, PointElement, LinearScale, CategoryScale, Filler, PieController, ArcElement, Legend, Tooltip);

const CHART_COLORS = ["#3d8a1e", "#b9e45a", "#232a1a", "#f29a82", "#e0b84c", "#7a9a52", "#4b5540", "#d6dab0", "#a3341f", "#cfcbb4"];

function useChart(make: (canvas: HTMLCanvasElement) => Chart, deps: unknown[]) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const chart = make(ref.current);
    return () => chart.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the chart is rebuilt only when its data changes
  }, deps);
  return ref;
}

export function DonationCharts({ months, categories }: { months: Array<{ month: string; count: number }>; categories: Array<{ category: string; count: number }> }) {
  const trends = useChart(
    (canvas) =>
      new Chart(canvas, {
        type: "line",
        data: {
          labels: months.map((m) => m.month),
          datasets: [
            {
              label: "Donations",
              data: months.map((m) => m.count),
              borderColor: "#3d8a1e",
              backgroundColor: "rgba(61, 138, 30, 0.12)",
              pointBackgroundColor: "#3d8a1e",
              fill: true,
              tension: 0.3,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkipPadding: 14 } },
            y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: "#cfcbb4" } },
          },
        },
      }),
    [months],
  );
  const pie = useChart(
    (canvas) =>
      new Chart(canvas, {
        type: "pie",
        data: {
          labels: categories.map((c) => c.category),
          datasets: [{ data: categories.map((c) => c.count), backgroundColor: CHART_COLORS, borderColor: "#f0eddc", borderWidth: 2 }],
        },
        options: { responsive: false, plugins: { legend: { position: "bottom", labels: { boxWidth: 12 } } } },
      }),
    [categories],
  );

  return (
    <div className="split">
      <div className="panel card">
        <div className="card-head">
          <h2 className="card-title">Donation Trends</h2>
        </div>
        <div className="chart-box">{months.length ? <canvas ref={trends} aria-label="Donations per month" role="img" /> : <p className="chart-empty">No donations recorded yet.</p>}</div>
      </div>
      <div className="panel card">
        <div className="card-head">
          <h2 className="card-title">Donations by Category</h2>
        </div>
        <div className="chart-box chart-box--pie">
          {categories.length ? <canvas ref={pie} width={240} height={240} aria-label="Donations by category" role="img" /> : <p className="chart-empty">No donations recorded yet.</p>}
        </div>
      </div>
    </div>
  );
}
