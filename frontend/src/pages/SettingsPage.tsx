import React, { useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  PlugZap,
  RefreshCw,
  Terminal,
} from 'lucide-react';
import { Button } from '../components/Button';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { ApiError, api, getApiOrigin } from '../services/api';

const SAMPLE_PROMPT = `Create a client onboarding workspace for ABC Technologies. The client contact is Rahul Sharma and his email is rahul@example.com.
Create an onboarding workspace called ABC Technologies - New Client Onboarding.
Add these tasks:
Collect company registration documents.
Collect brand guidelines.
Gather project requirements.
Schedule the kickoff meeting.
Assign the development team.
Set the onboarding deadline to 10 days from the start date.
Add document requests for company registration and brand guidelines.
Create the workspace and publish it.`;

export function SettingsPage() {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();

  const [orgName, setOrgName] = useState(user?.organization.name || '');
  const [savingOrg, setSavingOrg] = useState(false);
  const [showToken, setShowToken] = useState(false);
  const [rotateOpen, setRotateOpen] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!user) return null;

  const backendOrigin = getApiOrigin();
  const mcpUrl = `${backendOrigin}/mcp`;
  const mcpToken = user.organization.mcp_token;
  const tokenizedMcpUrl = `${backendOrigin}/mcp/t/${mcpToken}`;

  const claudeCodeCmd = `claude mcp add --transport http clientflow ${mcpUrl} --header "Authorization: Bearer ${mcpToken}"`;
  const claudeDesktopJson = JSON.stringify(
    {
      mcpServers: {
        clientflow: {
          command: 'npx',
          args: [
            '-y',
            'mcp-remote',
            mcpUrl,
            '--header',
            `Authorization: Bearer ${mcpToken}`,
          ],
        },
      },
    },
    null,
    2
  );

  const copyText = async (id: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      showToast(`${label} copied`);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      showToast('Unable to copy to clipboard', 'error');
    }
  };

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingOrg(true);
    try {
      await api.updateOrganization(orgName.trim());
      await refreshUser();
      showToast('Organization updated');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to update organization', 'error');
    } finally {
      setSavingOrg(false);
    }
  };

  const handleRotateToken = async () => {
    setRotating(true);
    try {
      await api.rotateMcpToken();
      await refreshUser();
      setRotateOpen(false);
      showToast('MCP token rotated — update your Claude connector config');
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to rotate token', 'error');
    } finally {
      setRotating(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Settings</h1>
        <p className="mt-1 text-sm text-slate-500">
          Configure your organization and connect Claude via remote Streamable HTTP MCP
        </p>
      </div>

      {/* Organization Settings */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">Organization Profile</h2>
        <p className="mt-1 text-sm text-slate-500">
          Your organization name appears on published client onboarding portals.
        </p>
        <form onSubmit={handleSaveOrg} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Organization Name
            </label>
            <input
              type="text"
              required
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>
          <Button type="submit" loading={savingOrg}>
            Save Changes
          </Button>
        </form>
      </div>

      {/* Claude MCP Connection Card */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <PlugZap className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Claude Remote MCP Integration
              </h2>
              <p className="mt-0.5 text-sm text-slate-500">
                ClientFlow runs zero AI internally. Connect your Claude account to this remote MCP
                endpoint to create workspaces, tasks, and portals from natural language.
              </p>
            </div>
          </div>
        </div>

        {/* Endpoint & Token */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              MCP Streamable HTTP Endpoint
            </p>
            <div className="mt-2 flex items-center gap-2">
              <code className="flex-1 truncate rounded-lg bg-white border border-slate-200 px-2.5 py-1.5 text-xs text-slate-800">
                {mcpUrl}
              </code>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => copyText('url', mcpUrl, 'MCP URL')}
              >
                {copiedId === 'url' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              </Button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Organization MCP Token
              </p>
              <button
                type="button"
                onClick={() => setRotateOpen(true)}
                className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700"
              >
                <RefreshCw className="h-3 w-3" />
                Rotate
              </button>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <code className="flex-1 truncate rounded-lg bg-white border border-slate-200 px-2.5 py-1.5 text-xs text-slate-800">
                {showToken ? mcpToken : 'cf_mcp_••••••••••••••••••••••••'}
              </code>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowToken((v) => !v)}
                aria-label="Toggle token visibility"
              >
                {showToken ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => copyText('token', mcpToken, 'MCP token')}
              >
                {copiedId === 'token' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              </Button>
            </div>
          </div>
        </div>

        {/* Option 1: Claude Code */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Terminal className="h-4 w-4 text-slate-500" />
              Option 1: Claude Code (HTTP Transport)
            </h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => copyText('cli', claudeCodeCmd, 'Claude Code command')}
            >
              {copiedId === 'cli' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              Copy
            </Button>
          </div>
          <pre className="overflow-x-auto rounded-xl bg-slate-900 p-3.5 text-xs text-slate-100">
            <code>{claudeCodeCmd}</code>
          </pre>
        </div>

        {/* Option 2: Claude Desktop */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Option 2: Claude Desktop (claude_desktop_config.json)
            </h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => copyText('desktop', claudeDesktopJson, 'Claude Desktop config')}
            >
              {copiedId === 'desktop' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              Copy JSON
            </Button>
          </div>
          <pre className="overflow-x-auto rounded-xl bg-slate-900 p-3.5 text-xs text-slate-100">
            <code>{claudeDesktopJson}</code>
          </pre>
        </div>

        {/* Option 3: Tokenized URL for Custom Connectors */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Option 3: Claude Web Custom Connector (Tokenized URL)
            </h3>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => copyText('tokurl', tokenizedMcpUrl, 'Tokenized MCP URL')}
            >
              {copiedId === 'tokurl' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              Copy URL
            </Button>
          </div>
          <p className="text-xs text-slate-500">
            If your MCP client only accepts a single remote URL without custom headers, use this
            secret organization URL:
          </p>
          <code className="block overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
            {showToken ? tokenizedMcpUrl : `${backendOrigin}/mcp/t/cf_mcp_••••••••••••••••`}
          </code>
        </div>

        {/* Sample Prompt */}
        <div className="rounded-xl border border-brand-200 bg-brand-50/50 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-brand-900">
              Test Prompt for Claude
            </h3>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => copyText('prompt', SAMPLE_PROMPT, 'Sample prompt')}
            >
              {copiedId === 'prompt' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              Copy Prompt
            </Button>
          </div>
          <p className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed">
            {SAMPLE_PROMPT}
          </p>
        </div>
      </div>

      <ConfirmDialog
        open={rotateOpen}
        onClose={() => setRotateOpen(false)}
        onConfirm={handleRotateToken}
        loading={rotating}
        title="Rotate MCP Token"
        message="Rotating your MCP token immediately invalidates the previous token. You will need to update your Claude connector configuration with the new token."
        confirmLabel="Rotate Token"
      />
    </div>
  );
}
