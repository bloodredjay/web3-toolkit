import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Trash2,
  RefreshCw,
  Loader2,
  Wallet,
  ExternalLink,
  Clock,
  CheckCircle,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import type { SafeWallet, SafeBalance, SafePendingTx } from "@shared/schema";

interface SafeWalletWithDetails extends SafeWallet {
  balances: SafeBalance[];
  pendingTxs: SafePendingTx[];
}

export default function SafeWalletsPage() {
  const [newAddress, setNewAddress] = useState("");
  const [newName, setNewName] = useState("");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: wallets = [], isLoading } = useQuery<SafeWalletWithDetails[]>({
    queryKey: ["/api/safe-wallets"],
  });

  const addMutation = useMutation({
    mutationFn: async (data: { address: string; name?: string }) => {
      const res = await fetch("/api/safe-wallets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to add wallet");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/safe-wallets"] });
      setNewAddress("");
      setNewName("");
      toast({ title: "Wallet added" });
    },
    onError: (err) => {
      toast({
        title: "Failed to add",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/safe-wallets/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/safe-wallets"] });
      toast({ title: "Wallet removed" });
    },
  });

  const syncMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/safe-wallets/${id}/sync`, {
        method: "POST",
      });
      if (!res.ok) throw new Error("Failed to sync");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/safe-wallets"] });
      toast({ title: "Wallet synced" });
    },
  });

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAddress.trim()) return;
    addMutation.mutate({
      address: newAddress.trim(),
      name: newName.trim() || undefined,
    });
  };

  const formatBalance = (balance: string, decimals: number) => {
    const value = parseFloat(balance) / Math.pow(10, decimals);
    return value.toLocaleString(undefined, { maximumFractionDigits: 4 });
  };

  if (isLoading) {
    return (
      <div className="container py-8 flex justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="container py-8">
      <div className="text-center mb-8">
        <h1 className="text-2xl font-semibold mb-2">Safe Wallets</h1>
        <p className="text-muted-foreground">
          Monitor Gnosis Safe multisig wallets
        </p>
      </div>

      <Card className="mb-8">
        <CardHeader>
          <CardTitle>Add Safe Wallet</CardTitle>
          <CardDescription>
            Track a new Gnosis Safe multisig wallet
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleAdd}
            className="flex flex-col sm:flex-row gap-4"
          >
            <div className="flex-1">
              <Label htmlFor="address" className="sr-only">
                Safe Address
              </Label>
              <Input
                id="address"
                placeholder="0x... (Safe address)"
                value={newAddress}
                onChange={(e) => setNewAddress(e.target.value)}
                className="font-mono"
                required
              />
            </div>
            <div className="sm:w-48">
              <Label htmlFor="name" className="sr-only">
                Name
              </Label>
              <Input
                id="name"
                placeholder="Name (optional)"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={addMutation.isPending}>
              <Plus className="w-4 h-4 mr-2" />
              Add
            </Button>
          </form>
        </CardContent>
      </Card>

      {wallets.length === 0 ? (
        <Card className="p-12 text-center">
          <Wallet className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
          <p className="text-muted-foreground">
            No Safe wallets tracked yet. Add one above to get started.
          </p>
        </Card>
      ) : (
        <div className="grid gap-4">
          {wallets.map((wallet) => (
            <Card key={wallet.id}>
              <CardHeader className="flex flex-row items-start justify-between space-y-0">
                <div
                  className="cursor-pointer flex-1"
                  onClick={() =>
                    setExpandedId(expandedId === wallet.id ? null : wallet.id)
                  }
                >
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Wallet className="w-5 h-5" />
                    {wallet.name || `Safe ${wallet.address.slice(0, 8)}...`}
                  </CardTitle>
                  <CardDescription className="font-mono text-xs mt-1">
                    {wallet.address}
                    <a
                      href={`https://app.safe.global/home?safe=eth:${wallet.address}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ml-2 inline-flex items-center text-primary hover:underline"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </CardDescription>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => syncMutation.mutate(wallet.id)}
                    disabled={syncMutation.isPending}
                  >
                    <RefreshCw
                      className={`w-4 h-4 ${syncMutation.isPending ? "animate-spin" : ""}`}
                    />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => deleteMutation.mutate(wallet.id)}
                    disabled={deleteMutation.isPending}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </CardHeader>

              {expandedId === wallet.id && (
                <CardContent className="border-t pt-4 space-y-6">
                  <div>
                    <h4 className="font-medium mb-3 flex items-center gap-2">
                      <CheckCircle className="w-4 h-4" />
                      Balances
                    </h4>
                    {wallet.balances.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        No balances found
                      </p>
                    ) : (
                      <div className="grid gap-2">
                        {wallet.balances.map((balance, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between p-3 bg-muted rounded-md"
                          >
                            <span className="font-medium">
                              {balance.tokenSymbol || "ETH"}
                            </span>
                            <span className="font-mono">
                              {formatBalance(
                                balance.balance,
                                balance.tokenDecimals || 18,
                              )}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <h4 className="font-medium mb-3 flex items-center gap-2">
                      <Clock className="w-4 h-4" />
                      Pending Transactions ({wallet.pendingTxs.length})
                    </h4>
                    {wallet.pendingTxs.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        No pending transactions
                      </p>
                    ) : (
                      <div className="grid gap-2">
                        {wallet.pendingTxs.map((tx, idx) => (
                          <div key={idx} className="p-3 bg-muted rounded-md">
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-sm font-mono">
                                {tx.safeTxHash.slice(0, 16)}...
                              </span>
                              <span className="text-xs bg-yellow-500/10 text-yellow-600 px-2 py-0.5 rounded">
                                {tx.confirmations}/{tx.confirmationsRequired}{" "}
                                confirmations
                              </span>
                            </div>
                            {tx.to && (
                              <p className="text-xs text-muted-foreground">
                                To: {tx.to.slice(0, 20)}...
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {wallet.lastSyncedAt && (
                    <p className="text-xs text-muted-foreground">
                      Last synced:{" "}
                      {new Date(wallet.lastSyncedAt).toLocaleString()}
                    </p>
                  )}
                </CardContent>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
