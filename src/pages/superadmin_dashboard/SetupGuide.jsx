import { useEffect, useMemo, useState } from 'react'
import Icon from '../../components/Icon.jsx'
import { isApiConfigured } from '../../services/apiClient.js'
import { managementApi } from '../../services/managementApi.js'
import { apiItems } from '../../services/useApiResource.js'
import '../../styles/superadmin-setup-guide.css'

const guideKey = (userId) => `78requests-superadmin-setup:${userId}`

function readGuideState(key) {
  try {
    return window.localStorage.getItem(key) || ''
  } catch {
    return ''
  }
}

function writeGuideState(key, value) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // The guide still works for this visit if storage is unavailable.
  }
}

function normalized(value) {
  return String(value || '').trim().toLowerCase()
}

function isPeopleOperations(name) {
  const value = normalized(name)
  return ['hr', 'human resources'].includes(value) || /\bpeople\s*(?:(?:&|and)\s*)?operations\b/.test(value)
}

function personRole(person) {
  return person.role || person.roleName || person.roles?.[0]?.name || person.roles?.[0] || ''
}

function SetupGuide({ currentUser, onNavigate, onInvite, refreshKey }) {
  const userKey = currentUser?.id || currentUser?.email || 'super-admin'
  const storageKey = useMemo(() => guideKey(userKey), [userKey])
  const [guideState, setGuideState] = useState(() => readGuideState(storageKey))
  const [retryKey, setRetryKey] = useState(0)
  const [snapshot, setSnapshot] = useState({ loading: true, errors: [], users: null, departments: null, roles: null, rules: null, hierarchies: null })

  useEffect(() => {
    if (!isApiConfigured()) {
      setSnapshot({ loading: false, errors: ['Setup checks need an API connection.'], users: null, departments: null, roles: null, rules: null, hierarchies: null })
      return undefined
    }

    let active = true
    setSnapshot((current) => ({ ...current, loading: true }))

    async function loadSetupState() {
      const results = await Promise.allSettled([
        managementApi.listUsers({ page: 1, pageSize: 100 }),
        managementApi.listManagedDepartments({ active: true }),
        managementApi.listRoles(),
        managementApi.listApprovalRules(),
      ])
      const [usersResult, departmentsResult, rolesResult, rulesResult] = results
      const users = usersResult.status === 'fulfilled' ? apiItems(usersResult.value) : null
      const departments = departmentsResult.status === 'fulfilled' ? apiItems(departmentsResult.value) : null
      const roles = rolesResult.status === 'fulfilled' ? apiItems(rolesResult.value) : null
      const rules = rulesResult.status === 'fulfilled' ? apiItems(rulesResult.value) : null
      const hierarchyResults = departments
        ? await Promise.allSettled(departments.map((department) => managementApi.getDepartmentApprovalHierarchy(department.id)))
        : null
      const hierarchies = hierarchyResults?.map((result) => result.status === 'fulfilled' ? result.value : null) ?? null
      const errors = []
      if (users === null) errors.push('People could not be checked.')
      if (departments === null) errors.push('Departments could not be checked.')
      if (roles === null) errors.push('Role permissions could not be checked.')
      if (rules === null || hierarchyResults?.some((result) => result.status === 'rejected')) errors.push('The approval setup could not be fully checked.')

      if (active) setSnapshot({ loading: false, errors, users, departments, roles, rules, hierarchies })
    }

    loadSetupState().catch(() => {
      if (active) setSnapshot({ loading: false, errors: ['Setup checks could not be loaded. Refresh and try again.'], users: null, departments: null, roles: null, rules: null, hierarchies: null })
    })

    return () => { active = false }
  }, [currentUser?.id, refreshKey, retryKey])

  const tasks = useMemo(() => {
    const users = snapshot.users
    const invitedOrActive = (person) => ['invited', 'active'].includes(normalized(person.status))
    const employees = users?.filter((person) => normalized(personRole(person)) === 'employee') || []
    const hrHeadExists = users?.some((person) =>
      normalized(personRole(person)) === 'head of department' &&
      isPeopleOperations(person.department || person.departmentName) &&
      invitedOrActive(person),
    )
    const peopleOperationsDepartment = snapshot.departments?.some((department) => isPeopleOperations(department.name))
    const rolesReady = snapshot.roles?.length > 0 && snapshot.roles.every((role) => Array.isArray(role.permissions) && role.permissions.length > 0)
    const allDepartmentsHaveLadders = Boolean(
      snapshot.departments?.length &&
      snapshot.hierarchies?.length === snapshot.departments.length &&
      snapshot.hierarchies.every((hierarchy) => (hierarchy?.rungs || []).length > 0),
    )
    const hasActiveRule = snapshot.rules?.some((rule) => rule.isActive !== false)
    const hasExplicitAmountLimit = Boolean(
      snapshot.rules?.some((rule) => Number(rule.minAmount || 0) > 0 || rule.maxAmount != null) ||
      snapshot.hierarchies?.some((hierarchy) => hierarchy?.rungs?.some((rung) => rung.approvalLimit != null)),
    )

    return [
      {
        id: 'hr-lead',
        title: 'Invite your HR Head of Department',
        description: 'Start with the People Operations HOD, who can onboard the team.',
        done: users === null ? null : Boolean(hrHeadExists),
        actionLabel: 'Invite HR lead',
        action: () => onInvite({
          departmentName: 'People Operations',
          roleName: 'Head of Department',
          title: 'Invite your HR Head of Department',
        }),
      },
      {
        id: 'departments',
        title: 'Confirm your departments',
        description: 'Make sure People Operations and the other teams are listed.',
        done: snapshot.departments === null ? null : Boolean(snapshot.departments.length && peopleOperationsDepartment),
        actionLabel: 'Review departments',
        action: () => onNavigate('roles', 'Organisation'),
      },
      {
        id: 'permissions',
        title: 'Review role permissions',
        description: 'Check what each role can do before the team signs in.',
        done: snapshot.roles === null ? null : Boolean(rolesReady),
        actionLabel: 'Review permissions',
        action: () => onNavigate('roles', 'Permissions'),
      },
      {
        id: 'workflow',
        title: 'Set approval steps and limits',
        description: 'Check each department’s ladder, request rules, and amount limits.',
        done: snapshot.departments === null || snapshot.rules === null || snapshot.hierarchies === null
          ? null
          : Boolean(allDepartmentsHaveLadders && hasActiveRule && hasExplicitAmountLimit),
        actionLabel: 'Configure workflow',
        action: () => onNavigate('roles', 'Workflow'),
      },
      {
        id: 'first-invite',
        title: 'HR onboards your first team member',
        description: 'Your HR lead can invite the first employee once their account is active.',
        done: users === null ? null : employees.some(invitedOrActive),
        actionLabel: 'View team members',
        action: () => onNavigate('users'),
      },
      {
        id: 'first-join',
        title: 'First employee joins',
        description: 'Complete when an employee accepts HR’s invitation.',
        done: users === null ? null : employees.some((person) => normalized(person.status) === 'active'),
        actionLabel: 'View team members',
        action: () => onNavigate('users'),
      },
    ]
  }, [snapshot, onInvite, onNavigate])

  const doneCount = tasks.filter((task) => task.done === true).length
  const allDone = !snapshot.loading && tasks.length > 0 && doneCount === tasks.length

  useEffect(() => {
    if (allDone) {
      writeGuideState(storageKey, 'complete')
      setGuideState('complete')
    }
  }, [allDone, storageKey])

  function dismiss() {
    writeGuideState(storageKey, 'dismissed')
    setGuideState('dismissed')
  }

  if (guideState || allDone) return null

  return (
    <section className="sa-setup-guide" aria-labelledby="sa-setup-guide-title">
      <header className="sa-setup-guide-heading">
        <div>
          <h2 id="sa-setup-guide-title">Set up 78 Requests</h2>
          <p>Six steps to get your team ready to request and approve spend.</p>
        </div>
        <div className="sa-setup-guide-heading-actions">
          <span className="sa-setup-guide-count" aria-live="polite">{doneCount} of {tasks.length} done</span>
          <button type="button" className="sa-setup-guide-dismiss" onClick={dismiss} aria-label="Dismiss setup guide" title="Dismiss setup guide">
            <Icon name="close" size={17} />
          </button>
        </div>
      </header>

      <div className="sa-setup-guide-progress" role="progressbar" aria-label="Setup progress" aria-valuemin={0} aria-valuemax={tasks.length} aria-valuenow={doneCount}>
        <span style={{ width: `${tasks.length ? (doneCount / tasks.length) * 100 : 0}%` }} />
      </div>

      <div className="sa-setup-guide-grid">
        {tasks.map((task, index) => {
          const status = task.done === true ? 'Done' : task.done === null ? 'Check setup' : 'To do'
          return (
            <button
              type="button"
              className={`sa-setup-guide-task${task.done === true ? ' is-done' : ''}${task.done === null ? ' is-unknown' : ''}`}
              key={task.id}
              onClick={task.action}
              aria-label={`${task.title}. ${status}. ${task.actionLabel}.`}
            >
              <span className="sa-setup-guide-number" aria-hidden="true">
                {task.done === true ? <Icon name="check" size={17} /> : index + 1}
              </span>
              <span className="sa-setup-guide-task-copy">
                <b>{task.title}</b>
                <small>{task.description}</small>
              </span>
              <span className={`sa-setup-guide-status${task.done === true ? ' is-done' : ''}${task.done === null ? ' is-unknown' : ''}`}>
                <span aria-hidden="true" />{status}
              </span>
            </button>
          )
        })}
      </div>

      {snapshot.errors.length > 0 && (
        <div className="sa-setup-guide-error" role="status">
          <span>{snapshot.errors[0]}</span>
          <button type="button" onClick={() => setRetryKey((key) => key + 1)} disabled={snapshot.loading}>
            {snapshot.loading ? 'Checking…' : 'Retry checks'}
          </button>
        </div>
      )}
    </section>
  )
}

export default SetupGuide
