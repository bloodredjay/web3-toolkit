import { useState } from "react";
import { Upload, FileText, Download, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";

export default function MergePage() {
  const [files, setFiles] = useState<File[]>([]);
  const [processing, setProcessing] = useState(false);
  const [results, setResults] = useState<{
    result: string[];
    totalAddresses: number;
    uniqueAddresses: number;
  } | null>(null);
  const { toast } = useToast();

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    setFiles((prev) => [...prev, ...selectedFiles]);
  };

  const handleProcess = async () => {
    if (files.length < 2) {
      toast({
        title: "Need more files",
        description: "Please upload at least 2 files to merge",
        variant: "destructive",
      });
      return;
    }

    setProcessing(true);
    try {
      const formData = new FormData();
      files.forEach((file) => formData.append("files", file));

      const response = await fetch("/api/merge", {
        method: "POST",
        body: formData,
      });
      if (!response.ok) throw new Error("Failed to merge");

      const data = await response.json();
      setResults(data);
      toast({
        title: "Merge complete",
        description: `${data.uniqueAddresses} unique addresses from ${data.totalAddresses} total`,
      });
    } catch (error) {
      toast({
        title: "Merge failed",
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
    const csv = results.result.join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `merged-addresses-${new Date().toISOString().split("T")[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="container py-8">
      <div className="text-center mb-8">
        <h1 className="text-2xl font-semibold mb-2">Merge Address Lists</h1>
        <p className="text-muted-foreground">
          Combine and deduplicate addresses from multiple files
        </p>
      </div>

      <Card className="mb-8 p-6 border-dashed">
        <div className="text-center space-y-4">
          <Upload className="w-12 h-12 mx-auto text-muted-foreground" />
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
            Add Files
          </Button>
        </div>
      </Card>

      {files.length > 0 && (
        <div className="mb-8">
          <h3 className="font-medium mb-4">Files to Merge ({files.length})</h3>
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
          disabled={files.length < 2 || processing}
          size="lg"
        >
          {processing ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Merging...
            </>
          ) : (
            "Merge Files"
          )}
        </Button>
      </div>

      {results && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Merged Addresses</CardTitle>
              <CardDescription>
                {results.uniqueAddresses} unique addresses (removed{" "}
                {results.totalAddresses - results.uniqueAddresses} duplicates)
              </CardDescription>
            </div>
            <Button onClick={handleDownload}>
              <Download className="w-4 h-4 mr-2" />
              Download
            </Button>
          </CardHeader>
          <CardContent>
            <div className="max-h-96 overflow-y-auto space-y-1">
              {results.result.slice(0, 100).map((addr, idx) => (
                <div
                  key={idx}
                  className="text-sm font-mono p-2 bg-muted rounded"
                >
                  {addr}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
