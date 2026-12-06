/**
 * Project hierarchy (plan E16): pure rules shared by the main process and
 * the renderer. A project and three levels of subprojects, as the original
 * (decision 19; decision 8 had two). Stored data
 * is never trusted to be acyclic: a project whose parent is missing, or
 * that sits in a cycle, is shown at the top level.
 */

/** Levels of a project tree: a top-level project is level 1 (root + 3). */
export const MAX_PROJECT_LEVELS = 4

export interface ProjectNodeLike {
  id: string
  parentId: string | null
  childOrder: number
  createdAt?: string
}

export interface ProjectRow<P extends ProjectNodeLike> {
  node: P
  /** 0 for a top-level project. */
  depth: number
  /** Effective parent: null when the stored parent is missing or cyclic. */
  parentId: string | null
  hasChildren: boolean
  collapsed: boolean
}

export type ProjectMoveProblem = 'parentNotFound' | 'cycle' | 'tooDeep'

function compareSiblings(a: ProjectNodeLike, b: ProjectNodeLike): number {
  return a.childOrder - b.childOrder || (a.createdAt ?? '').localeCompare(b.createdAt ?? '')
}

/**
 * Effective parent of each project: the stored one when it is in `projects`
 * and the chain above it ends at the top without a cycle; otherwise null.
 */
export function effectiveParents<P extends ProjectNodeLike>(projects: readonly P[]): Map<string, string | null> {
  const byId = new Map(projects.map((project) => [project.id, project]))
  const result = new Map<string, string | null>()
  for (const project of projects) {
    const parentId = project.parentId && byId.has(project.parentId) ? project.parentId : null
    if (!parentId) {
      result.set(project.id, null)
      continue
    }
    const seen = new Set<string>([project.id])
    let current: string | null = parentId
    let cyclic = false
    while (current) {
      if (seen.has(current)) {
        cyclic = true
        break
      }
      seen.add(current)
      const next: string | null = byId.get(current)?.parentId ?? null
      current = next && byId.has(next) ? next : null
    }
    result.set(project.id, cyclic ? null : parentId)
  }
  return result
}

function childrenMap<P extends ProjectNodeLike>(
  projects: readonly P[],
  parents: Map<string, string | null>
): Map<string | null, P[]> {
  const children = new Map<string | null, P[]>()
  for (const project of projects) {
    const parentId = parents.get(project.id) ?? null
    const list = children.get(parentId) ?? []
    list.push(project)
    children.set(parentId, list)
  }
  for (const list of children.values()) list.sort(compareSiblings)
  return children
}

/**
 * Projects in tree order (each parent before its children, siblings by
 * `childOrder`). The children of a collapsed project are left out.
 */
export function buildProjectRows<P extends ProjectNodeLike>(
  projects: readonly P[],
  collapsed: ReadonlySet<string> = new Set()
): ProjectRow<P>[] {
  const parents = effectiveParents(projects)
  const children = childrenMap(projects, parents)
  const rows: ProjectRow<P>[] = []
  const visit = (parentId: string | null, depth: number): void => {
    for (const node of children.get(parentId) ?? []) {
      const hasChildren = (children.get(node.id)?.length ?? 0) > 0
      const isCollapsed = hasChildren && collapsed.has(node.id)
      rows.push({ node, depth, parentId, hasChildren, collapsed: isCollapsed })
      if (hasChildren && !isCollapsed) visit(node.id, depth + 1)
    }
  }
  visit(null, 0)
  return rows
}

/** Ids of every project under `id` (not `id` itself), in tree order. */
export function projectDescendantIds(projects: readonly ProjectNodeLike[], id: string): string[] {
  const children = childrenMap(projects, effectiveParents(projects))
  const result: string[] = []
  const visit = (parentId: string): void => {
    for (const child of children.get(parentId) ?? []) {
      result.push(child.id)
      visit(child.id)
    }
  }
  visit(id)
  return result
}

/** Ancestors of `id`, from the top-level project down to its parent. */
export function projectAncestors<P extends ProjectNodeLike>(projects: readonly P[], id: string): P[] {
  const byId = new Map(projects.map((project) => [project.id, project]))
  const parents = effectiveParents(projects)
  const result: P[] = []
  let current = parents.get(id) ?? null
  while (current) {
    const project = byId.get(current)
    if (!project) break
    result.unshift(project)
    current = parents.get(current) ?? null
  }
  return result
}

/** Level of `id` (1 = top level). */
export function projectLevel(projects: readonly ProjectNodeLike[], id: string): number {
  return projectAncestors(projects, id).length + 1
}

/** Levels from `id` down to its deepest descendant (a leaf is 1). */
export function projectHeight(projects: readonly ProjectNodeLike[], id: string): number {
  const children = childrenMap(projects, effectiveParents(projects))
  const height = (parentId: string): number =>
    1 + Math.max(0, ...(children.get(parentId) ?? []).map((child) => height(child.id)))
  return height(id)
}

/**
 * Why `parentId` cannot be the new parent of `id` (null for a project
 * being created), or null when it can. `projects` are the active ones.
 */
export function projectMoveProblem(
  projects: readonly ProjectNodeLike[],
  id: string | null,
  parentId: string | null
): ProjectMoveProblem | null {
  if (parentId === null) return null
  if (!projects.some((project) => project.id === parentId)) return 'parentNotFound'
  if (id && (parentId === id || projectDescendantIds(projects, id).includes(parentId))) {
    return 'cycle'
  }
  const height = id && projects.some((project) => project.id === id) ? projectHeight(projects, id) : 1
  if (projectLevel(projects, parentId) + height > MAX_PROJECT_LEVELS) return 'tooDeep'
  return null
}

/** Projects that can be the parent of `id` (or of a new project when null). */
export function parentCandidates<P extends ProjectNodeLike>(
  projects: readonly P[],
  id: string | null
): P[] {
  return buildProjectRows(projects)
    .map((row) => row.node)
    .filter((project) => projectMoveProblem(projects, id, project.id) === null)
}

/** Label for a native `<option>`: the name indented by its depth. */
export function indentedName(name: string, depth: number): string {
  return `${'   '.repeat(depth)}${name}`
}
