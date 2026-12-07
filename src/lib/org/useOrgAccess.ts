"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useIamAdmin } from "@/lib/iam/useIamAdmin";
import type { IamUser } from "@/lib/iam/admin";
import { builtinRoles, grantsOfGroup, peopleGrants, validateDeleteRole, validateGrant, validateGroup, validateRevoke, validateRole, type Ctx, type Grant, type Group, type Issue, type OrgRole, type Tree } from "./roles";
import { setOrgState, useOrgState } from "./store";
import { EMPTY_ACCESS, liveAccess, loadAccess, type LiveAccess } from "./liveAccess";
import { useOrgDirectory } from "./useOrgDirectory";

export type Outcome = { ok: true } | { ok: false; error: string; issues: Issue[] };
const fail = (issues: Issue[]): Outcome => ({ ok: false, error: issues.find((i) => i.level === "error")?.message ?? "That could not be saved.", issues });
const uid = (p: string) => `${p}-${Math.random().toString(36).slice(2, 8)}`;

/**
 * Roles, groups and grants for the organization, with the actions that change them. Built-in role holders are read from People and access.
 * Custom roles, groups and grants are held by the service when signed in (an organization admin may change them) and live in the sample store in the sample workspace.
 * Every action answers later, because a signed-in change is a call to the service.
 */
export function useOrgAccess() {
  const { admin, orgId, orgName, selfId, sample } = useIamAdmin();
  const { dir, loading: dirLoading, error: dirError } = useOrgDirectory();
  const org = useOrgState();
  const [info, setInfo] = useState<Awaited<ReturnType<NonNullable<typeof admin>["roles"]>> | null>(null);
  const [users, setUsers] = useState<IamUser[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [server, setServer] = useState<LiveAccess>(EMPTY_ACCESS);
  const [serverReady, setServerReady] = useState(false);
  const reloadServer = useCallback(async () => {
    if (sample || !orgId) return;
    try { setServer(await loadAccess(orgId)); setServerReady(true); setProblem(null); } catch (e) { setProblem(e instanceof Error ? e.message : "Your organization's roles could not be loaded."); setServerReady(true); }
  }, [sample, orgId]);
  useEffect(() => { void reloadServer(); }, [reloadServer]);

  useEffect(() => {
    if (!admin || !orgId) return; let live = true;
    Promise.all([admin.roles(), admin.users({ size: 200 })]).then(([r, u]) => { if (live) { setInfo(r); setUsers(u.content); setProblem(null); } })
      .catch((e) => { if (live) setProblem(e instanceof Error ? e.message : "Roles could not be loaded."); });
    return () => { live = false; };
  }, [admin, orgId, dir.people.length]);

  const tree = useMemo<Tree>(() => ({ tenants: dir.tenants, departments: dir.departments, projects: dir.projects.map((p) => ({ id: p.id, departmentId: p.departmentId, name: p.name })) }), [dir]);
  const builtin = useMemo(() => (info ? builtinRoles(info) : []), [info]);
  const mineRoles = sample ? org.roles : server.roles;
  const roles = useMemo(() => [...builtin, ...mineRoles], [builtin, mineRoles]);
  const groups = sample ? org.groups : server.groups;
  const fromPeople = useMemo(() => (users && orgId ? peopleGrants(users, orgId) : []), [users, orgId]);
  const mineGrants = sample ? org.grants : server.grants;
  const grants = useMemo(() => [...fromPeople, ...mineGrants], [fromPeople, mineGrants]);
  const ctx: Ctx = useMemo(() => ({ roles, groups, grants, people: dir.people, tree, actorId: selfId ?? "" }), [roles, groups, grants, dir.people, tree, selfId]);
  const ready = !!info && !!users && !dirLoading && (sample || serverReady);
  const editable = sample || server.me?.role === "admin";

  const saveRole = useCallback(async (r: OrgRole): Promise<Outcome> => {
    const issues = validateRole(r, roles); if (issues.some((i) => i.level === "error")) return fail(issues);
    if (!sample) { const isNew = !server.roles.some((x) => x.id === r.id); const o = isNew ? await liveAccess.createRole(orgId!, r) : await liveAccess.saveRole(orgId!, r); if (o.ok) await reloadServer(); return o; }
    const now = new Date().toISOString(); const exists = org.roles.some((x) => x.id === r.id);
    setOrgState({ roles: exists ? org.roles.map((x) => (x.id === r.id ? { ...r, createdAt: x.createdAt, createdBy: x.createdBy } : x)) : [...org.roles, { ...r, builtin: false, createdAt: now, createdBy: "You" }] });
    return { ok: true };
  }, [roles, org.roles, sample, server.roles, orgId, reloadServer]);
  const deleteRole = useCallback(async (id: string): Promise<Outcome> => {
    const issues = validateDeleteRole(id, ctx); if (issues.length) return fail(issues);
    if (!sample) { const o = await liveAccess.deleteRole(orgId!, id); if (o.ok) await reloadServer(); return o; }
    setOrgState({ roles: org.roles.filter((r) => r.id !== id) }); return { ok: true };
  }, [ctx, org.roles, sample, orgId, reloadServer]);
  const saveGroup = useCallback(async (g: Group): Promise<Outcome> => {
    const issues = validateGroup(g, { groups, people: dir.people }); if (issues.some((i) => i.level === "error")) return fail(issues);
    if (!sample) { const isNew = !server.groups.some((x) => x.id === g.id); const o = isNew ? await liveAccess.createGroup(orgId!, g) : await liveAccess.saveGroup(orgId!, g); if (o.ok) await reloadServer(); return o; }
    setOrgState({ groups: org.groups.some((x) => x.id === g.id) ? org.groups.map((x) => (x.id === g.id ? g : x)) : [...org.groups, g] }); return { ok: true };
  }, [groups, dir.people, org.groups, sample, server.groups, orgId, reloadServer]);
  const deleteGroup = useCallback(async (id: string): Promise<Outcome> => {
    const n = grantsOfGroup(id, grants).length;
    if (n) return fail([{ level: "error", message: `${n} ${n === 1 ? "grant gives" : "grants give"} this group a role. Remove ${n === 1 ? "it" : "them"} first, so nobody loses access without you meaning it.` }]);
    if (!sample) { const o = await liveAccess.deleteGroup(orgId!, id); if (o.ok) await reloadServer(); return o; }
    setOrgState({ groups: org.groups.filter((g) => g.id !== id) }); return { ok: true };
  }, [grants, org.groups, sample, orgId, reloadServer]);
  const grant = useCallback(async (g: Pick<Grant, "subject" | "roleId" | "scope">): Promise<Outcome> => {
    const issues = validateGrant(g, ctx); if (issues.some((i) => i.level === "error")) return fail(issues);
    if (!sample) { const o = await liveAccess.grant(orgId!, g); if (o.ok) await reloadServer(); return o; }
    setOrgState({ grants: [...org.grants, { ...g, id: uid("cg"), createdAt: new Date().toISOString(), createdBy: dir.people.find((p) => p.id === selfId)?.name ?? "You", source: "custom" }] }); return { ok: true };
  }, [ctx, org.grants, dir.people, selfId, sample, orgId, reloadServer]);
  const revoke = useCallback(async (id: string): Promise<Outcome> => {
    const issues = validateRevoke(id, ctx); if (issues.length) return fail(issues);
    if (!sample) { const o = await liveAccess.revoke(orgId!, id); if (o.ok) await reloadServer(); return o; }
    setOrgState({ grants: org.grants.filter((g) => g.id !== id) }); return { ok: true };
  }, [ctx, org.grants, sample, orgId, reloadServer]);

  return { ctx, dir, orgId, orgName: orgName ?? dir.orgName ?? "The organization", ready, problem: problem ?? dirError, editable, builtin, custom: mineRoles, saveRole, deleteRole, saveGroup, deleteGroup, grant, revoke };
}
