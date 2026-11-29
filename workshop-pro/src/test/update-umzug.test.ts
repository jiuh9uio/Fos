import { describe, expect, it, vi } from 'vitest';

describe('Update-Quelle zieht um', () => {
  it('alte private Adresse wird beim Laden zur öffentlichen', async () => {
    localStorage.setItem('wp.settings', JSON.stringify({ updateUrl: 'https://raw.githubusercontent.com/jiuh9uio/Website/claude/workshop-pro-app-lozgih/werkstatt/' }));
    vi.resetModules();
    const m = await import('../store/settings');
    expect(m.settingsStore.get().updateUrl).toBe(m.GITHUB_UPDATE_URL);
    expect(m.GITHUB_UPDATE_URL).toContain('workshop-pro-updates/main/werkstatt/');
  });
  it('eigene Adresse bleibt', async () => {
    localStorage.setItem('wp.settings', JSON.stringify({ updateUrl: 'https://example.org/app/' }));
    vi.resetModules();
    const m = await import('../store/settings');
    expect(m.settingsStore.get().updateUrl).toBe('https://example.org/app/');
  });
});
