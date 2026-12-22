"use client";

import { useState, useMemo, useCallback } from "react";
import { useTranslations } from "next-intl";
import { useApp } from "@/lib/context";
import { SkillCard } from "@/components/skill-card";
import { AddSkillDialog } from "@/components/add-skill-dialog";
import { BulkImportDialog } from "@/components/bulk-import-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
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
import { useRouter } from "next/navigation";
import { deleteSkill } from "@/lib/api";
import { toast } from "sonner";
import { errorMessage } from "@/lib/error-message.mjs";
import { Search } from "@nsmr/pixelart-react";
import { PageHelp } from "@/components/page-help";
import { PresetsManager } from "@/components/presets-manager";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Trash, Plus, Folder } from "@nsmr/pixelart-react";
import type { OpencodeConfig } from "@/types";

export default function SkillsPage() {
  const t = useTranslations('skills');
  const { config, skills, loading, refreshData, toggleSkill, saveConfig } = useApp();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ name: string } | null>(null);
  const [externalDirInput, setExternalDirInput] = useState("");

  const externalDirs = useMemo(() => Array.isArray(config?.skills) ? config.skills : [], [config]);

  const filteredSkills = useMemo(() => {
    if (!search.trim()) return skills;
    const q = search.toLowerCase();
    return skills.filter(s =>
      s.name.toLowerCase().includes(q) ||
      (s.description?.toLowerCase().includes(q))
    );
  }, [skills, search]);

  const handleOpen = (name: string) => {
    router.push(`/editor?type=skills&name=${encodeURIComponent(name)}`);
  };

  const handleToggle = async (name: string) => {
    try {
      await toggleSkill(name);
      const skill = skills.find(s => s.name === name);
      toast.success(skill?.enabled ? t('toggleDisabled', { name }) : t('toggleEnabled', { name }));
    } catch (err: unknown) {
      const msg = errorMessage(err, t('unknownError'));
      toast.error(t('toggleFailed', { error: msg }));
    }
  };

  const handleDelete = (name: string) => {
    setDeleteTarget({ name });
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      await deleteSkill(deleteTarget.name);
      toast.success(t('deleted', { name: deleteTarget.name }));
      setDeleteTarget(null);
      setDeleteDialogOpen(false);
      refreshData();
    } catch (err: unknown) {
      const msg = errorMessage(err, t('unknownError'));
      toast.error(t('deleteFailed', { error: msg }));
    }
  };

  const addExternalDir = async () => {
    const dir = externalDirInput.trim();
    if (!dir) return;
    if (!config) return;
    if (config.skills && config.skills.includes(dir)) {
      toast.error(t('externalDirInvalid'));
      return;
    }
    try {
      const next: OpencodeConfig = { ...config, skills: [...(config.skills || []), dir] };
      await saveConfig(next);
      setExternalDirInput("");
      await refreshData();
      toast.success(t('addExternalDir'));
    } catch (err: unknown) {
      toast.error(errorMessage(err, t('saveFailed')));
    }
  };

  const removeExternalDir = async (dir: string) => {
    if (!config) return;
    try {
      const next: OpencodeConfig = {
        ...config,
        skills: (config.skills || []).filter(d => d !== dir),
      };
      await saveConfig(next);
      await refreshData();
      toast.success(t('removeExternalDir'));
    } catch (err: unknown) {
      toast.error(errorMessage(err, t('saveFailed')));
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <PageHelp title={t('title')} docUrl="https://opencode.ai/docs/skills" docTitle={t('docTitleFull')} />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <PageHelp title={t('title')} docUrl="https://opencode.ai/docs" docTitle={t('docTitle')} />
        <div className="flex gap-2">
          <PresetsManager />
          <BulkImportDialog
            type="skills"
            existingNames={skills.map(s => s.name)}
            onSuccess={refreshData}
          />
          <AddSkillDialog onSuccess={refreshData} />
        </div>
      </div>

      {config && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Folder className="h-4 w-4" />
              {t('externalDirs')}
            </CardTitle>
            <CardDescription>{t('externalDirsDescription')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              <Input
                value={externalDirInput}
                onChange={(e) => setExternalDirInput(e.target.value)}
                placeholder={t('externalDirPlaceholder')}
                onKeyDown={(e) => e.key === 'Enter' && addExternalDir()}
              />
              <Button onClick={addExternalDir}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            {externalDirs.length === 0 ? (
              <p className="text-xs text-muted-foreground">{t('noSkills')}</p>
            ) : (
              <div className="grid gap-2">
                {externalDirs.map((dir) => (
                  <div key={dir} className="flex items-center justify-between p-2 rounded-md border border-border/70 bg-muted/50 text-sm">
                    <span className="font-mono truncate">{dir}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => removeExternalDir(dir)}
                      aria-label={t('removeExternalDir')}
                    >
                      <Trash className="h-3 w-3" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {skills.length > 0 && (
        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('searchPlaceholder')}
            className="pl-9"
          />
        </div>
      )}

      {skills.length === 0 ? (
        <p className="text-muted-foreground italic">{t('noSkills')}</p>
      ) : filteredSkills.length === 0 ? (
        <p className="text-muted-foreground italic">{t('noMatch', { search })}</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {filteredSkills.map((skill) => (
            <SkillCard
              key={skill.name}
              skill={skill}
              onToggle={() => handleToggle(skill.name)}
              onDelete={() => handleDelete(skill.name)}
              onClick={() => handleOpen(skill.name)}
            />
          ))}
        </div>
      )}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('deleteTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('deleteConfirm', { name: deleteTarget?.name || '' })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm}>
              {t('delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
