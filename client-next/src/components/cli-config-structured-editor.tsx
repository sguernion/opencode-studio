"use client";

import { useEffect, useState, useCallback } from "react";
import { getCliConfig, saveCliConfig, type CliConfigDocument } from "@/lib/api";
import { errorMessage } from "@/lib/error-message.mjs";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Check, Save, Undo, Code } from "@nsmr/pixelart-react";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";

type CliConfig = Record<string, unknown>;

function getNested(obj: CliConfig | undefined, path: string[]): unknown {
  let cur: unknown = obj;
  for (const key of path) {
    if (!cur || typeof cur !== "object" || Array.isArray(cur)) return undefined;
    cur = (cur as Record<string, unknown>)[key];
  }
  return cur;
}

function setNested(obj: CliConfig, path: string[], value: unknown): void {
  let cur: Record<string, unknown> = obj;
  for (let i = 0; i < path.length - 1; i++) {
    const key = path[i];
    if (!cur[key] || typeof cur[key] !== "object" || Array.isArray(cur[key])) {
      cur[key] = {};
    }
    cur = cur[key] as Record<string, unknown>;
  }
  cur[path[path.length - 1]] = value;
}

function deleteNested(obj: CliConfig, path: string[]): void {
  let cur: Record<string, unknown> = obj;
  for (let i = 0; i < path.length - 1; i++) {
    const key = path[i];
    if (!cur[key] || typeof cur[key] !== "object" || Array.isArray(cur[key])) return;
    cur = cur[key] as Record<string, unknown>;
  }
  delete cur[path[path.length - 1]];
}

interface StructuredField {
  path: string[];
  label: string;
  type: "switch" | "select" | "text" | "number" | "textarea";
  placeholder?: string;
  options?: { value: string; label: string }[];
  min?: number;
  max?: number;
  step?: number;
}

interface Section {
  id: string;
  title: string;
  description: string;
  fields: StructuredField[];
}

const APPEARANCE: Section = {
  id: "appearance",
  title: "Appearance",
  description: "Theme, animations, and cursor.",
  fields: [
    { path: ["theme", "name"], label: "Theme", type: "text", placeholder: "tokyonight" },
    {
      path: ["theme", "mode"],
      label: "Theme mode",
      type: "select",
      options: [
        { value: "system", label: "System" },
        { value: "dark", label: "Dark" },
        { value: "light", label: "Light" },
      ],
    },
    { path: ["animations"], label: "Animations", type: "switch" },
    { path: ["cursor", "style"], label: "Cursor style", type: "select", options: [
      { value: "block", label: "Block" },
      { value: "underline", label: "Underline" },
      { value: "line", label: "Line" },
      { value: "default", label: "Default" },
    ] },
    { path: ["cursor", "blinking"], label: "Cursor blinking", type: "switch" },
  ],
};

const INPUT: Section = {
  id: "input",
  title: "Input",
  description: "Mouse, scroll, and prompt behavior.",
  fields: [
    { path: ["mouse"], label: "Mouse capture", type: "switch" },
    { path: ["scroll", "speed"], label: "Scroll speed", type: "number", min: 0.001, step: 0.001, placeholder: "3" },
    { path: ["scroll", "acceleration"], label: "Scroll acceleration", type: "switch" },
    { path: ["prompt", "editor"], label: "Prompt editor context", type: "switch" },
    { path: ["prompt", "paste"], label: "Prompt paste", type: "select", options: [
      { value: "compact", label: "Compact" },
      { value: "full", label: "Full" },
    ] },
    { path: ["prompt", "image_preview"], label: "Prompt image preview", type: "switch" },
    { path: ["prompt", "hints"], label: "Prompt hints", type: "switch" },
  ],
};

const SESSIONS: Section = {
  id: "sessions",
  title: "Sessions",
  description: "How full-screen TUI sessions are presented.",
  fields: [
    { path: ["session", "sidebar"], label: "Sidebar", type: "select", options: [
      { value: "auto", label: "Auto" },
      { value: "hide", label: "Hide" },
    ] },
    { path: ["session", "scrollbar"], label: "Scrollbar", type: "switch" },
    { path: ["session", "submit_scroll"], label: "Submit scroll", type: "select", options: [
      { value: "bottom", label: "Bottom" },
      { value: "keep", label: "Keep" },
    ] },
    { path: ["session", "thinking"], label: "Thinking", type: "select", options: [
      { value: "show", label: "Show" },
      { value: "hide", label: "Hide" },
    ] },
    { path: ["session", "grouping"], label: "Grouping", type: "select", options: [
      { value: "auto", label: "Auto" },
      { value: "none", label: "None" },
    ] },
    { path: ["session", "image_preview"], label: "Session image preview", type: "switch" },
    { path: ["session", "tps"], label: "Tokens per second", type: "switch" },
    { path: ["session", "markdown"], label: "Markdown", type: "select", options: [
      { value: "source", label: "Source" },
      { value: "rendered", label: "Rendered" },
    ] },
    { path: ["session", "new_location"], label: "New location", type: "select", options: [
      { value: "launch", label: "Launch" },
      { value: "inherit", label: "Inherit" },
    ] },
    { path: ["session", "permissions"], label: "Permissions", type: "select", options: [
      { value: "prompt", label: "Prompt" },
      { value: "autoaccept", label: "Autoaccept" },
    ] },
  ],
};

const TABS: Section = {
  id: "tabs",
  title: "Tabs",
  description: "Persistent session tab strip.",
  fields: [
    { path: ["tabs", "mode"], label: "Mode", type: "select", options: [
      { value: "auto", label: "Auto" },
      { value: "on", label: "On" },
      { value: "off", label: "Off" },
    ] },
    { path: ["tabs", "scope"], label: "Scope", type: "select", options: [
      { value: "cwd", label: "CWD" },
      { value: "global", label: "Global" },
    ] },
    { path: ["tabs", "layout"], label: "Layout", type: "select", options: [
      { value: "horizontal", label: "Horizontal" },
      { value: "vertical", label: "Vertical" },
    ] },
    { path: ["tabs", "indicators"], label: "Indicators", type: "select", options: [
      { value: "status", label: "Status" },
      { value: "numbers", label: "Numbers" },
    ] },
  ],
};

const DIFFS: Section = {
  id: "diffs",
  title: "Diffs",
  description: "Initial diff scope and presentation.",
  fields: [
    { path: ["diffs", "source"], label: "Source", type: "select", options: [
      { value: "branch", label: "Branch" },
      { value: "committed", label: "Committed" },
      { value: "working", label: "Working" },
      { value: "turn", label: "Turn" },
    ] },
    { path: ["diffs", "wrap"], label: "Wrap", type: "select", options: [
      { value: "word", label: "Word" },
      { value: "none", label: "None" },
    ] },
    { path: ["diffs", "tree"], label: "Tree", type: "switch" },
    { path: ["diffs", "single"], label: "Single", type: "switch" },
    { path: ["diffs", "view"], label: "View", type: "select", options: [
      { value: "auto", label: "Auto" },
      { value: "split", label: "Split" },
      { value: "unified", label: "Unified" },
    ] },
  ],
};

const ALERTS: Section = {
  id: "alerts",
  title: "Alerts",
  description: "System notifications and attention sounds.",
  fields: [
    { path: ["attention", "notifications"], label: "Notifications", type: "switch" },
    { path: ["attention", "sound"], label: "Sound", type: "switch" },
    { path: ["attention", "volume"], label: "Volume", type: "number", min: 0, max: 1, step: 0.1, placeholder: "0.4" },
    { path: ["attention", "sound_pack"], label: "Sound pack", type: "text", placeholder: "opencode.default" },
  ],
};

const TERMINAL: Section = {
  id: "terminal",
  title: "Terminal",
  description: "Terminal integration.",
  fields: [
    { path: ["terminal", "title"], label: "Window title", type: "switch" },
    { path: ["terminal", "copy"], label: "Copy mode", type: "select", options: [
      { value: "manual", label: "Manual" },
      { value: "select", label: "Select" },
      { value: "primary", label: "Primary" },
      { value: "both", label: "Both" },
    ] },
  ],
};

const MINI: Section = {
  id: "mini",
  title: "Mini",
  description: "`opencode mini` minimal interface.",
  fields: [
    { path: ["mini", "thinking"], label: "Thinking", type: "select", options: [
      { value: "show", label: "Show" },
      { value: "hide", label: "Hide" },
    ] },
    { path: ["mini", "tools"], label: "Tools", type: "select", options: [
      { value: "show", label: "Show" },
      { value: "hide", label: "Hide" },
    ] },
    { path: ["mini", "shell_output"], label: "Shell output", type: "select", options: [
      { value: "show", label: "Show" },
      { value: "hide", label: "Hide" },
    ] },
    { path: ["mini", "turn_summary"], label: "Turn summary", type: "select", options: [
      { value: "show", label: "Show" },
      { value: "hide", label: "Hide" },
    ] },
    { path: ["mini", "footer"], label: "Footer", type: "select", options: [
      { value: "show", label: "Show" },
      { value: "hide", label: "Hide" },
    ] },
    { path: ["mini", "splash"], label: "Splash", type: "select", options: [
      { value: "show", label: "Show" },
      { value: "hide", label: "Hide" },
    ] },
    { path: ["mini", "mono"], label: "Monochrome", type: "switch" },
    { path: ["mini", "replay"], label: "Replay", type: "switch" },
    { path: ["mini", "replay_limit"], label: "Replay limit", type: "number", min: 1, placeholder: "200" },
  ],
};

const DEBUG: Section = {
  id: "debug",
  title: "Debug & Experimental",
  description: "Diagnostics and experiments.",
  fields: [
    { path: ["debug", "devtools"], label: "DevTools", type: "switch" },
    { path: ["debug", "timing"], label: "Timing", type: "switch" },
    { path: ["debug", "turn_tokens"], label: "Turn tokens", type: "select", options: [
      { value: "false", label: "Off" },
      { value: "true", label: "On" },
      { value: "verbose", label: "Verbose" },
    ] },
  ],
};

const SECTIONS: Section[] = [APPEARANCE, INPUT, SESSIONS, TABS, DIFFS, ALERTS, TERMINAL, MINI, DEBUG];

export function CliConfigStructuredEditor() {
  const t = useTranslations("config");
  const [document, setDocument] = useState<CliConfigDocument | null>(null);
  const [draft, setDraft] = useState<CliConfig | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [showRaw, setShowRaw] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getCliConfig()
      .then((value) => {
        if (!cancelled) {
          setDocument(value);
          try {
            setDraft(value.content ? (JSON.parse(value.content) as CliConfig) : {});
          } catch {
            setDraft({});
          }
        }
      })
      .catch((reason) => {
        if (!cancelled) setError(errorMessage(reason, "Could not load cli.json"));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const loadRaw = useCallback(() => {
    if (!document) return;
    try {
      setDraft(document.content ? (JSON.parse(document.content) as CliConfig) : {});
    } catch {
      setDraft({});
    }
  }, [document]);

  const hasChanges = draft !== null && document ? JSON.stringify(draft) !== document.content : false;

  const setField = (path: string[], value: unknown) => {
    if (!draft) return;
    const next = JSON.parse(JSON.stringify(draft)) as CliConfig;
    if (value === undefined || value === null || value === "") {
      deleteNested(next, path);
    } else {
      setNested(next, path, value);
    }
    setDraft(next);
  };

  const save = async () => {
    if (!document || !draft || saving) return;
    const submitted = JSON.stringify(draft, null, 2);
    setSaving(true);
    setError("");
    try {
      const result = await saveCliConfig({ content: submitted, revision: document.revision });
      setDocument(result);
      setDraft(JSON.parse(result.content) as CliConfig);
    } catch (reason) {
      setError(errorMessage(reason, "Could not save cli.json"));
    } finally {
      setSaving(false);
    }
  };

  const reset = () => {
    if (!document) return;
    loadRaw();
    setError("");
  };

  const fieldValue = (field: StructuredField): string | number | boolean | undefined => {
    if (!draft) return undefined;
    const val = getNested(draft, field.path);
    if (field.type === "switch") return val === true;
    if (val === undefined || val === null) return "";
    return String(val);
  };

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-1">
          <CardTitle className="text-lg font-semibold">OpenCode v2 terminal settings</CardTitle>
          <CardDescription>
            Global cli.json controls the v2 terminal client. This editor does not migrate or overwrite tui.json,
            and these settings do not apply to OpenCode v1.
          </CardDescription>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowRaw(!showRaw)}
          >
            <Code className="h-3 w-3" />
            {showRaw ? "Structured view" : "Raw JSON"}
          </Button>
          <Button variant="outline" size="sm" onClick={reset} disabled={saving || !hasChanges}>
            <Undo className="h-3 w-3" />
            {t("reset")}
          </Button>
          <Button size="sm" onClick={save} disabled={saving || !hasChanges}>
            {saving ? <Check className="h-3 w-3 mr-1" /> : <Save className="h-3 w-3 mr-1" />}
            {saving ? t("saving") : t("save")}
          </Button>
        </div>
      </div>

      {error && <p role="alert" className="text-destructive">{error}</p>}

      {!document ? (
        <p className="text-sm">Loading cli.json…</p>
      ) : (
        <>
          {!document.exists && (
            <p className="text-sm">
              No cli.json exists yet. Saving creates it; allow OpenCode’s first launch to migrate your old settings
              first if needed.
            </p>
          )}

          {showRaw ? (
            <div className="space-y-2">
              <Label>{t("configJson")}</Label>
              <Textarea
                aria-label="cli.json"
                className="min-h-80 font-mono"
                value={document.content}
                onChange={(event) => {
                  try {
                    setDraft(JSON.parse(event.target.value) as CliConfig);
                  } catch {}
                }}
              />
              <p className="text-xs text-muted-foreground">
                Edit raw JSON. Changes are parsed live; invalid JSON will not save.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {SECTIONS.map((section) => (
                <Collapsible key={section.id} id={section.id}>
                  <CollapsibleTrigger asChild>
                    <Card className="hover-lift">
                      <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <CardTitle>{section.title}</CardTitle>
                          </div>
                        </div>
                        <CardDescription>{section.description}</CardDescription>
                      </CardHeader>
                    </Card>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="animate-in fade-in slide-in-from-bottom-1 duration-200">
                    <CardContent className="space-y-3 pt-0">
                      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                        {section.fields.map((field) => {
                          const val = fieldValue(field);
                          const isSwitch = field.type === "switch";
                          const isSelect = field.type === "select";
                          return (
                            <div key={field.path.join(".")} className="space-y-2">
                              <Label>{field.label}</Label>
                              {isSwitch ? (
                                <Switch
                                  checked={val === true}
                                  onCheckedChange={(checked) => setField(field.path, checked)}
                                />
                              ) : isSelect ? (
                                <Select
                                  value={String(val ?? "")}
                                  onValueChange={(v) => setField(field.path, v)}
                                >
                                  <SelectTrigger>
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {field.options?.map((opt) => (
                                      <SelectItem key={opt.value} value={opt.value}>
                                        {opt.label}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              ) : field.type === "number" ? (
                                <Input
                                  type="number"
                                  min={field.min}
                                  max={field.max}
                                  step={field.step}
                                  value={String(val ?? "")}
                                  placeholder={field.placeholder}
                                  onChange={(event) => {
                                    const n = Number(event.target.value);
                                    setField(field.path, Number.isFinite(n) ? n : event.target.value);
                                  }}
                                />
                              ) : (
                                <Input
                                  value={String(val ?? "")}
                                  placeholder={field.placeholder}
                                  onChange={(event) => setField(field.path, event.target.value)}
                                />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </CardContent>
                  </CollapsibleContent>
                </Collapsible>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}

export default CliConfigStructuredEditor;
