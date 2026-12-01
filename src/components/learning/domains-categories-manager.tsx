"use client";

import { useMemo, useState } from "react";
import {
  FolderTree,
  Layers,
  Loader2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createCategoryAction,
  createDomainAction,
  deleteCategoryAction,
  deleteDomainAction,
  seedStarterDomainsAction,
  updateCategoryAction,
  updateDomainAction,
} from "@/lib/actions/learning";
import {
  buildCategoryTree,
  flattenCategoryTree,
  getDescendantCategoryIds,
} from "@/lib/utils/learning-metrics";
import type {
  CategoryRecord,
  DomainRecord,
  LearningItemRecord,
} from "@/types/learning";

interface DomainsCategoriesManagerProps {
  domains: DomainRecord[];
  categories: CategoryRecord[];
  items: LearningItemRecord[];
  onDomainsChange: (domains: DomainRecord[]) => void;
  onCategoriesChange: (categories: CategoryRecord[]) => void;
}

export function DomainsCategoriesManager({
  domains,
  categories,
  items,
  onDomainsChange,
  onCategoriesChange,
}: DomainsCategoriesManagerProps) {
  const [selectedDomainId, setSelectedDomainId] = useState<string>(
    domains[0]?.id ?? ""
  );
  const [isSeeding, setIsSeeding] = useState(false);

  // Domain dialog state
  const [domainDialogOpen, setDomainDialogOpen] = useState(false);
  const [editingDomain, setEditingDomain] = useState<DomainRecord | null>(null);
  const [domainName, setDomainName] = useState("");
  const [domainDesc, setDomainDesc] = useState("");
  const [isSavingDomain, setIsSavingDomain] = useState(false);

  // Category dialog state
  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
  const [editingCategory, setEditingCategory] =
    useState<CategoryRecord | null>(null);
  const [categoryDomainId, setCategoryDomainId] = useState("");
  const [categoryParentId, setCategoryParentId] = useState("");
  const [categoryName, setCategoryName] = useState("");
  const [categoryDesc, setCategoryDesc] = useState("");
  const [isSavingCategory, setIsSavingCategory] = useState(false);

  // Delete confirmation state
  const [deleteTarget, setDeleteTarget] = useState<{
    type: "domain" | "category";
    id: string;
    name: string;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const activeDomain =
    domains.find((d) => d.id === selectedDomainId) ?? domains[0] ?? null;

  const flatCategoriesForActive = useMemo(() => {
    if (!activeDomain) return [];
    const tree = buildCategoryTree(categories, activeDomain.id);
    return flattenCategoryTree(tree);
  }, [categories, activeDomain]);

  const flatCategoriesForDialog = useMemo(() => {
    if (!categoryDomainId) return [];
    const excluded = editingCategory
      ? getDescendantCategoryIds(categories, editingCategory.id)
      : new Set<string>();
    const tree = buildCategoryTree(categories, categoryDomainId);
    return flattenCategoryTree(tree).filter(
      ({ category }) => !excluded.has(category.id)
    );
  }, [categories, categoryDomainId, editingCategory]);

  const handleSeedStarters = async () => {
    setIsSeeding(true);
    try {
      const res = await seedStarterDomainsAction();
      if (!res.success || !res.data) {
        toast.error(res.error ?? "Failed to load starter domains.");
        return;
      }
      if (res.data.domains.length === 0) {
        toast.info("Starter domains already exist.");
        return;
      }
      const nextDomains = [...domains, ...res.data.domains];
      const nextCategories = [...categories, ...res.data.categories];
      onDomainsChange(nextDomains);
      onCategoriesChange(nextCategories);
      if (!selectedDomainId && nextDomains[0]) {
        setSelectedDomainId(nextDomains[0].id);
      }
      toast.success(
        `Added ${res.data.domains.length} domains and ${res.data.categories.length} categories.`
      );
    } finally {
      setIsSeeding(false);
    }
  };

  const openCreateDomain = () => {
    setEditingDomain(null);
    setDomainName("");
    setDomainDesc("");
    setDomainDialogOpen(true);
  };

  const openEditDomain = (domain: DomainRecord) => {
    setEditingDomain(domain);
    setDomainName(domain.name);
    setDomainDesc(domain.description);
    setDomainDialogOpen(true);
  };

  const handleSaveDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!domainName.trim()) return;
    setIsSavingDomain(true);
    try {
      if (editingDomain) {
        const res = await updateDomainAction({
          id: editingDomain.id,
          name: domainName.trim(),
          description: domainDesc.trim(),
        });
        if (!res.success || !res.data) {
          toast.error(res.error ?? "Failed to update domain.");
          return;
        }
        onDomainsChange(
          domains.map((d) => (d.id === res.data!.id ? res.data! : d))
        );
        toast.success("Domain updated.");
      } else {
        const res = await createDomainAction({
          name: domainName.trim(),
          description: domainDesc.trim(),
        });
        if (!res.success || !res.data) {
          toast.error(res.error ?? "Failed to create domain.");
          return;
        }
        onDomainsChange([...domains, res.data]);
        setSelectedDomainId(res.data.id);
        toast.success("Domain created.");
      }
      setDomainDialogOpen(false);
    } finally {
      setIsSavingDomain(false);
    }
  };

  const openCreateCategory = (parentId = "") => {
    if (!activeDomain) return;
    setEditingCategory(null);
    setCategoryDomainId(activeDomain.id);
    setCategoryParentId(parentId);
    setCategoryName("");
    setCategoryDesc("");
    setCategoryDialogOpen(true);
  };

  const openEditCategory = (cat: CategoryRecord) => {
    setEditingCategory(cat);
    setCategoryDomainId(cat.domainId);
    setCategoryParentId(cat.parentCategoryId ?? "");
    setCategoryName(cat.name);
    setCategoryDesc(cat.description);
    setCategoryDialogOpen(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryName.trim() || !categoryDomainId) return;
    setIsSavingCategory(true);
    try {
      if (editingCategory) {
        const res = await updateCategoryAction({
          id: editingCategory.id,
          domainId: categoryDomainId,
          parentCategoryId: categoryParentId || null,
          name: categoryName.trim(),
          description: categoryDesc.trim(),
        });
        if (!res.success || !res.data) {
          toast.error(res.error ?? "Failed to update category.");
          return;
        }
        onCategoriesChange(
          categories.map((c) => (c.id === res.data!.id ? res.data! : c))
        );
        toast.success("Category updated.");
      } else {
        const res = await createCategoryAction({
          domainId: categoryDomainId,
          parentCategoryId: categoryParentId || null,
          name: categoryName.trim(),
          description: categoryDesc.trim(),
        });
        if (!res.success || !res.data) {
          toast.error(res.error ?? "Failed to create category.");
          return;
        }
        onCategoriesChange([...categories, res.data]);
        toast.success("Category created.");
      }
      setCategoryDialogOpen(false);
    } finally {
      setIsSavingCategory(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      if (deleteTarget.type === "domain") {
        const res = await deleteDomainAction(deleteTarget.id);
        if (!res.success) {
          toast.error(res.error ?? "Failed to delete domain.");
          return;
        }
        const remainingDomains = domains.filter((d) => d.id !== deleteTarget.id);
        onDomainsChange(remainingDomains);
        onCategoriesChange(
          categories.filter((c) => c.domainId !== deleteTarget.id)
        );
        if (selectedDomainId === deleteTarget.id) {
          setSelectedDomainId(remainingDomains[0]?.id ?? "");
        }
        toast.success("Domain deleted.");
      } else {
        const res = await deleteCategoryAction(deleteTarget.id);
        if (!res.success) {
          toast.error(res.error ?? "Failed to delete category.");
          return;
        }
        onCategoriesChange(
          categories
            .filter((c) => c.id !== deleteTarget.id)
            .map((c) =>
              c.parentCategoryId === deleteTarget.id
                ? { ...c, parentCategoryId: null }
                : c
            )
        );
        toast.success("Category deleted.");
      }
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Domains & Nested Categories</h2>
          <p className="text-sm text-muted-foreground">
            Organize your learning areas into top-level domains and nested
            subcategories.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleSeedStarters}
            disabled={isSeeding}
          >
            {isSeeding ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            Load Starter Domains
          </Button>
          <Button size="sm" onClick={openCreateDomain}>
            <Plus className="h-4 w-4" />
            New Domain
          </Button>
        </div>
      </div>

      {domains.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Layers className="mb-3 h-10 w-10 text-muted-foreground/60" />
            <h3 className="text-base font-semibold">No domains yet</h3>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Create your own learning domains or load the starter set
              (Software Engineering, AI, Backend, Frontend, Cloud &amp; DevOps,
              Communication, Personal Development).
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Button variant="outline" onClick={handleSeedStarters}>
                <Sparkles className="h-4 w-4" />
                Load Starter Domains
              </Button>
              <Button onClick={openCreateDomain}>
                <Plus className="h-4 w-4" />
                Create Custom Domain
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
          {/* Domains List */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Domains ({domains.length})</CardTitle>
              <CardDescription>Select a domain to manage categories</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {domains.map((domain) => {
                const isSelected = activeDomain?.id === domain.id;
                const topicCount = items.filter(
                  (i) => i.domainId === domain.id
                ).length;
                const catCount = categories.filter(
                  (c) => c.domainId === domain.id
                ).length;

                return (
                  <div
                    key={domain.id}
                    className={`group flex items-start justify-between gap-2 rounded-lg border p-3 transition-colors ${
                      isSelected
                        ? "border-primary bg-primary/5"
                        : "border-border hover:bg-muted/40"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedDomainId(domain.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-center gap-2">
                        <span className="truncate font-medium">
                          {domain.name}
                        </span>
                        <Badge variant="secondary" className="text-[11px]">
                          {topicCount}
                        </Badge>
                      </div>
                      {domain.description && (
                        <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                          {domain.description}
                        </p>
                      )}
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {catCount} {catCount === 1 ? "category" : "categories"}
                      </p>
                    </button>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => openEditDomain(domain)}
                        aria-label={`Edit ${domain.name}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() =>
                          setDeleteTarget({
                            type: "domain",
                            id: domain.id,
                            name: domain.name,
                          })
                        }
                        aria-label={`Delete ${domain.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-destructive" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          {/* Nested Categories for Active Domain */}
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <FolderTree className="h-4 w-4 text-primary" />
                  {activeDomain?.name} Categories
                </CardTitle>
                <CardDescription>
                  Create top-level or nested subcategories inside{" "}
                  {activeDomain?.name}.
                </CardDescription>
              </div>
              <Button
                size="sm"
                onClick={() => openCreateCategory("")}
                disabled={!activeDomain}
              >
                <Plus className="h-4 w-4" />
                Add Category
              </Button>
            </CardHeader>
            <CardContent>
              {flatCategoriesForActive.length === 0 ? (
                <div className="rounded-lg border border-dashed py-10 text-center">
                  <p className="text-sm text-muted-foreground">
                    No categories in {activeDomain?.name} yet.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-3"
                    onClick={() => openCreateCategory("")}
                  >
                    <Plus className="h-4 w-4" />
                    Create First Category
                  </Button>
                </div>
              ) : (
                <div className="space-y-2">
                  {flatCategoriesForActive.map(({ category, depth }) => {
                    const topicCount = items.filter(
                      (i) => i.categoryId === category.id
                    ).length;

                    return (
                      <div
                        key={category.id}
                        style={{ marginLeft: `${depth * 20}px` }}
                        className="flex items-start justify-between gap-2 rounded-lg border bg-card p-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {depth > 0 && (
                              <span className="text-xs text-muted-foreground">
                                ↳
                              </span>
                            )}
                            <span className="font-medium">{category.name}</span>
                            <Badge variant="outline" className="text-[11px]">
                              {topicCount} topics
                            </Badge>
                          </div>
                          {category.description && (
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {category.description}
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => openCreateCategory(category.id)}
                            title="Add subcategory"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">Sub</span>
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => openEditCategory(category)}
                            aria-label={`Edit ${category.name}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() =>
                              setDeleteTarget({
                                type: "category",
                                id: category.id,
                                name: category.name,
                              })
                            }
                            aria-label={`Delete ${category.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Domain Create / Edit Dialog */}
      <Dialog open={domainDialogOpen} onOpenChange={setDomainDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingDomain ? "Edit Domain" : "Create Domain"}
            </DialogTitle>
            <DialogDescription>
              Domains represent major areas of your learning &amp; growth.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveDomain} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="domain-name">Name *</Label>
              <Input
                id="domain-name"
                value={domainName}
                onChange={(e) => setDomainName(e.target.value)}
                placeholder="e.g., Distributed Systems"
                required
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="domain-desc">Description</Label>
              <textarea
                id="domain-desc"
                rows={3}
                value={domainDesc}
                onChange={(e) => setDomainDesc(e.target.value)}
                placeholder="What does this learning domain cover?"
                className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring dark:bg-input/30"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDomainDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSavingDomain}>
                {isSavingDomain && <Loader2 className="h-4 w-4 animate-spin" />}
                {editingDomain ? "Save Changes" : "Create Domain"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Category Create / Edit Dialog */}
      <Dialog open={categoryDialogOpen} onOpenChange={setCategoryDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingCategory ? "Edit Category" : "Create Category"}
            </DialogTitle>
            <DialogDescription>
              Organize topics into nested categories within a domain.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveCategory} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="cat-name">Category Name *</Label>
              <Input
                id="cat-name"
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
                placeholder="e.g., Next.js App Router"
                required
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cat-parent">Parent Category (Optional)</Label>
              <select
                id="cat-parent"
                value={categoryParentId}
                onChange={(e) => setCategoryParentId(e.target.value)}
                className="h-9 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring dark:bg-input/30"
              >
                <option value="">None (Top-level category)</option>
                {flatCategoriesForDialog.map(({ category, depth }) => (
                  <option key={category.id} value={category.id}>
                    {"\u00A0\u00A0".repeat(depth)}
                    {depth > 0 ? "↳ " : ""}
                    {category.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cat-desc">Description</Label>
              <textarea
                id="cat-desc"
                rows={2}
                value={categoryDesc}
                onChange={(e) => setCategoryDesc(e.target.value)}
                placeholder="Optional notes about this category..."
                className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring dark:bg-input/30"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCategoryDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSavingCategory}>
                {isSavingCategory && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                {editingCategory ? "Save Changes" : "Create Category"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              Delete {deleteTarget?.type === "domain" ? "Domain" : "Category"}?
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to delete &ldquo;{deleteTarget?.name}&rdquo;?
              {deleteTarget?.type === "domain"
                ? " All categories in this domain will be removed, and linked learning topics will become unassigned."
                : " Subcategories will become top-level categories, and linked topics will remain intact."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmDelete}
              disabled={isDeleting}
            >
              {isDeleting && <Loader2 className="h-4 w-4 animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
