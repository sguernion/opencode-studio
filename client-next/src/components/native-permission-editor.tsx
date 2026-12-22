"use client";

import { useTranslations } from "next-intl";
import type { NativePermissionRule, PermissionValue } from "@/types";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Plus, Trash } from "@nsmr/pixelart-react";

// Common actions an ordered v2 permission rule can target. '*' matches all.
const ACTION_LIST: string[] = [
  "*",
  "read",
  "edit",
  "glob",
  "grep",
  "list",
  "bash",
  "shell",
  "task",
  "skill",
  "lsp",
  "todoread",
  "todowrite",
  "webfetch",
  "external_directory",
  "mcp_*",
  "browser",
];

interface NativePermissionEditorProps {
  value: NativePermissionRule[];
  onChange: (next: NativePermissionRule[]) => void;
  className?: string;
}

export function NativePermissionEditor({ value, onChange, className }: NativePermissionEditorProps) {
  const t = useTranslations("common");

  const updateRule = (index: number, field: keyof NativePermissionRule, next: string) => {
    const nextRules = value.map((r, i) => (i === index ? { ...r, [field]: next } : r));
    onChange(nextRules);
  };

  const removeRule = (index: number) => {
    const nextRules = value.filter((_, i) => i !== index);
    onChange(nextRules);
  };

  const addRule = () => {
    const nextRules = [...value, { action: "*", resource: "*", effect: "ask" as PermissionValue }];
    onChange(nextRules);
  };

  return (
    <div className={cn("flex flex-col h-full gap-4", className)}>
      <div className="space-y-1 text-xs text-muted-foreground font-mono">
        <span className="font-medium">{t("nativeRulesCount", { count: value.length })}</span>
        <p>{t("nativeRulesHint")}</p>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto space-y-2 border border-border/60 rounded-md bg-muted/50 p-3">
        {value.length === 0 ? (
          <div className="text-xs text-muted-foreground text-center py-4">
            {t("nativeRulesNone")}
          </div>
        ) : (
          value.map((rule, index) => (
            <div key={index} className="flex gap-2 items-center animate-in slide-in-from-bottom-2 duration-200">
              <Select
                value={rule.action}
                onValueChange={(next) => updateRule(index, "action", next)}
              >
                <SelectTrigger className="h-7 w-[130px]">
                  <SelectValue placeholder="action" />
                </SelectTrigger>
                <SelectContent>
                  {ACTION_LIST.map((action) => (
                    <SelectItem key={action} value={action}>
                      {action}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                className="flex-1 text-xs font-mono"
                placeholder="resource (*)"
                value={rule.resource}
                onChange={(e) => updateRule(index, "resource", e.target.value)}
              />
              <Select
                value={rule.effect}
                onValueChange={(next) => updateRule(index, "effect", next as PermissionValue)}
              >
                <SelectTrigger className="h-7 w-[90px]">
                  <SelectValue placeholder="effect" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ask">{t("permissions.ask")}</SelectItem>
                  <SelectItem value="allow">{t("permissions.allow")}</SelectItem>
                  <SelectItem value="deny">{t("permissions.deny")}</SelectItem>
                </SelectContent>
              </Select>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground hover:text-destructive"
                onClick={() => removeRule(index)}
                aria-label={t("common.delete")}
              >
                <Trash className="h-4 w-4" />
              </Button>
            </div>
          ))
        )}
      </div>

      <Button variant="outline" size="sm" onClick={addRule} className="w-fit text-xs">
        <Plus className="h-3 w-3" />
        {t("nativeRulesAdd")}
      </Button>
    </div>
  );
}
