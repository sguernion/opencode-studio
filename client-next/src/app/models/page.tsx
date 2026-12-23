"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHelp } from "@/components/page-help";
import { getModels } from "@/lib/api";
import { List } from "@nsmr/pixelart-react";

interface Model {
  id: string;
  provider: string;
  [key: string]: unknown;
}

interface Provider {
  name: string;
  config?: unknown;
  source?: string;
  configPath?: string;
}

export default function ModelsPage() {
  const t = useTranslations('models');
  const [providers, setProviders] = useState<Provider[]>([]);
  const [modelsByProvider, setModelsByProvider] = useState<Map<string, Model[]>>(
    new Map()
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    getModels()
      .then(({ providers, models }) => {
        if (cancelled) return;
        setProviders(providers as Provider[]);
        const map = new Map<string, Model[]>();
        for (const model of models as Model[]) {
          const list = map.get(model.provider) ?? [];
          list.push(model);
          map.set(model.provider, list);
        }
        setModelsByProvider(map);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        toast.error(err instanceof Error ? err.message : t('loadFailed'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [t]);

  if (loading) {
    return (
      <div className="space-y-4">
        <PageHelp title={t('title')} docUrl="https://opencode.ai/docs" docTitle={t('docTitle')} />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="h-40">
              <CardContent className="flex items-center justify-center">
                <List className="h-8 w-8 animate-pulse text-muted-foreground" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHelp title={t('title')} docUrl="https://opencode.ai/docs" docTitle={t('docTitle')} />
      <div className="text-xs text-muted-foreground mb-2">
        {t('providerCount', { count: providers.length })}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {providers.length === 0 && (
          <div className="col-span-3 text-center py-20 text-muted-foreground">
            {t('noProviders')}
          </div>
        )}
        {providers.map((provider) => {
          const models = modelsByProvider.get(provider.name) ?? [];
          return (
            <Card key={provider.name}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{provider.name}</CardTitle>
                <Badge variant="outline">{models.length}</Badge>
              </CardHeader>
              <CardContent>
                {models.length === 0 ? (
                  <p className="text-xs text-muted-foreground italic">{t('noModels')}</p>
                ) : (
                  <ul className="text-sm space-y-1.5">
                    {models.map((model) => (
                      <li key={model.id} className="flex items-center justify-between truncate px-2 py-1 rounded hover:bg-muted/50">
                        <span className="font-mono text-xs truncate">{model.id}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          );
        })}
        {[...modelsByProvider.entries()].filter(([name]) => !providers.some(p => p.name === name)).map(([name, models]) => (
          <Card key={name}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{name}</CardTitle>
              <Badge variant="outline">{models.length}</Badge>
            </CardHeader>
            <CardContent>
              <ul className="text-sm space-y-1.5">
                {models.map((model) => (
                  <li key={model.id} className="flex items-center justify-between truncate px-2 py-1 rounded hover:bg-muted/50">
                    <span className="font-mono text-xs truncate">{model.id}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
