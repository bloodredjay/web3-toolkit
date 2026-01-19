import { useQuery } from "@tanstack/react-query";
import { Download, Loader2, Clock, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { Comparison } from "@shared/schema";

export default function HistoryPage() {
  const { data: history = [], isLoading } = useQuery<Comparison[]>({
    queryKey: ["/api/comparisons"],
  });

  const handleDownload = (comparison: Comparison) => {
    const addresses = comparison.notMintedAddresses as string[];
    const csv = addresses.join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `comparison-${comparison.id}-${new Date(comparison.createdAt).toISOString().split("T")[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const formatDate = (date: Date | string) => {
    return new Date(date).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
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
        <h1 className="text-2xl font-semibold mb-2">Comparison History</h1>
        <p className="text-muted-foreground">
          View and download previous comparison results
        </p>
      </div>

      {history.length === 0 ? (
        <Card className="p-12 text-center">
          <Clock className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
          <p className="text-muted-foreground">
            No comparison history yet. Run a comparison to see results here.
          </p>
        </Card>
      ) : (
        <div className="grid gap-4">
          {history.map((comparison) => {
            const notMinted = (comparison.notMintedAddresses as string[]) || [];
            return (
              <Card key={comparison.id}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0">
                  <div>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <FileText className="w-5 h-5" />
                      Comparison #{comparison.id}
                    </CardTitle>
                    <CardDescription>
                      {formatDate(comparison.createdAt)}
                    </CardDescription>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDownload(comparison)}
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Download
                  </Button>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-3 gap-4 text-center">
                    <div>
                      <p className="text-2xl font-semibold">
                        {comparison.totalEligible.toLocaleString()}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        Total Eligible
                      </p>
                    </div>
                    <div>
                      <p className="text-2xl font-semibold">
                        {comparison.totalMinted.toLocaleString()}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        Already Minted
                      </p>
                    </div>
                    <div>
                      <p className="text-2xl font-semibold text-primary">
                        {notMinted.length.toLocaleString()}
                      </p>
                      <p className="text-sm text-muted-foreground">Remaining</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
