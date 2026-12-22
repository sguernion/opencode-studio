import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import ConfigPage from './page';

const mocks = vi.hoisted(() => ({ config: { theme: 'old' }, saveConfig: vi.fn(), translate: (key: string) => key }));
vi.mock('@/components/cli-config-structured-editor', () => {
  return {
    CliConfigStructuredEditor: () => {
      const [v, setV] = useState('{"theme":"old"}');
      const [saving, setSaving] = useState(false);
      return (
        <div>
          <textarea
            value={v}
            onChange={(e) => setV(e.target.value)}
          />
          <button
            onClick={() => { setSaving(true); setTimeout(() => setSaving(false), 50); }}
            disabled={saving}
            aria-label="Save cli config"
          >
            {saving ? 'Saving…' : 'Save cli.json'}
          </button>
        </div>
      );
    },
  };
});
vi.mock('next-intl', () => ({ useTranslations: () => mocks.translate }));
vi.mock('@/lib/context', () => ({ useApp: () => ({ config: mocks.config, loading: false, saveConfig: mocks.saveConfig }) }));
vi.mock('@/lib/api', () => ({ getConfigProviders: async () => [] }));
vi.mock('@/components/provider-card', () => ({ ProviderCard: () => null, ProviderCardSkeleton: () => null }));
vi.mock('@/components/provider-detail', () => ({ ProviderDetailPanel: () => null }));
vi.mock('@/components/page-help', () => ({ PageHelp: () => null }));
vi.mock('@nsmr/pixelart-react', () => ({ Save: () => null, Undo: () => null, Alert: () => null, Check: () => null, Code: () => null }));
vi.mock('@/components/ui/tabs', () => {
  const Container = ({ children }: { children: ReactNode }) => <div>{children}</div>;
  return { Tabs: Container, TabsList: Container, TabsTrigger: Container, TabsContent: Container };
});
beforeEach(() => { mocks.config = { theme: 'old' }; mocks.saveConfig.mockReset(); });
afterEach(cleanup);

it('preserves an unsaved config draft across background refresh', async () => {
  const view = render(<ConfigPage />);
  const editors = screen.getAllByRole('textbox');
  // The mocked CliConfigStructuredEditor renders a plain textarea without aria-label
  const editor = editors.find((e) => !e.getAttribute('aria-label')) as HTMLTextAreaElement;
  fireEvent.change(editor, { target: { value: '{"theme":"draft"}' } });
  mocks.config = { theme: 'refreshed' };
  view.rerender(<ConfigPage />);
  expect(editor.value).toBe('{"theme":"draft"}');
  await act(async () => {});
});

it('does not clear edits made while an earlier save is pending', async () => {
  let finish!: () => void;
  mocks.saveConfig.mockReturnValue(new Promise<void>(resolve => { finish = resolve; }));
  render(<ConfigPage />);
  const editors = screen.getAllByRole('textbox');
  const editor = editors.find((e) => !e.getAttribute('aria-label')) as HTMLTextAreaElement;
  fireEvent.change(editor, { target: { value: '{"theme":"first"}' } });
  fireEvent.click(screen.getByRole('button', { name: /save cli config/i }));
  fireEvent.change(editor, { target: { value: '{"theme":"second"}' } });
  await act(async () => finish());
  expect(editor.value).toBe('{"theme":"second"}');
});
