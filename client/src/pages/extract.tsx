import { useState } from "react";
import { Upload, FileText, Download, Loader2, X, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";

export default function ExtractPage() {
  const [files, setFiles] = useState<File[]>([]);
  const [processing, setProcessing] = useState(false);
  const [results, setResults] = useState<{
    addresses: string[];
    totalFound: number;
    filesProcessed: number;
  } | null>(null);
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

      const response = await fetch("/api/extract", {
        method: "POST",
        body: formData,
      });
      if (!response.ok) throw new Error("Failed to extract");

      const data = await response.json();
      setResults(data);
      toast({
        title: "Extraction complete",
        description: `Found ${data.totalFound} unique addresses`,
      });
    } catch (error) {
      toast({
        title: "Extraction failed",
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
    const csv = results.addresses.join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `extracted-addresses-${new Date().toISOString().split("T")[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="container py-8">
      <div className="text-center mb-8">
        <h1 className="text-2xl font-semibold mb-2">Address Extraction</h1>
        <p className="text-muted-foreground">
          Extract EVM addresses from any files
        </p>
      </div>

      <Card className="mb-8 p-6 border-dashed">
        <div className="text-center space-y-4">
          <Upload className="w-12 h-12 mx-auto text-muted-foreground" />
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
              Extracting...
            </>
          ) : (
            "Extract Addresses"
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
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Extracted Addresses</CardTitle>
              <CardDescription>
                {results.totalFound} unique addresses found from{" "}
                {results.filesProcessed} files
              </CardDescription>
            </div>
            <Button onClick={handleDownload}>
              <Download className="w-4 h-4 mr-2" />
              Download CSV
            </Button>
          </CardHeader>
          <CardContent>
            <div className="max-h-96 overflow-y-auto space-y-1">
              {results.addresses.slice(0, 100).map((addr, idx) => (
                <div
                  key={idx}
                  className="text-sm font-mono p-2 bg-muted rounded"
                >
                  {addr}
                </div>
              ))}
              {results.addresses.length > 100 && (
                <p className="text-sm text-muted-foreground text-center py-4">
                  ... and {results.addresses.length - 100} more addresses
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
