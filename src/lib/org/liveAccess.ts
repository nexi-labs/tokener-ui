/**
 * The organization's own roles, groups and grants, held by the service (Agent OS routes under /access). The service checks what it can know: names, the permission list, a role or group in use.
 * It does not know the organization's people or tenants, so the console still checks that a person and a place exist before it asks.
 */
import { ApiError, http } from "@/lib/api/client";
import type { Grant, Group, Issue, OrgRole, ScopeKind } from "./roles";

type ServerRole = { id: string; name: string; description: string; permissions: string[]; scopes: string[]; createdAt: string; createdBy: string };
type ServerGroup = { id: string; name: string; description: string; members: string[]; createdAt: string; createdBy: string };
type ServerGrant = { id: string; subjectKind: "user" | "group"; subjectId: string; roleId: string; scopeType: ScopeKind; scopeId: string; createdAt: string; createdBy: string };
export type AccessMe = { role: string; permissions: string[]; userId: string };

const base = (org: string) => `/api/v1/orgs/${encodeURIComponent(org)}/agentos`;
const toRole = (r: ServerRole): OrgRole => ({ id: r.id, name: r.name, description: r.description, permissions: r.permissions, builtin: false, scopes: r.scopes as ScopeKind[], createdAt: r.createdAt, createdBy: r.createdBy });
const toGroup = (g: ServerGroup): Group => ({ id: g.id, name: g.name, description: g.description, members: g.members });
const toGrant = (g: ServerGrant): Grant => ({ id: g.id, subject: { kind: g.subjectKind, id: g.subjectId }, roleId: g.roleId, scope: { type: g.scopeType, id: g.scopeId || undefined }, createdAt: g.createdAt, createdBy: g.createdBy, source: "custom" });

export type LiveAccess = { roles: OrgRole[]; groups: Group[]; grants: Grant[]; me: AccessMe | null };
export const EMPTY_ACCESS: LiveAccess = { roles: [], groups: [], grants: [], me: null };

export async function loadAccess(org: string): Promise<LiveAccess> {
  const [roles, groups, grants, me] = await Promise.all([
    http.get<ServerRole[]>(`${base(org)}/access/roles`), http.get<ServerGroup[]>(`${base(org)}/access/groups`), http.get<ServerGrant[]>(`${base(org)}/access/grants`), http.get<AccessMe>(`${base(org)}/me`),
  ]);
  return { roles: roles.map(toRole), groups: groups.map(toGroup), grants: grants.map(toGrant), me };
}

export type Result = { ok: true } | { ok: false; error: string; issues: Issue[] };
const bad = (e: unknown): Result => { const m = e instanceof ApiError ? e.message : "That could not be saved."; return { ok: false, error: m, issues: [{ level: "error", message: m }] }; };
async function run(fn: () => Promise<unknown>): Promise<Result> { try { await fn(); return { ok: true }; } catch (e) { return bad(e); } }

export const liveAccess = {
  createRole: (org: string, r: OrgRole) => run(() => http.post(`${base(org)}/access/roles`, { id: r.id, name: r.name, description: r.description, permissions: r.permissions, scopes: r.scopes })),
  saveRole: (org: string, r: OrgRole) => run(() => http.put(`${base(org)}/access/roles/${encodeURIComponent(r.id)}`, { name: r.name, description: r.description, permissions: r.permissions, scopes: r.scopes })),
  deleteRole: (org: string, id: string) => run(() => http.delete(`${base(org)}/access/roles/${encodeURIComponent(id)}`)),
  createGroup: (org: string, g: Group) => run(() => http.post(`${base(org)}/access/groups`, { id: g.id, name: g.name, description: g.description, members: g.members })),
  saveGroup: (org: string, g: Group) => run(() => http.put(`${base(org)}/access/groups/${encodeURIComponent(g.id)}`, { name: g.name, description: g.description, members: g.members })),
  deleteGroup: (org: string, id: string) => run(() => http.delete(`${base(org)}/access/groups/${encodeURIComponent(id)}`)),
  grant: (org: string, g: Pick<Grant, "subject" | "roleId" | "scope">) => run(() => http.post(`${base(org)}/access/grants`, { subjectKind: g.subject.kind, subjectId: g.subject.id, roleId: g.roleId, scopeType: g.scope.type, scopeId: g.scope.id ?? "" })),
  revoke: (org: string, id: string) => run(() => http.delete(`${base(org)}/access/grants/${encodeURIComponent(id)}`)),
};
