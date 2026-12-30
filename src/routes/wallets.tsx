import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { IconLock, IconLockOpen, IconPlus } from "@tabler/icons-react";
import { listWallets, selectWallet, syncAllWallets, type WalletSummary } from "@/lib/ipc";

export function Wallets() {
  const navigate = useNavigate();
  const [wallets, setWallets] = useState<WalletSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listWallets()
      .then(setWallets)
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

  async function pick(id: string) {
    try {
      const state = await selectWallet(id);
      if (state.locked) {
        navigate({ to: "/unlock", replace: true });
      } else {
        navigate({ to: "/dashboard", replace: true });
      }
    } catch (e) {
      setError(String(e));
    }
  }

  if (loading) {
    return <div className="fixed inset-0 bg-ink" />;
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col gap-6 px-6 py-16">
      <h1 className="text-2xl font-semibold text-white">Your wallets</h1>
      <p className="text-sm text-white/50">
        Select a wallet to open. Encrypted wallets will ask for the passphrase.
      </p>

      {error && (
        <div className="rounded-lg bg-red-500/10 px-4 py-3 text-sm text-red-400">
          {error}
        </div>
      )}

      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={async () => {
            await syncAllWallets();
            navigate({ to: "/aggregate", replace: true });
          }}
          className="flex items-center gap-4 rounded-xl bg-brand/20 px-4 py-3 text-left transition-colors hover:bg-brand/30"
        >
          <span className="flex size-10 items-center justify-center rounded-full bg-brand/30">
            <span className="text-lg">∑</span>
          </span>
          <span className="flex flex-1 flex-col">
            <span className="font-medium text-white">All wallets</span>
            <span className="text-xs text-white/50">Combined balance over time</span>
          </span>
        </button>
        {wallets.map((w) => (
          <button
            key={w.id}
            type="button"
            onClick={() => pick(w.id)}
            className="flex items-center gap-4 rounded-xl bg-white/5 px-4 py-3 text-left transition-colors hover:bg-white/10"
          >
            <span className="flex size-10 items-center justify-center rounded-full bg-white/10">
              {w.encrypted ? (
                <IconLock className="size-5 text-white/70" />
              ) : (
                <IconLockOpen className="size-5 text-white/40" />
              )}
            </span>
            <span className="flex flex-1 flex-col">
              <span className="font-medium text-white">{w.label}</span>
              <span className="text-xs text-white/40">
                {w.network} · {w.encrypted ? "encrypted" : "plaintext"}
              </span>
            </span>
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={() => navigate({ to: "/onboarding" })}
        className="mt-4 flex items-center justify-center gap-2 rounded-full bg-white/10 px-4 py-3 text-sm font-medium text-white/80 transition-colors hover:bg-white/15"
      >
        <IconPlus className="size-4" />
        Import new wallet
      </button>
    </div>
  );
}
