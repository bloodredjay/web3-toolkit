import { useState } from "react";
import {
  Upload,
  FileText,
  Download,
  Loader2,
  X,
  Copy,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";

interface DuplicateResult {
  duplicates: Array<{ address: string; count: number; sources: string[] }>;
  unique: string[];
  totalAddresses: number;
  duplicateCount: number;
}

export default function DuplicateCheckerPage() {
  const [files, setFiles] = useState<File[]>([]);
  const [processing, setProcessing] = useState(false);
  const [results, setResults] = useState<DuplicateResult | null>(null);
  const { toast } = useToast();

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    setFiles((prev) => [...prev, ...selectedFiles]);
  };

  const handleProcess = async () => {
    if (files.length === 0) {
      toast({
        title: "No files",
        description: "Please upload at least one file",
        variant: "destructive",
      });
      return;
    }

    setProcessing(true);
    try {
      const formData = new FormData();
      files.forEach((file) => formData.append("files", file));

      const response = await fetch("/api/duplicates", {
        method: "POST",
        body: formData,
      });
      if (!response.ok) throw new Error("Failed to check duplicates");

      const data = await response.json();
      setResults(data);
      toast({
        title: "Check complete",
        description: `Found ${data.duplicateCount} duplicates in ${data.totalAddresses} addresses`,
      });
    } catch (error) {
      toast({
        title: "Check failed",
        description:
          error instanceof Error ? error.message : "An error occurred",
        variant: "destructive",
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleDownloadUnique = () => {
    if (!results) return;
    const csv = results.unique.join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `unique-addresses-${new Date().toISOString().split("T")[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadDuplicates = () => {
    if (!results) return;
    const csv = [
      "Address,Count,Sources",
      ...results.duplicates
        .map((d) => `${d.address},${d.count},"${d.sources.join("; ")}"`)
        .join("\n"),
    ];
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `duplicate-addresses-${new Date().toISOString().split("T")[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="container py-8">
      <div className="text-center mb-8">
        <h1 className="text-2xl font-semibold mb-2">Duplicate Checker</h1>
        <p className="text-muted-foreground">
          Find duplicate addresses across multiple files
        </p>
      </div>

      <Card className="mb-8 p-6 border-dashed">
        <div className="text-center space-y-4">
          <Copy className="w-12 h-12 mx-auto text-muted-foreground" />
          <div>
            <p className="font-medium">Drop files here or click to browse</p>
            <p className="text-sm text-muted-foreground">
              CSV, TXT, JSON, or Excel files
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
          disabled={files.length === 0 || processing}
          size="lg"
        >
          {processing ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Checking...
            </>
          ) : (
            "Check for Duplicates"
          )}
        </Button>
        {results && (
          <Button
            variant="outline"
            size="lg"
            onClick={() => {
              setFiles([]);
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
          <div className="grid md:grid-cols-3 gap-6 mb-8">
            <Card>
              <CardHeader>
                <CardDescription>Total Addresses</CardDescription>
                <CardTitle className="text-3xl">
                  {results.totalAddresses.toLocaleString()}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <CardDescription>Unique Addresses</CardDescription>
                <CardTitle className="text-3xl text-primary">
                  {results.unique.length.toLocaleString()}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader>
                <CardDescription>Duplicates Found</CardDescription>
                <CardTitle className="text-3xl text-destructive">
                  {results.duplicateCount.toLocaleString()}
                </CardTitle>
              </CardHeader>
            </Card>
          </div>

          <div className="flex gap-4 mb-8">
            <Button onClick={handleDownloadUnique}>
              <Download className="w-4 h-4 mr-2" />
              Download Unique ({results.unique.length})
            </Button>
            <Button variant="outline" onClick={handleDownloadDuplicates}>
              <Download className="w-4 h-4 mr-2" />
              Download Duplicates ({results.duplicates.length})
            </Button>
          </div>

          {results.duplicates.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Duplicate Addresses</CardTitle>
                <CardDescription>
                  Addresses that appear in multiple files
                </CardDescription>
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
                          Count
                        </th>
                        <th className="text-left p-4 text-sm font-medium text-muted-foreground">
                          Sources
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {results.duplicates.slice(0, 50).map((dup, idx) => (
                        <tr key={idx} className="border-b last:border-0">
                          <td className="p-4">
                            <code className="text-sm font-mono bg-muted px-2 py-1 rounded">
                              {dup.address}
                            </code>
                          </td>
                          <td className="p-4 text-center font-medium">
                            {dup.count}
                          </td>
                          <td className="p-4 text-sm text-muted-foreground">
                            {dup.sources.join(", ")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
