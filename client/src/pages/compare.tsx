import { useState, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Upload,
  FileText,
  Check,
  X,
  Download,
  Loader2,
  Search,
  Database,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import type { ComparisonResult, Collection } from "@shared/schema";

interface CollectionWithCount extends Collection {
  addressCount: number;
}

export default function ComparePage() {
  const [mintedFile, setMintedFile] = useState<File | null>(null);
  const [eligibleFile, setEligibleFile] = useState<File | null>(null);
  const [processing, setProcessing] = useState(false);
  const [results, setResults] = useState<ComparisonResult | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [useCollection, setUseCollection] = useState(false);
  const [selectedCollectionId, setSelectedCollectionId] = useState<string>("");
  const { toast } = useToast();

  const { data: collections = [] } = useQuery<CollectionWithCount[]>({
    queryKey: ["/api/collections"],
  });

  const selectedCollection = collections.find(
    (c) => c.id.toString() === selectedCollectionId,
  );

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>, type: "minted" | "eligible") => {
      const file = e.target.files?.[0];
      if (file) {
        if (type === "minted") setMintedFile(file);
        else setEligibleFile(file);
      }
    },
    [],
  );

  const handleProcess = async () => {
    if (useCollection) {
      if (!selectedCollectionId || !eligibleFile) {
        toast({
          title: "Missing inputs",
          description: "Please select a collection and upload an eligible file",
          variant: "destructive",
        });
        return;
      }
    } else {
      if (!mintedFile || !eligibleFile) {
        toast({
          title: "Missing files",
          description: "Please upload both files to continue",
          variant: "destructive",
        });
        return;
      }
    }

    setProcessing(true);
    try {
      const formData = new FormData();
      if (useCollection) {
        formData.append("eligible", eligibleFile!);
        formData.append("collectionId", selectedCollectionId);
      } else {
        formData.append("minted", mintedFile!);
        formData.append("eligible", eligibleFile!);
      }

      const response = await fetch(
        useCollection ? "/api/compare-collection" : "/api/compare",
        {
          method: "POST",
          body: formData,
        },
      );

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to process");
      }

      const data = await response.json();
      setResults(data);
      toast({
        title: "Processing complete",
        description: `Found ${data.stats.remaining} addresses eligible to mint`,
      });
    } catch (error) {
      toast({
        title: "Processing failed",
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

    const csvContent = [
      "Wallet Address,Username,Points,Rank",
      ...results.notMinted.map(
        (addr) =>
          `${addr.address},${addr.username || ""},${addr.points || ""},${addr.rank || ""}`,
      ),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `eligible-not-minted-${new Date().toISOString().split("T")[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleClear = () => {
    setMintedFile(null);
    setEligibleFile(null);
    setResults(null);
    setSearchQuery("");
    setSelectedCollectionId("");
  };

  const canProcess = useCollection
    ? !!selectedCollectionId && !!eligibleFile
    : !!mintedFile && !!eligibleFile;
  const filteredResults =
    results?.notMinted.filter(
      (addr) =>
        addr.address.toLowerCase().includes(searchQuery.toLowerCase()) ||
        addr.username?.toLowerCase().includes(searchQuery.toLowerCase()),
    ) || [];

  return (
    <div className="container py-8">
      <div className="text-center mb-8">
        <h1 className="text-2xl font-semibold mb-2">
          Wallet Address Comparison
        </h1>
        <p className="text-muted-foreground">
          Compare wallet addresses to identify eligible addresses that haven't
          minted
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-6 mb-8">
        <div>
          <div className="flex items-center justify-between mb-4">
            <label className="text-sm font-medium uppercase tracking-wide">
              Already Minted
            </label>
            {collections.length > 0 && (
              <div className="flex gap-2">
                <Button
                  variant={!useCollection ? "default" : "ghost"}
                  size="sm"
                  onClick={() => {
                    setUseCollection(false);
                    setSelectedCollectionId("");
                  }}
                >
                  <FileText className="w-4 h-4 mr-1" />
                  File
                </Button>
                <Button
                  variant={useCollection ? "default" : "ghost"}
                  size="sm"
                  onClick={() => {
                    setUseCollection(true);
                    setMintedFile(null);
                  }}
                >
                  <Database className="w-4 h-4 mr-1" />
                  Collection
                </Button>
              </div>
            )}
          </div>

          {useCollection ? (
            <Card className="p-6">
              {selectedCollection ? (
                <div className="text-center space-y-4">
                  <Database className="w-8 h-8 mx-auto text-primary" />
                  <div>
                    <p className="font-medium">{selectedCollection.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {selectedCollection.addressCount.toLocaleString()}{" "}
                      addresses
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setSelectedCollectionId("")}
                  >
                    <X className="w-4 h-4 mr-2" />
                    Change
                  </Button>
                </div>
              ) : (
                <div className="text-center space-y-4">
                  <Database className="w-8 h-8 mx-auto text-muted-foreground" />
                  <Select
                    value={selectedCollectionId}
                    onValueChange={setSelectedCollectionId}
                  >
                    <SelectTrigger className="w-full max-w-xs mx-auto">
                      <SelectValue placeholder="Choose collection..." />
                    </SelectTrigger>
                    <SelectContent>
                      {collections.map((c) => (
                        <SelectItem key={c.id} value={c.id.toString()}>
                          {c.name} ({c.addressCount.toLocaleString()})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </Card>
          ) : (
            <Card
              className={`p-6 border-dashed ${mintedFile ? "border-primary/50" : ""}`}
            >
              {mintedFile ? (
                <div className="text-center space-y-4">
                  <Check className="w-8 h-8 mx-auto text-primary" />
                  <div>
                    <p className="font-medium">{mintedFile.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {(mintedFile.size / 1024).toFixed(1)} KB
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setMintedFile(null)}
                  >
                    <X className="w-4 h-4 mr-2" />
                    Remove
                  </Button>
                </div>
              ) : (
                <div className="text-center space-y-4">
                  <Upload className="w-8 h-8 mx-auto text-muted-foreground" />
                  <p className="text-muted-foreground">
                    Drop file here or click to browse
                  </p>
                  <input
                    type="file"
                    accept=".csv,.txt,.json,.xlsx,.xls"
                    onChange={(e) => handleFileSelect(e, "minted")}
                    className="hidden"
                    id="minted-upload"
                  />
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      document.getElementById("minted-upload")?.click()
                    }
                  >
                    <FileText className="w-4 h-4 mr-2" />
                    Browse Files
                  </Button>
                </div>
              )}
            </Card>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium uppercase tracking-wide mb-4">
            Eligible to Mint
          </label>
          <Card
            className={`p-6 border-dashed ${eligibleFile ? "border-primary/50" : ""}`}
          >
            {eligibleFile ? (
              <div className="text-center space-y-4">
                <Check className="w-8 h-8 mx-auto text-primary" />
                <div>
                  <p className="font-medium">{eligibleFile.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {(eligibleFile.size / 1024).toFixed(1)} KB
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setEligibleFile(null)}
                >
                  <X className="w-4 h-4 mr-2" />
                  Remove
                </Button>
              </div>
            ) : (
              <div className="text-center space-y-4">
                <Upload className="w-8 h-8 mx-auto text-muted-foreground" />
                <p className="text-muted-foreground">
                  Drop file here or click to browse
                </p>
                <input
                  type="file"
                  accept=".csv,.txt,.json,.xlsx,.xls"
                  onChange={(e) => handleFileSelect(e, "eligible")}
                  className="hidden"
                  id="eligible-upload"
                />
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    document.getElementById("eligible-upload")?.click()
                  }
                >
                  <FileText className="w-4 h-4 mr-2" />
                  Browse Files
                </Button>
              </div>
            )}
          </Card>
        </div>
      </div>

      <div className="flex justify-center gap-4 mb-8">
        <Button
          onClick={handleProcess}
          disabled={!canProcess || processing}
          size="lg"
          className="min-w-48"
        >
          {processing ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Processing...
            </>
          ) : (
            "Compare Addresses"
          )}
        </Button>
        {results && (
          <Button variant="outline" size="lg" onClick={handleClear}>
            <X className="w-4 h-4 mr-2" />
            Clear All
          </Button>
        )}
      </div>

      {results && (
        <>
          <div className="grid md:grid-cols-3 gap-6 mb-8">
            <Card>
              <CardHeader>
                <CardDescription>Total Eligible</CardDescription>
                <CardTitle className="text-3xl">
                  {results.stats.totalEligible.toLocaleString()}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <CardDescription>Already Minted</CardDescription>
                <CardTitle className="text-3xl">
                  {results.stats.totalMinted.toLocaleString()}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <CardDescription>Remaining to Mint</CardDescription>
                <CardTitle className="text-3xl text-primary">
                  {results.stats.remaining.toLocaleString()}
                </CardTitle>
              </CardHeader>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <CardTitle>Eligible Addresses (Not Minted)</CardTitle>
                  <CardDescription>
                    {filteredResults.length} of {results.notMinted.length}{" "}
                    addresses
                  </CardDescription>
                </div>
                <div className="flex gap-2">
                  <div className="relative flex-1 sm:min-w-64">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      placeholder="Search addresses..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                  <Button onClick={handleDownload}>
                    <Download className="w-4 h-4 mr-2" />
                    Download CSV
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {filteredResults.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left p-4 text-sm font-medium text-muted-foreground">
                          Rank
                        </th>
                        <th className="text-left p-4 text-sm font-medium text-muted-foreground">
                          Wallet Address
                        </th>
                        <th className="text-left p-4 text-sm font-medium text-muted-foreground">
                          Username
                        </th>
                        <th className="text-right p-4 text-sm font-medium text-muted-foreground">
                          Points
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredResults.slice(0, 100).map((addr, idx) => (
                        <tr
                          key={`${addr.address}-${idx}`}
                          className="border-b last:border-0 hover-elevate"
                        >
                          <td className="p-4 text-sm text-muted-foreground">
                            #{addr.rank || idx + 1}
                          </td>
                          <td className="p-4">
                            <code className="text-sm font-mono bg-muted px-2 py-1 rounded">
                              {addr.address}
                            </code>
                          </td>
                          <td className="p-4 text-sm">
                            {addr.username || (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </td>
                          <td className="p-4 text-sm text-right font-medium">
                            {addr.points?.toLocaleString() || (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center py-12">
                  <p className="text-muted-foreground">
                    No addresses match your search
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
