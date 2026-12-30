import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { IconArrowLeft } from "@tabler/icons-react";
import { onSyncEvent, listWallets, selectWallet, getTransactions, getBalance, type Tx, type Balance } from "@/lib/ipc";
import { BalanceChart, type Denom } from "@/components/dashboard/BalanceChart";
import { Segmented } from "@/components/app/segmented";
import { usePriceData } from "@/hooks/use-price-data";
import { balanceHistory, filterRange, fiatSeries, type ChartRange, formatZec, formatUsd, totalConfirmed } from "@/lib/format";

const RANGES: { value: ChartRange; label: string }[] = [
  { value: "all", label: "All" },
  { value: "year", label: "1Y" },
  { value: "month", label: "1M" },
  { value: "week", label: "1W" },
  { value: "day", label: "1D" },
];

type WalletRow = { id: string; label: string; zec: string; zat: bigint };

export function AggregatePage() {
  const navigate = useNavigate();
  const [progress, setProgress] = useState<{ synced: number; total: number } | null>(null);
  const [done, setDone] = useState(false);
  const [txs, setTxs] = useState<Tx[]>([]);
  const [rows, setRows] = useState<WalletRow[]>([]);
  const [range, setRange] = useState<ChartRange>("all");
  const [denom, setDenom] = useState<Denom>("zec");
  const [refreshKey, setRefreshKey] = useState(0);
  const price = usePriceData(true);

  useEffect(() => {
    const unlisten = onSyncEvent((ev) => {
      if (ev.event === "aggregateProgress") {
        setProgress({ synced: ev.synced, total: ev.total });
        if (ev.synced === ev.total && ev.total > 0) setDone(true);
      }
    });
    return () => { unlisten.then((fn) => fn()); };
  }, []);

  useEffect(() => {
    if (!done) return;
    (async () => {
      const wallets = await listWallets();
      const allTxs: Tx[] = [];
      const result: WalletRow[] = [];
      for (const w of wallets) {
        try {
          const state = await selectWallet(w.id);
          if (!state) continue;
          // Small delay to let the wallet settle.
          await new Promise((r) => setTimeout(r, 200));
          const t = await getTransactions();
          if (t) allTxs.push(...t);
          const b = await getBalance();
          const zat = totalConfirmed(b) ?? 0n;
          result.push({ id: w.id, label: w.label, zec: formatZec(zat), zat });
        } catch (e) {
          console.warn("wallet failed:", w.id, e);
        }
      }
      setTxs(allTxs);
      setRows(result);
    })();
  }, [done, refreshKey]);

  const sumZat = rows.reduce((acc, r) => acc + r.zat, 0n);
  const balance: Balance = { orchard: { confirmed: sumZat.toString(), total: sumZat.toString() } };
  const points = useMemo(() => balanceHistory(txs, balance), [txs, sumZat]);
  const spotUsd = price.spot?.usdPerZec ?? null;
  const fiatPoints = useMemo(
    () => denom === "usd" ? fiatSeries(points, price.history, spotUsd, range, Date.now()) : [],
    [denom, points, price.history, spotUsd, range]
  );
  const showUsd = denom === "usd" && fiatPoints.length >= 2;
  const series = showUsd ? fiatPoints : filterRange(points, range);
  const usdTotal = spotUsd !== null ? (Number(sumZat) / 1e8) * spotUsd : null;

  if (!progress) {
    return <div className="flex h-full items-center justify-center text-white/50">Starting sync...</div>;
  }

  if (!done) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4">
        <div className="text-lg text-white">Syncing wallets: {progress.synced}/{progress.total}</div>
        <div className="h-2 w-64 overflow-hidden rounded-full bg-white/10">
          <div className="h-full bg-brand transition-all" style={{ width: `${(progress.synced / progress.total) * 100}%` }} />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex h-full w-full max-w-6xl flex-col gap-6 p-6">
      <div className="flex items-center gap-4">
        <button type="button" onClick={() => navigate({ to: "/dashboard" })} className="flex items-center gap-2 text-sm text-white/60 hover:text-white">
          <IconArrowLeft className="size-4" />
          Back
        </button>
        <span className="text-lg text-white">All {progress.total} wallets</span>
        <button
          type="button"
          onClick={() => setRefreshKey((k) => k + 1)}
          className="ml-auto rounded-lg border border-white/10 px-3 py-1.5 text-sm text-white/60 hover:bg-white/5 hover:text-white"
        >
          Refresh
        </button>
      </div>

      <section className="rounded-2xl border border-border bg-card p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-3">
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Total Balance</span>
            {showUsd ? (
              <span className="font-heading text-5xl font-bold leading-none tabular-nums">
                {usdTotal === null ? "…" : formatUsd(usdTotal)} <span className="text-2xl font-normal text-muted-foreground">USD</span>
              </span>
            ) : (
              <span className="font-heading text-5xl font-bold leading-none tabular-nums">
                {formatZec(sumZat)} <span className="text-2xl font-normal text-muted-foreground">ZEC</span>
              </span>
            )}
          </div>
          <div className="flex shrink-0 flex-col items-end gap-3">
            <div className="w-32">
              <Segmented tone="neutral" value={denom} onChange={(v) => setDenom(v as Denom)} options={[{ value: "zec", label: "ZEC" }, { value: "usd", label: "USD" }]} />
            </div>
          </div>
        </div>

        <hr className="my-6 border-border" />

        <div className="flex items-center justify-between gap-4">
          <h2 className="font-heading text-base font-semibold">Balance over time</h2>
          <div className="w-80">
            <Segmented tone="neutral" value={range} onChange={(v) => setRange(v as ChartRange)} options={RANGES} />
          </div>
        </div>

        <div className="mt-4 h-96">
          {series.length >= 2 ? (
            <BalanceChart points={series} freshKeys={new Set()} denom={showUsd ? "usd" : "zec"} />
          ) : (
            <div className="flex h-full items-center justify-center text-white/50">No data</div>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card p-6">
        <h3 className="mb-4 text-sm font-medium text-white/70">Wallet breakdown</h3>
        <div className="flex flex-col gap-2 text-sm">
          {rows.map((r) => (
            <div key={r.id} className="flex justify-between text-white/60">
              <span>{r.label}</span>
              <span className="tabular-nums">{r.zec} ZEC</span>
            </div>
          ))}
          <div className="mt-2 flex justify-between border-t border-white/10 pt-2 font-medium text-white">
            <span>Total</span>
            <span className="tabular-nums">{formatZec(sumZat)} ZEC</span>
          </div>
        </div>
      </section>
    </div>
  );
}
