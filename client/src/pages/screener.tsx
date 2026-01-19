import { useState } from "react";
import {
  Upload,
  FileText,
  Download,
  Loader2,
  X,
  Shield,
  AlertTriangle,
  CheckCircle,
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
import { useToast } from "@/hooks/use-toast";

interface ScreenerResult {
  address: string;
  riskScore: number;
  riskLevel: "low" | "medium" | "high";
  flags: string[];
  txCount: number;
  firstTx: string | null;
  lastTx: string | null;
  contractInteractions: number;
  uniqueTokens: number;
}

interface ScreenerResponse {
  results: ScreenerResult[];
  summary: {
    total: number;
    low: number;
    medium: number;
    high: number;
  };
}

export default function ScreenerPage() {
  const [files, setFiles] = useState<File[]>([]);
  const [singleAddress, setSingleAddress] = useState("");
  const [processing, setProcessing] = useState(false);
  const [results, setResults] = useState<ScreenerResponse | null>(null);
  const { toast } = useToast();

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    setFiles((prev) => [...prev, ...selectedFiles]);
  };

  const handleProcess = async () => {
    if (files.length === 0 && !singleAddress.trim()) {
      toast({
        title: "No input",
        description: "Please upload files or enter an address",
        variant: "destructive",
      });
      return;
    }

    setProcessing(true);
    try {
      const formData = new FormData();
      files.forEach((file) => formData.append("files", file));
      if (singleAddress.trim()) {
        formData.append("address", singleAddress.trim());
      }

      const response = await fetch("/api/screener", {
        method: "POST",
        body: formData,
      });
      if (!response.ok) throw new Error("Failed to screen addresses");

      const data = await response.json();
      setResults(data);
      toast({
        title: "Screening complete",
        description: `Analyzed ${data.summary.total} addresses`,
      });
    } catch (error) {
      toast({
        title: "Screening failed",
        description:
          error instanceof Error ? error.message : "An error occurred",
        variant: "destructive",
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleDownload = () => {
    if (!results) return;
    const csv = [
      "Address,Risk Score,Risk Level,Flags,TX Count,First TX,Last TX,Contract Interactions,Unique Tokens",
      ...results.results.map(
        (r) =>
          `${r.address},${r.riskScore},${r.riskLevel},"${r.flags.join("; ")}",${r.txCount},${r.firstTx || ""},${r.lastTx || ""},${r.contractInteractions},${r.uniqueTokens}`,
      ),
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `wallet-screening-${new Date().toISOString().split("T")[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const getRiskIcon = (level: string) => {
    switch (level) {
      case "high":
        return <AlertTriangle className="w-4 h-4 text-destructive" />;
      case "medium":
        return <Shield className="w-4 h-4 text-yellow-500" />;
      default:
        return <CheckCircle className="w-4 h-4 text-green-500" />;
    }
  };

  const getRiskColor = (level: string) => {
    switch (level) {
      case "high":
        return "text-destructive";
      case "medium":
        return "text-yellow-500";
      default:
        return "text-green-500";
    }
  };

  return (
    <div className="container py-8">
      <div className="text-center mb-8">
        <h1 className="text-2xl font-semibold mb-2">Wallet Screener</h1>
        <p className="text-muted-foreground">
          Screen wallets for bot activity, sybil behavior, and airdrop farming
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-6 mb-8">
        <Card className="p-6 border-dashed">
          <div className="text-center space-y-4">
            <Upload className="w-12 h-12 mx-auto text-muted-foreground" />
            <div>
              <p className="font-medium">Upload address files</p>
              <p className="text-sm text-muted-foreground">
                CSV, TXT, JSON, or Excel
              </p>
            </div>
            <input
              type="file"
              accept=".csv,.txt,.json,.xlsx,.xls"
              onChange={handleFileSelect}
              className="hidden"
              id="file-upload"
              multiple
            />
            <Button
              variant="secondary"
              onClick={() => document.getElementById("file-upload")?.click()}
            >
              <FileText className="w-4 h-4 mr-2" />
              Browse Files
            </Button>
          </div>
        </Card>

        <Card className="p-6">
          <div className="text-center space-y-4">
            <Shield className="w-12 h-12 mx-auto text-muted-foreground" />
            <div>
              <p className="font-medium">Or enter a single address</p>
              <p className="text-sm text-muted-foreground">
                Check one wallet quickly
              </p>
            </div>
            <Input
              placeholder="0x..."
              value={singleAddress}
              onChange={(e) => setSingleAddress(e.target.value)}
              className="font-mono"
            />
          </div>
        </Card>
      </div>

      {files.length > 0 && (
        <div className="mb-8">
          <h3 className="font-medium mb-4">Selected Files ({files.length})</h3>
          <div className="grid gap-2">
            {files.map((file, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between p-3 bg-muted rounded-md"
              >
                <span className="text-sm font-mono">{file.name}</span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setFiles((prev) => prev.filter((_, i) => i !== idx))
                  }
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex justify-center gap-4 mb-8">
        <Button
          onClick={handleProcess}
          disabled={(files.length === 0 && !singleAddress.trim()) || processing}
          size="lg"
        >
          {processing ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Screening...
            </>
          ) : (
            <>
              <Shield className="w-4 h-4 mr-2" />
              Screen Wallets
            </>
          )}
        </Button>
        {results && (
          <Button
            variant="outline"
            size="lg"
            onClick={() => {
              setFiles([]);
              setSingleAddress("");
              setResults(null);
            }}
          >
            <X className="w-4 h-4 mr-2" />
            Clear
          </Button>
        )}
      </div>

      {results && (
        <>
          <div className="grid md:grid-cols-4 gap-6 mb-8">
            <Card>
              <CardHeader>
                <CardDescription>Total Screened</CardDescription>
                <CardTitle className="text-3xl">
                  {results.summary.total}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <CardDescription>Low Risk</CardDescription>
                <CardTitle className="text-3xl text-green-500">
                  {results.summary.low}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <CardDescription>Medium Risk</CardDescription>
                <CardTitle className="text-3xl text-yellow-500">
                  {results.summary.medium}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <CardDescription>High Risk</CardDescription>
                <CardTitle className="text-3xl text-destructive">
                  {results.summary.high}
                </CardTitle>
              </CardHeader>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Screening Results</CardTitle>
                <CardDescription>
                  Detailed analysis of each wallet
                </CardDescription>
              </div>
              <Button onClick={handleDownload}>
                <Download className="w-4 h-4 mr-2" />
                Download CSV
              </Button>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left p-4 text-sm font-medium text-muted-foreground">
                        Address
                      </th>
                      <th className="text-center p-4 text-sm font-medium text-muted-foreground">
                        Risk
                      </th>
                      <th className="text-center p-4 text-sm font-medium text-muted-foreground">
                        Score
                      </th>
                      <th className="text-left p-4 text-sm font-medium text-muted-foreground">
                        Flags
                      </th>
                      <th className="text-right p-4 text-sm font-medium text-muted-foreground">
                        TX Count
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.results.slice(0, 100).map((result, idx) => (
                      <tr key={idx} className="border-b last:border-0">
                        <td className="p-4">
                          <code className="text-sm font-mono bg-muted px-2 py-1 rounded">
                            {result.address.slice(0, 10)}...
                            {result.address.slice(-8)}
                          </code>
                        </td>
                        <td className="p-4 text-center">
                          <div className="flex items-center justify-center gap-1">
                            {getRiskIcon(result.riskLevel)}
                            <span
                              className={`text-sm font-medium capitalize ${getRiskColor(result.riskLevel)}`}
                            >
                              {result.riskLevel}
                            </span>
                          </div>
                        </td>
                        <td className="p-4 text-center font-medium">
                          {result.riskScore}
                        </td>
                        <td className="p-4">
                          <div className="flex flex-wrap gap-1">
                            {result.flags.map((flag, i) => (
                              <span
                                key={i}
                                className="text-xs bg-muted px-2 py-0.5 rounded"
                              >
                                {flag}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="p-4 text-right">
                          {result.txCount.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
