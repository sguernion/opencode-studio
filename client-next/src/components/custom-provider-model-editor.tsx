"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { OpencodeConfig, ProviderConfig } from "@/types";
import { Check, Plus, Save, Trash } from "@nsmr/pixelart-react";

interface ModelDraft {
  source?: NonNullable<ProviderConfig["models"]>[string];
  key: string;
  id: string;
  modelID: string;
  name: string;
  type: string;
  contextLimit: string;
  inputLimit: string;
  outputLimit: string;
  inputCost: string;
  outputCost: string;
  cacheReadCost: string;
  cacheWriteCost: string;
  attachment: boolean;
  imageInput: boolean;
  reasoning: boolean;
  temperature: boolean;
  toolCall: boolean;
  experimental: boolean;
  disabled: boolean;
  capabilitiesTools: boolean;
  capabilitiesInputText: boolean;
  capabilitiesInputImage: boolean;
  capabilitiesOutputText: boolean;
}

interface ProviderDraft {
  source?: ProviderConfig;
  id: string;
  api: string;
  name: string;
  npm: string;
  package: string;
  envText: string;
  apiKey: string;
  baseURL: string;
  settingsText: string;
  headersText: string;
  bodyText: string;
  timeout: string;
  headerTimeout: string;
  chunkTimeout: string;
  timeoutDisabled: boolean;
  headerTimeoutDisabled: boolean;
  setCacheKey: boolean;
  models: ModelDraft[];
}

interface CustomProviderModelEditorProps {
  config: OpencodeConfig;
  onSave: (updates: Partial<OpencodeConfig>) => Promise<void>;
}

function emptyModel(key = "model-id"): ModelDraft {
  return {
    key,
    id: "",
    modelID: "",
    name: "",
    type: "",
    contextLimit: "",
    inputLimit: "",
    outputLimit: "",
    inputCost: "",
    outputCost: "",
    cacheReadCost: "",
    cacheWriteCost: "",
    attachment: false,
    imageInput: false,
    reasoning: false,
    temperature: false,
    toolCall: true,
    experimental: false,
    disabled: false,
    capabilitiesTools: false,
    capabilitiesInputText: false,
    capabilitiesInputImage: false,
    capabilitiesOutputText: false,
  };
}

function emptyProvider(id = "custom-provider"): ProviderDraft {
  return {
    id,
    api: "openai-compatible",
    name: "",
    npm: "",
    package: "",
    envText: "",
    apiKey: "",
    baseURL: "",
    settingsText: "",
    headersText: "",
    bodyText: "",
    timeout: "",
    headerTimeout: "",
    chunkTimeout: "",
    timeoutDisabled: false,
    headerTimeoutDisabled: false,
    setCacheKey: false,
    models: [emptyModel()],
  };
}

function toText(value: unknown) {
  return typeof value === "string" ? value : "";
}

function toNumberText(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? String(value) : "";
}

function modelDraftsFromProvider(provider: ProviderConfig): ModelDraft[] {
  return Object.entries(provider.models || {}).map(([key, model]) => {
    const caps = model.capabilities;
    const costCache = model.cost?.cache;
    return {
      source: model,
      key,
      id: toText(model.id),
      modelID: toText(model.modelID),
      name: toText(model.name),
      type: toText(model.type),
      contextLimit: toNumberText(model.limit?.context),
      inputLimit: toNumberText(model.limit?.input),
      outputLimit: toNumberText(model.limit?.output),
      inputCost: toNumberText(model.cost?.input),
      outputCost: toNumberText(model.cost?.output),
      cacheReadCost: toNumberText(costCache?.read ?? model.cost?.cache_read),
      cacheWriteCost: toNumberText(costCache?.write ?? model.cost?.cache_write),
      attachment: model.attachment === true || model.modalities?.input?.includes("image") === true,
      imageInput: model.modalities?.input?.includes("image") === true,
      reasoning: model.reasoning === true,
      temperature: model.temperature === true,
      toolCall: model.tool_call !== false,
      experimental: model.experimental === true,
      disabled: model.disabled === true,
      capabilitiesTools: caps?.tools === true,
      capabilitiesInputText: caps?.input?.includes("text") === true,
      capabilitiesInputImage: caps?.input?.includes("image") === true,
      capabilitiesOutputText: caps?.output?.includes("text") === true,
    };
  });
}

function providerDraftsFromConfig(config: OpencodeConfig): ProviderDraft[] {
  return Object.entries(config.provider || {}).map(([id, provider]) => {
    const options = provider.options || {};
    const settings = provider.settings || {};
    return {
      source: provider,
      id,
      api: toText(provider.api),
      name: toText(provider.name),
      npm: toText(provider.npm),
      package: toText(provider.package),
      envText: (provider.env || []).join(", "),
      apiKey: toText(options.apiKey ?? settings.apiKey),
      baseURL: toText(options.baseURL ?? settings.baseURL),
      settingsText: typeof settings === "object" && settings !== null && !Array.isArray(settings)
        ? JSON.stringify(settings, null, 2)
        : "",
      headersText: typeof provider.headers === "object" && provider.headers !== null && !Array.isArray(provider.headers)
        ? JSON.stringify(provider.headers, null, 2)
        : "",
      bodyText: typeof provider.body === "object" && provider.body !== null && !Array.isArray(provider.body)
        ? JSON.stringify(provider.body, null, 2)
        : "",
      timeout: toNumberText(options.timeout ?? settings.timeout),
      headerTimeout: toNumberText(options.headerTimeout ?? settings.headerTimeout),
      chunkTimeout: toNumberText(options.chunkTimeout ?? settings.chunkTimeout),
      timeoutDisabled: options.timeout === false || settings.timeout === false,
      headerTimeoutDisabled: options.headerTimeout === false || settings.headerTimeout === false,
      setCacheKey: options.setCacheKey === true || settings.setCacheKey === true,
      models: modelDraftsFromProvider(provider),
    };
  });
}

function parseList(value: string) {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function parsePositiveNumber(value: string) {
  if (!value.trim()) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

function parseNonNegativeNumber(value: string) {
  if (!value.trim()) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

function setTextField<T extends object>(target: T, key: string, value: string) {
  const trimmed = value.trim();
  if (trimmed) {
    (target as Record<string, unknown>)[key] = trimmed;
  } else {
    delete (target as Record<string, unknown>)[key];
  }
}

function buildModelConfig(model: ModelDraft) {
  const next: NonNullable<ProviderConfig["models"]>[string] = { ...(model.source || {}) };
  setTextField(next, "id", model.id);
  setTextField(next, "modelID", model.modelID);
  setTextField(next, "name", model.name);
  setTextField(next, "type", model.type);

  const limit: NonNullable<NonNullable<ProviderConfig["models"]>[string]["limit"]> = { ...(model.source?.limit || {}) };
  const context = parsePositiveNumber(model.contextLimit);
  const input = parsePositiveNumber(model.inputLimit);
  const output = parsePositiveNumber(model.outputLimit);
  if (context !== undefined) limit.context = context;
  else delete limit.context;
  if (input !== undefined) limit.input = input;
  else delete limit.input;
  if (output !== undefined) limit.output = output;
  else delete limit.output;
  if (Object.keys(limit).length > 0) next.limit = limit;
  else delete next.limit;

  const inputCost = parseNonNegativeNumber(model.inputCost);
  const outputCost = parseNonNegativeNumber(model.outputCost);
  const cacheRead = parseNonNegativeNumber(model.cacheReadCost);
  const cacheWrite = parseNonNegativeNumber(model.cacheWriteCost);
  if (inputCost !== undefined || outputCost !== undefined || cacheRead !== undefined || cacheWrite !== undefined) {
    const costCache: Record<string, unknown> = {};
    if (inputCost !== undefined) next.cost = { ...(model.source?.cost || {}), input: inputCost };
    if (outputCost !== undefined) {
      next.cost = { ...(next.cost || {}), output: outputCost };
    }
    if (cacheRead !== undefined) costCache.read = cacheRead;
    if (cacheWrite !== undefined) costCache.write = cacheWrite;
    if (Object.keys(costCache).length > 0) {
      next.cost = { ...(next.cost || {}), cache: costCache };
    }
    // Also keep legacy cache_read/cache_write for compatibility
    if (cacheRead !== undefined) next.cost = { ...(next.cost || {}), cache_read: cacheRead };
    else delete next.cost?.cache_read;
    if (cacheWrite !== undefined) next.cost = { ...(next.cost || {}), cache_write: cacheWrite };
    else delete next.cost?.cache_write;
    if (next.cost && Object.keys(next.cost).length === 0) delete next.cost;
  } else {
    delete next.cost;
  }

  if (model.attachment || model.imageInput) next.attachment = true;
  else delete next.attachment;

  if (model.source?.modalities || model.imageInput || model.capabilitiesInputText || model.capabilitiesInputImage || model.capabilitiesOutputText) {
    const inputModalities = new Set<string>();
    const outputModalities = new Set<string>();
    if (model.capabilitiesInputText) inputModalities.add("text");
    if (model.capabilitiesInputImage) inputModalities.add("image");
    if (model.capabilitiesOutputText) outputModalities.add("text");
    // Preserve existing modalities not explicitly cleared
    if (model.source?.modalities?.input) {
      for (const m of model.source.modalities.input) inputModalities.add(m);
    }
    if (model.source?.modalities?.output) {
      for (const m of model.source.modalities.output) outputModalities.add(m);
    }
    next.capabilities = {
      ...(next.capabilities || {}),
      input: Array.from(inputModalities),
      output: Array.from(outputModalities),
    };
    next.modalities = {
      input: Array.from(inputModalities),
      output: model.capabilitiesOutputText === false && !model.source?.modalities?.output ? [] : Array.from(outputModalities),
    };
  } else {
    delete next.modalities;
  }
  if (model.reasoning) next.reasoning = true;
  else delete next.reasoning;
  if (model.temperature) next.temperature = true;
  else delete next.temperature;
  if (!model.toolCall) next.tool_call = false;
  else delete next.tool_call;
  if (model.experimental) next.experimental = true;
  else delete next.experimental;
  if (model.disabled) next.disabled = true;
  else delete next.disabled;

  // Build capabilities object
  const capabilities: Record<string, unknown> = {};
  if (model.capabilitiesTools) capabilities.tools = true;
  const capsInput: string[] = [];
  if (model.capabilitiesInputText) capsInput.push("text");
  if (model.capabilitiesInputImage) capsInput.push("image");
  if (capsInput.length > 0) capabilities.input = capsInput;
  const capsOutput: string[] = [];
  if (model.capabilitiesOutputText) capsOutput.push("text");
  if (capsOutput.length > 0) capabilities.output = capsOutput;
  if (Object.keys(capabilities).length > 0) {
    next.capabilities = { ...(next.capabilities || {}), ...capabilities };
  } else if (!model.source?.capabilities) {
    delete next.capabilities;
  }

  return next;
}

function buildProviderConfig(provider: ProviderDraft): ProviderConfig {
  const next: ProviderConfig = { ...(provider.source || {}) };
  setTextField(next, "api", provider.api);
  setTextField(next, "name", provider.name);
  setTextField(next, "npm", provider.npm);
  setTextField(next, "package", provider.package);

  const env = parseList(provider.envText);
  if (env.length > 0) next.env = env;
  else delete next.env;

  const settings: NonNullable<ProviderConfig["settings"]> = {};
  if (provider.baseURL.trim()) settings.baseURL = provider.baseURL.trim();
  if (provider.apiKey.trim()) settings.apiKey = provider.apiKey.trim();
  try {
    const parsedSettings = provider.settingsText.trim() ? JSON.parse(provider.settingsText) : {};
    if (typeof parsedSettings === "object" && parsedSettings !== null && !Array.isArray(parsedSettings)) {
      Object.assign(settings, parsedSettings);
    }
  } catch {}
  if (Object.keys(settings).length > 0) next.settings = settings;
  else delete next.settings;

  try {
    const parsedHeaders = provider.headersText.trim() ? JSON.parse(provider.headersText) : {};
    if (typeof parsedHeaders === "object" && parsedHeaders !== null && !Array.isArray(parsedHeaders)) {
      next.headers = parsedHeaders;
    }
  } catch {}
  if (next.headers && Object.keys(next.headers).length === 0) delete next.headers;

  try {
    const parsedBody = provider.bodyText.trim() ? JSON.parse(provider.bodyText) : {};
    if (typeof parsedBody === "object" && parsedBody !== null && !Array.isArray(parsedBody)) {
      next.body = parsedBody;
    }
  } catch {}
  if (next.body && Object.keys(next.body).length === 0) delete next.body;

  // Backward-compat options for v1
  const options: NonNullable<ProviderConfig["options"]> = { ...(provider.source?.options || {}) };
  if (!settings.baseURL && provider.baseURL.trim()) options.baseURL = provider.baseURL.trim();
  if (!settings.apiKey && provider.apiKey.trim()) options.apiKey = provider.apiKey.trim();
  const timeout = parsePositiveNumber(provider.timeout);
  const headerTimeout = parsePositiveNumber(provider.headerTimeout);
  const chunkTimeout = parsePositiveNumber(provider.chunkTimeout);
  if (provider.timeoutDisabled) options.timeout = false;
  else if (timeout !== undefined) options.timeout = timeout;
  else delete options.timeout;
  if (provider.headerTimeoutDisabled) options.headerTimeout = false;
  else if (headerTimeout !== undefined) options.headerTimeout = headerTimeout;
  else delete options.headerTimeout;
  if (chunkTimeout !== undefined) options.chunkTimeout = chunkTimeout;
  else delete options.chunkTimeout;
  if (provider.setCacheKey) options.setCacheKey = true;
  else delete options.setCacheKey;
  if (Object.keys(options).length > 0) next.options = options;
  else delete next.options;

  const models: NonNullable<ProviderConfig["models"]> = {};
  for (const model of provider.models) {
    const key = model.key.trim();
    if (!key) continue;
    models[key] = buildModelConfig(model);
  }
  if (Object.keys(models).length > 0) next.models = models;

  return next;
}

function getDefaultModel(config: OpencodeConfig) {
  return typeof config.model === "string" ? config.model : "";
}

function duplicateValues(values: string[]) {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const value of values) {
    if (!value) continue;
    if (seen.has(value)) duplicates.add(value);
    seen.add(value);
  }
  return duplicates;
}

export function CustomProviderModelEditor({ config, onSave }: CustomProviderModelEditorProps) {
  const t = useTranslations("settings.customProviders");
  const [providers, setProviders] = useState(() => providerDraftsFromConfig(config));
  const [selectedProviderIndex, setSelectedProviderIndex] = useState(0);
  const [selectedModelIndexes, setSelectedModelIndexes] = useState<Record<number, number>>({});
  const [defaultModel, setDefaultModel] = useState(() => getDefaultModel(config));
  const [smallModel, setSmallModel] = useState(() => config.small_model || "");
  const [saving, setSaving] = useState(false);

  const providerIds = providers.map((provider) => provider.id.trim());
  const duplicateProviderIds = useMemo(() => duplicateValues(providerIds), [providerIds]);
  const hasProviderIdError = providerIds.some((id) => !id) || duplicateProviderIds.size > 0;
  const hasModelKeyError = providers.some((provider) => {
    const keys = provider.models.map((model) => model.key.trim());
    return keys.some((key) => !key) || duplicateValues(keys).size > 0;
  });

  const updateProvider = (index: number, next: Partial<ProviderDraft>) => {
    setProviders((current) => current.map((provider, i) => (i === index ? { ...provider, ...next } : provider)));
  };

  const updateModel = (providerIndex: number, modelIndex: number, next: Partial<ModelDraft>) => {
    setProviders((current) =>
      current.map((provider, i) => {
        if (i !== providerIndex) return provider;
        return {
          ...provider,
          models: provider.models.map((model, j) => (j === modelIndex ? { ...model, ...next } : model)),
        };
      })
    );
  };

  const addProvider = () => {
    const nextIndex = providers.length;
    setProviders((current) => [...current, emptyProvider(`custom-provider-${nextIndex + 1}`)]);
    setSelectedProviderIndex(nextIndex);
  };

  const addModel = (providerIndex: number) => {
    const nextModelIndex = providers[providerIndex]?.models.length || 0;
    setProviders((current) =>
      current.map((provider, index) => {
        if (index !== providerIndex) return provider;
        return {
          ...provider,
          models: [...provider.models, emptyModel(`model-${provider.models.length + 1}`)],
        };
      })
    );
    setSelectedModelIndexes((current) => ({ ...current, [providerIndex]: nextModelIndex }));
  };

  const removeProvider = (providerIndex: number) => {
    setProviders((current) => current.filter((_, index) => index !== providerIndex));
    setSelectedProviderIndex((current) => Math.min(current, Math.max(0, providers.length - 2)));
  };

  const removeModel = (providerIndex: number, modelIndex: number) => {
    setProviders((current) =>
      current.map((provider, index) => {
        if (index !== providerIndex) return provider;
        return {
          ...provider,
          models: provider.models.filter((_, i) => i !== modelIndex),
        };
      })
    );
    setSelectedModelIndexes((current) => ({
      ...current,
      [providerIndex]: Math.min(current[providerIndex] || 0, Math.max(0, (providers[providerIndex]?.models.length || 1) - 2)),
    }));
  };

  const resetFromConfig = () => {
    setProviders(providerDraftsFromConfig(config));
    setSelectedProviderIndex(0);
    setSelectedModelIndexes({});
    setDefaultModel(getDefaultModel(config));
    setSmallModel(config.small_model || "");
  };

  const handleSave = async () => {
    if (hasProviderIdError || hasModelKeyError) return;

    const providerConfig: Record<string, ProviderConfig> = {};
    for (const provider of providers) {
      const id = provider.id.trim();
      if (!id) continue;
      providerConfig[id] = buildProviderConfig(provider);
    }

    setSaving(true);
    try {
      await onSave({
        model: defaultModel.trim() || undefined,
        small_model: smallModel.trim() || undefined,
        provider: Object.keys(providerConfig).length > 0 ? providerConfig : undefined,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label>{t("defaultModel")}</Label>
          <Input
            value={defaultModel}
            onChange={(event) => setDefaultModel(event.target.value)}
            placeholder="anthropic/claude-sonnet-4-5"
          />
        </div>
        <div className="space-y-2">
          <Label>{t("smallModel")}</Label>
          <Input
            value={smallModel}
            onChange={(event) => setSmallModel(event.target.value)}
            placeholder="anthropic/claude-haiku-4-5"
          />
        </div>
      </div>

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="text-sm text-muted-foreground">
          {t("providerCount", { count: providers.length })}
        </div>
        <Button variant="outline" size="sm" onClick={addProvider}>
          <Plus className="h-4 w-4" />
          {t("addProvider")}
        </Button>
      </div>

      {providers.length === 0 ? (
        <div className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
          {t("empty")}
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
          <div className="space-y-2 rounded-md border bg-muted/20 p-2">
            {providers.map((provider, index) => (
              <button
                key={`${provider.id}-${index}`}
                className={cn(
                  "flex w-full items-center justify-between rounded px-3 py-2 text-left text-sm transition-colors hover:bg-background",
                  selectedProviderIndex === index && "bg-background font-medium"
                )}
                type="button"
                onClick={() => setSelectedProviderIndex(index)}
              >
                <span className="truncate">{provider.id.trim() || t("unnamedProvider")}</span>
                <span className="ml-2 shrink-0 text-xs text-muted-foreground">{provider.models.length}</span>
              </button>
            ))}
          </div>
          {providers.map((provider, providerIndex) => {
            if (providerIndex !== selectedProviderIndex) return null;
            const modelKeys = provider.models.map((model) => model.key.trim());
            const duplicateModelKeys = duplicateValues(modelKeys);
            const selectedModelIndex = selectedModelIndexes[providerIndex] || 0;

            return (
              <div key={providerIndex} className="rounded-md border bg-muted/20 p-4">
                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                  <div className="grid flex-1 gap-3 md:grid-cols-3">
                    <div className="space-y-2">
                      <Label>{t("providerId")}</Label>
                      <Input
                        className={cn((!provider.id.trim() || duplicateProviderIds.has(provider.id.trim())) && "border-destructive")}
                        value={provider.id}
                        onChange={(event) => updateProvider(providerIndex, { id: event.target.value })}
                        placeholder="openai-compatible"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>{t("displayName")}</Label>
                      <Input
                        value={provider.name}
                        onChange={(event) => updateProvider(providerIndex, { name: event.target.value })}
                        placeholder="OpenAI Compatible"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>{t("api")}</Label>
                      <Input
                        value={provider.api}
                        onChange={(event) => updateProvider(providerIndex, { api: event.target.value })}
                        placeholder="openai-compatible"
                      />
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-muted-foreground hover:text-destructive"
                    onClick={() => removeProvider(providerIndex)}
                  >
                    <Trash className="h-4 w-4" />
                  </Button>
                </div>

                <div className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
                  <div className="space-y-2">
                    <Label>{t("baseUrl")}</Label>
                    <Input
                      value={provider.baseURL}
                      onChange={(event) => updateProvider(providerIndex, { baseURL: event.target.value })}
                      placeholder="https://api.example.com/v1"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>{t("apiKey")}</Label>
                    <Input
                      value={provider.apiKey}
                      onChange={(event) => updateProvider(providerIndex, { apiKey: event.target.value })}
                      placeholder="{env:EXAMPLE_API_KEY}"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>{t("npm")}</Label>
                    <Input
                      value={provider.npm}
                      onChange={(event) => updateProvider(providerIndex, { npm: event.target.value })}
                      placeholder="@ai-sdk/openai-compatible"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>{t("package")}</Label>
                    <Input
                      value={provider.package}
                      onChange={(event) => updateProvider(providerIndex, { package: event.target.value })}
                      placeholder="@opencode/ai/providers/openai-compatible"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>{t("env")}</Label>
                    <Input
                      value={provider.envText}
                      onChange={(event) => updateProvider(providerIndex, { envText: event.target.value })}
                      placeholder="EXAMPLE_API_KEY"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>{t("settings")}</Label>
                    <Textarea
                      value={provider.settingsText}
                      onChange={(event: React.ChangeEvent<HTMLTextAreaElement>) => updateProvider(providerIndex, { settingsText: event.target.value })}
                      placeholder='{ "baseURL": "https://api.example.com/v1", "apiKey": "{env:API_KEY}" }'
                      className="font-mono text-xs min-h-[80px] resize-none"
                    />
                    <p className="text-[10px] text-muted-foreground">{t("settingsHint")}</p>
                  </div>
                  <div className="space-y-2">
                    <Label>{t("headers")}</Label>
                    <Textarea
                      value={provider.headersText}
                      onChange={(event: React.ChangeEvent<HTMLTextAreaElement>) => updateProvider(providerIndex, { headersText: event.target.value })}
                      placeholder='{ "X-Custom-Header": "value" }'
                      className="font-mono text-xs min-h-[80px] resize-none"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>{t("body")}</Label>
                    <Textarea
                      value={provider.bodyText}
                      onChange={(event: React.ChangeEvent<HTMLTextAreaElement>) => updateProvider(providerIndex, { bodyText: event.target.value })}
                      placeholder='{ "metadata": { "application": "opencode" } }'
                      className="font-mono text-xs min-h-[80px] resize-none"
                    />
                  </div>
                </div>

                <div className="mt-4 grid gap-3 md:grid-cols-3">
                  <div className="space-y-2">
                    <Label>{t("timeout")}</Label>
                    <Input
                      type="number"
                      min="1"
                      value={provider.timeout}
                      disabled={provider.timeoutDisabled}
                      onChange={(event) => updateProvider(providerIndex, { timeout: event.target.value })}
                      placeholder="300000"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>{t("headerTimeout")}</Label>
                    <Input
                      type="number"
                      min="1"
                      value={provider.headerTimeout}
                      disabled={provider.headerTimeoutDisabled}
                      onChange={(event) => updateProvider(providerIndex, { headerTimeout: event.target.value })}
                      placeholder="30000"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>{t("chunkTimeout")}</Label>
                    <Input
                      type="number"
                      min="1"
                      value={provider.chunkTimeout}
                      onChange={(event) => updateProvider(providerIndex, { chunkTimeout: event.target.value })}
                      placeholder="30000"
                    />
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-4 rounded-md bg-background p-3">
                  <label className="flex items-center gap-2 text-sm">
                    <Switch
                      checked={provider.timeoutDisabled}
                      onCheckedChange={(checked) => updateProvider(providerIndex, { timeoutDisabled: checked })}
                    />
                    {t("disableTimeout")}
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <Switch
                      checked={provider.headerTimeoutDisabled}
                      onCheckedChange={(checked) => updateProvider(providerIndex, { headerTimeoutDisabled: checked })}
                    />
                    {t("disableHeaderTimeout")}
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <Switch
                      checked={provider.setCacheKey}
                      onCheckedChange={(checked) => updateProvider(providerIndex, { setCacheKey: checked })}
                    />
                    {t("setCacheKey")}
                  </label>
                </div>

                <div className="mt-5 space-y-3 border-t pt-4">
                  <div className="flex items-center justify-between">
                    <Label>{t("models")}</Label>
                    <Button variant="outline" size="sm" onClick={() => addModel(providerIndex)}>
                      <Plus className="h-4 w-4" />
                      {t("addModel")}
                    </Button>
                  </div>

                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {provider.models.map((model, modelIndex) => (
                      <button
                        key={`${model.key}-${modelIndex}`}
                        className={cn(
                          "shrink-0 rounded border px-3 py-1.5 text-xs transition-colors hover:bg-muted",
                          selectedModelIndex === modelIndex && "bg-muted font-medium"
                        )}
                        type="button"
                        onClick={() => setSelectedModelIndexes((current) => ({ ...current, [providerIndex]: modelIndex }))}
                      >
                        {model.key.trim() || t("unnamedModel")}
                      </button>
                    ))}
                  </div>

                  {provider.models.map((model, modelIndex) => (
                    modelIndex === selectedModelIndex && (
                    <div key={modelIndex} className="rounded-md border bg-background p-3">
                      <div className="grid gap-3 md:grid-cols-[1fr_1fr_1fr_auto]">
                        <div className="space-y-2">
                          <Label>{t("modelKey")}</Label>
                          <Input
                            className={cn((!model.key.trim() || duplicateModelKeys.has(model.key.trim())) && "border-destructive")}
                            value={model.key}
                            onChange={(event) => updateModel(providerIndex, modelIndex, { key: event.target.value })}
                            placeholder="model-id"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>{t("modelId")}</Label>
                          <Input
                            value={model.id}
                            onChange={(event) => updateModel(providerIndex, modelIndex, { id: event.target.value })}
                            placeholder="vendor/model-id"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>{t("modelModelId")}</Label>
                          <Input
                            value={model.modelID}
                            onChange={(event) => updateModel(providerIndex, modelIndex, { modelID: event.target.value })}
                            placeholder="vendor/model-id"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>{t("modelName")}</Label>
                          <Input
                            value={model.name}
                            onChange={(event) => updateModel(providerIndex, modelIndex, { name: event.target.value })}
                            placeholder="Model name"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>{t("modelType")}</Label>
                          <Input
                            value={model.type}
                            onChange={(event) => updateModel(providerIndex, modelIndex, { type: event.target.value })}
                            placeholder="chat"
                          />
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="mt-7 text-muted-foreground hover:text-destructive"
                          onClick={() => removeModel(providerIndex, modelIndex)}
                        >
                          <Trash className="h-4 w-4" />
                        </Button>
                      </div>

                      <div className="mt-3 grid gap-3 md:grid-cols-3">
                        <div className="space-y-2">
                          <Label>{t("contextLimit")}</Label>
                          <Input
                            type="number"
                            min="1"
                            value={model.contextLimit}
                            onChange={(event) => updateModel(providerIndex, modelIndex, { contextLimit: event.target.value })}
                            placeholder="200000"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>{t("inputLimit")}</Label>
                          <Input
                            type="number"
                            min="1"
                            value={model.inputLimit}
                            onChange={(event) => updateModel(providerIndex, modelIndex, { inputLimit: event.target.value })}
                            placeholder="200000"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>{t("outputLimit")}</Label>
                          <Input
                            type="number"
                            min="1"
                            value={model.outputLimit}
                            onChange={(event) => updateModel(providerIndex, modelIndex, { outputLimit: event.target.value })}
                            placeholder="8192"
                          />
                        </div>
                      </div>

                      <div className="mt-3 grid gap-3 md:grid-cols-4">
                        <div className="space-y-2">
                          <Label>{t("inputCost")}</Label>
                          <Input
                            type="number"
                            min="0"
                            step="0.000001"
                            value={model.inputCost}
                            onChange={(event) => updateModel(providerIndex, modelIndex, { inputCost: event.target.value })}
                            placeholder="3"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>{t("outputCost")}</Label>
                          <Input
                            type="number"
                            min="0"
                            step="0.000001"
                            value={model.outputCost}
                            onChange={(event) => updateModel(providerIndex, modelIndex, { outputCost: event.target.value })}
                            placeholder="15"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>{t("cacheReadCost")}</Label>
                          <Input
                            type="number"
                            min="0"
                            step="0.000001"
                            value={model.cacheReadCost}
                            onChange={(event) => updateModel(providerIndex, modelIndex, { cacheReadCost: event.target.value })}
                            placeholder="0.3"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>{t("cacheWriteCost")}</Label>
                          <Input
                            type="number"
                            min="0"
                            step="0.000001"
                            value={model.cacheWriteCost}
                            onChange={(event) => updateModel(providerIndex, modelIndex, { cacheWriteCost: event.target.value })}
                            placeholder="3.75"
                          />
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-4 rounded-md bg-muted/30 p-3">
                        <label className="flex items-center gap-2 text-sm">
                          <Switch
                            checked={model.attachment}
                            onCheckedChange={(checked) =>
                              updateModel(providerIndex, modelIndex, {
                                attachment: checked,
                                imageInput: checked ? model.imageInput : false,
                              })
                            }
                          />
                          {t("attachment")}
                        </label>
                        <label className="flex items-center gap-2 text-sm">
                          <Switch
                            checked={model.imageInput}
                            onCheckedChange={(checked) =>
                              updateModel(providerIndex, modelIndex, {
                                imageInput: checked,
                                attachment: checked ? true : model.attachment,
                              })
                            }
                          />
                          {t("imageInput")}
                        </label>
                        <label className="flex items-center gap-2 text-sm">
                          <Switch
                            checked={model.reasoning}
                            onCheckedChange={(checked) => updateModel(providerIndex, modelIndex, { reasoning: checked })}
                          />
                          {t("reasoning")}
                        </label>
                        <label className="flex items-center gap-2 text-sm">
                          <Switch
                            checked={model.temperature}
                            onCheckedChange={(checked) => updateModel(providerIndex, modelIndex, { temperature: checked })}
                          />
                          {t("temperature")}
                        </label>
                        <label className="flex items-center gap-2 text-sm">
                          <Switch
                            checked={model.toolCall}
                            onCheckedChange={(checked) => updateModel(providerIndex, modelIndex, { toolCall: checked })}
                          />
                          {t("toolCall")}
                        </label>
                        <label className="flex items-center gap-2 text-sm">
                          <Switch
                            checked={model.experimental}
                            onCheckedChange={(checked) => updateModel(providerIndex, modelIndex, { experimental: checked })}
                          />
                          {t("experimental")}
                        </label>
                        <label className="flex items-center gap-2 text-sm">
                          <Switch
                            checked={model.disabled}
                            onCheckedChange={(checked) => updateModel(providerIndex, modelIndex, { disabled: checked })}
                          />
                          {t("modelDisabled")}
                        </label>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-4 rounded-md bg-muted/30 p-3">
                        <Label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground w-full mb-1">
                          {t("capabilities")}
                        </Label>
                        <label className="flex items-center gap-2 text-sm">
                          <Switch
                            checked={model.capabilitiesTools}
                            onCheckedChange={(checked) => updateModel(providerIndex, modelIndex, { capabilitiesTools: checked })}
                          />
                          {t("capabilitiesTools")}
                        </label>
                        <label className="flex items-center gap-2 text-sm">
                          <Switch
                            checked={model.capabilitiesInputText}
                            onCheckedChange={(checked) => updateModel(providerIndex, modelIndex, { capabilitiesInputText: checked })}
                          />
                          {t("capabilitiesInputText")}
                        </label>
                        <label className="flex items-center gap-2 text-sm">
                          <Switch
                            checked={model.capabilitiesInputImage}
                            onCheckedChange={(checked) => updateModel(providerIndex, modelIndex, { capabilitiesInputImage: checked })}
                          />
                          {t("capabilitiesInputImage")}
                        </label>
                        <label className="flex items-center gap-2 text-sm">
                          <Switch
                            checked={model.capabilitiesOutputText}
                            onCheckedChange={(checked) => updateModel(providerIndex, modelIndex, { capabilitiesOutputText: checked })}
                          />
                          {t("capabilitiesOutputText")}
                        </label>
                      </div>
                    </div>
                    )
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex flex-col gap-3 border-t pt-4 md:flex-row md:items-center md:justify-between">
        <div className="text-xs text-muted-foreground">
          {hasProviderIdError || hasModelKeyError ? t("validationError") : t("ready")}
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={resetFromConfig}>
            {t("reset")}
          </Button>
          <Button onClick={handleSave} disabled={saving || hasProviderIdError || hasModelKeyError}>
            {saving ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
            {saving ? t("saving") : t("save")}
          </Button>
        </div>
      </div>
    </div>
  );
}
