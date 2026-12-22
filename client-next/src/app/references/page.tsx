"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { getReferences, saveReferences, saveReference, deleteReference, type ReferenceValue } from "@/lib/api";
import { PageHelp } from "@/components/page-help";
import { Plus, Trash, Edit, Save, File, GitBranch } from "@nsmr/pixelart-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { errorMessage } from "@/lib/error-message.mjs";

type RefKind = "local" | "git";

interface ReferenceForm {
  alias: string;
  kind: RefKind;
  path: string;
  repository: string;
  branch: string;
  description: string;
  hidden: boolean;
}

const emptyForm = (): ReferenceForm => ({
  alias: "",
  kind: "local",
  path: "",
  repository: "",
  branch: "",
  description: "",
  hidden: false,
});

export default function ReferencesPage() {
  const t = useTranslations('references');
  const [references, setReferences] = useState<Record<string, ReferenceValue | string>>({});
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editAlias, setEditAlias] = useState<string | null>(null);
  const [form, setForm] = useState<ReferenceForm>(emptyForm());
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadReferences = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getReferences();
      setReferences(data.references);
    } catch (err: unknown) {
      toast.error(errorMessage(err, t('loadFailed')));
    } finally {
      setLoading(false);
    }
  }, [t]);

  const isMounted = useRef(false);
  useEffect(() => {
    if (!isMounted.current) {
      isMounted.current = true;
      return;
    }
    void loadReferences();
  }, [loadReferences]);

  const refEntries = Object.entries(references);

  const openCreate = () => {
    setEditAlias(null);
    setForm(emptyForm());
    setOpen(true);
  };

  const openEdit = (alias: string, value: ReferenceValue | string) => {
    setEditAlias(alias);
    const normalized = typeof value === 'string' ? { path: value } : value;
    const isGit = !!normalized.repository;
    setForm({
      alias,
      kind: isGit ? 'git' : 'local',
      path: normalized.path || '',
      repository: normalized.repository || '',
      branch: normalized.branch || '',
      description: normalized.description || '',
      hidden: !!normalized.hidden,
    });
    setOpen(true);
  };

  const handleSave = async () => {
    if (!form.alias.trim()) {
      toast.error(t('aliasRequired'));
      return;
    }

    const value: ReferenceValue | string =
      form.kind === 'git'
        ? { repository: form.repository.trim(), branch: form.branch.trim() || undefined, description: form.description.trim() || undefined, hidden: form.hidden }
        : form.path.trim() ? form.path.trim() : { path: '', description: form.description.trim() || undefined, hidden: form.hidden };

    try {
      setSaving(true);
      if (editAlias) {
        if (editAlias !== form.alias.trim()) {
          // Alias changed: delete old, create new
          await deleteReference(editAlias);
        }
        await saveReference(form.alias.trim(), value);
      } else {
        await saveReferences({ ...references, [form.alias.trim()]: value });
      }
      toast.success(t('saved'));
      setOpen(false);
      setEditAlias(null);
      setForm(emptyForm());
      await loadReferences();
    } catch (err: unknown) {
      toast.error(errorMessage(err, t('saveFailed')));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteReference(deleteTarget);
      toast.success(t('deleted'));
      setDeleteTarget(null);
      setDeleteDialogOpen(false);
      await loadReferences();
    } catch (err: unknown) {
      toast.error(errorMessage(err, t('deleteFailed')));
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <PageHelp title={t('title')} docUrl="https://opencode.ai/v2/docs/references" docTitle={t('docTitle')} />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="h-32">
              <CardContent />
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PageHelp title={t('title')} docUrl="https://opencode.ai/v2/docs/references" docTitle={t('docTitle')} />
        <div className="flex gap-2">
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            {t('addReference')}
          </Button>
        </div>
      </div>

      {refEntries.length === 0 ? (
        <p className="text-muted-foreground italic">{t('noReferences')}</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {refEntries.map(([alias, value]) => {
            const normalized = typeof value === 'string' ? { path: value } : value;
            const isGit = !!normalized.repository;
            return (
              <Card key={alias}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">{alias}</CardTitle>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => openEdit(alias, value)}
                      aria-label={t('edit')}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => { setDeleteTarget(alias); setDeleteDialogOpen(true); }}
                      aria-label={t('delete')}
                    >
                      <Trash className="h-4 w-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    {isGit ? (
                      <>
                        <GitBranch className="h-3 w-3" />
                        <span className="font-mono">{normalized.repository}</span>
                        {normalized.branch && <span>@{normalized.branch}</span>}
                      </>
                    ) : (
                      <>
                        <File className="h-3 w-3" />
                        <span className="font-mono truncate max-w-[200px]">{normalized.path}</span>
                      </>
                    )}
                  </div>
                  {normalized.description && (
                    <p className="text-xs text-muted-foreground">{normalized.description}</p>
                  )}
                  {normalized.hidden && (
                    <Badge variant="outline" className="text-[10px]">{t('hidden')}</Badge>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editAlias ? t('editReference') : t('addReference')}</DialogTitle>
            <DialogDescription>{t('dialogDescription')}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 p-6">
            <div className="space-y-2">
              <Label>{t('aliasLabel')}</Label>
              <Input
                value={form.alias}
                onChange={(e) => setForm(prev => ({ ...prev, alias: e.target.value }))}
                placeholder="docs"
                disabled={!!editAlias}
              />
            </div>
            <div className="space-y-2">
              <Label>{t('kindLabel')}</Label>
              <Select value={form.kind} onValueChange={(v) => setForm(prev => ({ ...prev, kind: v as RefKind, path: '', repository: '' }))}>
                <SelectTrigger className="w-[160px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="local">{t('kindLocal')}</SelectItem>
                  <SelectItem value="git">{t('kindGit')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {form.kind === 'local' && (
              <div className="space-y-2">
                <Label>{t('pathLabel')}</Label>
                <Input
                  value={form.path}
                  onChange={(e) => setForm(prev => ({ ...prev, path: e.target.value }))}
                  placeholder={t('pathPlaceholder')}
                />
                <p className="text-xs text-muted-foreground">{t('pathHint')}</p>
              </div>
            )}
            {form.kind === 'git' && (
              <>
                <div className="space-y-2">
                  <Label>{t('repositoryLabel')}</Label>
                  <Input
                    value={form.repository}
                    onChange={(e) => setForm(prev => ({ ...prev, repository: e.target.value }))}
                    placeholder="owner/repo"
                  />
                </div>
                <div className="space-y-2">
                  <Label>{t('branchLabel')}</Label>
                  <Input
                    value={form.branch}
                    onChange={(e) => setForm(prev => ({ ...prev, branch: e.target.value }))}
                    placeholder="main"
                  />
                  <p className="text-xs text-muted-foreground">{t('branchHint')}</p>
                </div>
              </>
            )}
            <div className="space-y-2">
              <Label>{t('descriptionLabel')}</Label>
              <Input
                value={form.description}
                onChange={(e) => setForm(prev => ({ ...prev, description: e.target.value }))}
                placeholder={t('descriptionPlaceholder')}
              />
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={form.hidden} onCheckedChange={(checked) => setForm(prev => ({ ...prev, hidden: checked }))} />
              <Label htmlFor="hidden" className="text-xs">{t('hiddenLabel')}</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              {t('cancel')}
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              <Save className="h-4 w-4 mr-2" />
              {saving ? t('saving') : t('save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('deleteTitle')}</AlertDialogTitle>
            <AlertDialogDescription>{t('deleteConfirm', { name: deleteTarget || '' })}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>{t('cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={deleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {t('delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
