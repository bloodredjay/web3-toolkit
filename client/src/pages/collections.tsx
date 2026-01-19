import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  Trash2,
  Upload,
  FileText,
  Download,
  Loader2,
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
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import type { Collection } from "@shared/schema";

interface CollectionWithCount extends Collection {
  addressCount: number;
}

export default function CollectionsPage() {
  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: collections = [], isLoading } = useQuery<CollectionWithCount[]>(
    {
      queryKey: ["/api/collections"],
    },
  );

  const createMutation = useMutation({
    mutationFn: async (data: { name: string; description?: string }) => {
      const res = await fetch("/api/collections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error("Failed to create collection");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/collections"] });
      setNewName("");
      setNewDescription("");
      toast({ title: "Collection created" });
    },
    onError: (err) => {
      toast({
        title: "Failed to create",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/collections/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/collections"] });
      toast({ title: "Collection deleted" });
    },
  });

  const importMutation = useMutation({
    mutationFn: async ({
      collectionId,
      file,
    }: {
      collectionId: number;
      file: File;
    }) => {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`/api/collections/${collectionId}/import`, {
        method: "POST",
        body: formData,
      });
      if (!res.ok) throw new Error("Failed to import");
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/collections"] });
      setSelectedFile(null);
      toast({
        title: "Import complete",
        description: `Added ${data.added} addresses`,
      });
    },
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    createMutation.mutate({
      name: newName,
      description: newDescription || undefined,
    });
  };

  const handleExport = async (collection: CollectionWithCount) => {
    try {
      const res = await fetch(`/api/collections/${collection.id}/export`);
      if (!res.ok) throw new Error("Failed to export");
      const data = await res.json();
      const csv = data.addresses.join("\n");
      const blob = new Blob([csv], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${collection.name.toLowerCase().replace(/\s+/g, "-")}-addresses.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch {
      toast({ title: "Export failed", variant: "destructive" });
    }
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
        <h1 className="text-2xl font-semibold mb-2">Address Collections</h1>
        <p className="text-muted-foreground">
          Manage reusable collections of wallet addresses
        </p>
      </div>

      <Card className="mb-8">
        <CardHeader>
          <CardTitle>Create New Collection</CardTitle>
          <CardDescription>
            Create a collection to store and reuse address lists
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleCreate}
            className="flex flex-col sm:flex-row gap-4"
          >
            <div className="flex-1">
              <Label htmlFor="name" className="sr-only">
                Name
              </Label>
              <Input
                id="name"
                placeholder="Collection name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                required
              />
            </div>
            <div className="flex-1">
              <Label htmlFor="description" className="sr-only">
                Description
              </Label>
              <Input
                id="description"
                placeholder="Description (optional)"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={createMutation.isPending}>
              <Plus className="w-4 h-4 mr-2" />
              Create
            </Button>
          </form>
        </CardContent>
      </Card>

      {collections.length === 0 ? (
        <Card className="p-12 text-center">
          <Database className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
          <p className="text-muted-foreground">
            No collections yet. Create one above to get started.
          </p>
        </Card>
      ) : (
        <div className="grid gap-4">
          {collections.map((collection) => (
            <Card key={collection.id}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <div
                  className="cursor-pointer flex-1"
                  onClick={() =>
                    setExpandedId(
                      expandedId === collection.id ? null : collection.id,
                    )
                  }
                >
                  <CardTitle className="text-lg">{collection.name}</CardTitle>
                  <CardDescription>
                    {collection.addressCount.toLocaleString()} addresses
                    {collection.description && ` - ${collection.description}`}
                  </CardDescription>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleExport(collection)}
                  >
                    <Download className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => deleteMutation.mutate(collection.id)}
                    disabled={deleteMutation.isPending}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </CardHeader>
              {expandedId === collection.id && (
                <CardContent className="pt-4 border-t">
                  <div className="flex items-center gap-4">
                    <input
                      type="file"
                      accept=".csv,.txt,.json,.xlsx,.xls"
                      onChange={(e) =>
                        setSelectedFile(e.target.files?.[0] || null)
                      }
                      className="hidden"
                      id={`import-${collection.id}`}
                    />
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        document
                          .getElementById(`import-${collection.id}`)
                          ?.click()
                      }
                    >
                      <FileText className="w-4 h-4 mr-2" />
                      Select File
                    </Button>
                    {selectedFile && (
                      <>
                        <span className="text-sm text-muted-foreground">
                          {selectedFile.name}
                        </span>
                        <Button
                          size="sm"
                          onClick={() =>
                            importMutation.mutate({
                              collectionId: collection.id,
                              file: selectedFile,
                            })
                          }
                          disabled={importMutation.isPending}
                        >
                          <Upload className="w-4 h-4 mr-2" />
                          Import
                        </Button>
                      </>
                    )}
                  </div>
                </CardContent>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
