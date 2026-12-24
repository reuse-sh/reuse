"use client";
import { sparkline } from "@reuse-sh/charts";
import { Chart } from "@reuse-sh/charts/react";
import { days, seeded, series, sum, wholeMoney } from "@/lib/chart-data";

const labels = days("2026-12-10", 14);
const rows = [
  { name: "Gallery Pro", seed: 5, base: 420, drift: 14, busy: 0.9 },
  { name: "Forms", seed: 14, base: 300, drift: -9, busy: 0.6 },
  { name: "Blocks", seed: 27, base: 180, drift: 6, busy: 0.4 },
  { name: "Theme bundle", seed: 41, base: 90, drift: 1, busy: 0.25 },
].map(({ name, seed, base, drift, busy }) => {
  const next = seeded(seed);
  const sales = series(14, (index) =>
    Math.round(base + drift * index + (next() - 0.5) * base * 0.5),
  );
  const orders = series(14, () => Math.round(next() * 24 * busy));
  const tickets = series(14, () => (next() < busy ? Math.ceil(next() * 6) : 0));
  return {
    name,
    total: wholeMoney(sum(sales)),
    sales: sparkline({
      label: `${name}, sales`,
      labels,
      values: sales,
      format: wholeMoney,
    }),
    orders: sparkline({
      label: `${name}, orders`,
      labels,
      values: orders,
      form: "bar",
      color: "teal",
    }),
    tickets: sparkline({
      label: `${name}, tickets`,
      labels,
      values: tickets,
      form: "cell",
      color: "violet",
    }),
  };
});

export function Example() {
  return (
    <div className="re-example w-full min-w-0 overflow-x-auto max-sm:mask-r-from-90%">
      {/* On a phone the edge fades to show there is more, and the space after the table lets the last column clear it. */}
      <div className="max-sm:min-w-135 max-sm:pr-7">
        <table className="w-full table-fixed text-left text-label">
          <thead className="text-muted-foreground">
            <tr className="border-b border-border">
              <th className="w-1/5 py-2 font-normal">Product</th>
              <th className="w-1/6 py-2 pr-3 text-right font-normal">
                14 days
              </th>
              <th className="px-3 py-2 font-normal">Sales</th>
              <th className="px-3 py-2 font-normal">Orders</th>
              <th className="px-3 py-2 font-normal">Tickets</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.name}
                className="border-b border-border last:border-b-0"
              >
                <th className="py-3 font-normal">{row.name}</th>
                <td className="py-3 pr-3 text-right tabular-nums">
                  {row.total}
                </td>
                <td className="px-3 py-3">
                  <Chart chart={row.sales} />
                </td>
                <td className="px-3 py-3">
                  <Chart chart={row.orders} />
                </td>
                <td className="px-3 py-3">
                  <Chart chart={row.tickets} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
