import { useEffect } from "react";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { getWalletState, listWallets } from "@/lib/ipc";

export function StartGate() {
  const navigate = useNavigate();
  const router = useRouter();
  useEffect(() => {
    let active = true;
    Promise.all([getWalletState(), listWallets()])
      .then(([state, wallets]) => {
        if (!active) return;
        if (router.state.location.pathname !== "/") return;
        if (wallets.length === 0) {
          navigate({ to: "/onboarding", replace: true });
        } else if (!state.exists) {
          navigate({ to: "/wallets", replace: true });
        } else if (state.locked) {
          navigate({ to: "/unlock", replace: true });
        } else {
          navigate({ to: "/dashboard", replace: true });
        }
      })
      .catch(() => {
        if (active) navigate({ to: "/onboarding", replace: true });
      });
    return () => {
      active = false;
    };
  }, [navigate, router]);

  return <div className="fixed inset-0 z-50 bg-ink" />;
}
