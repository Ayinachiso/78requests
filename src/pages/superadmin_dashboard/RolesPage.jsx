import { useEffect, useState } from "react";
import PageHeader from "../../components/PageHeader.jsx";
import Panel from "../../components/Panel.jsx";
import Icon from "../../components/Icon.jsx";
import PermissionsMatrixPreview from "./PermissionsMatrixPreview.jsx";
import DelegationTab from "./DelegationTab.jsx";
import { useActionDialog } from "../../components/useActionDialog.jsx";
import { useDialogAccessibility } from "../../components/useDialogAccessibility.js";
import FeedbackToast from "../../components/FeedbackToast.jsx";
import { cleanAmount, formatAmount } from "../../components/CommaAmountField.jsx";
import {
  isApiConfigured,
  userFacingErrorMessage,
} from "../../services/apiClient.js";
import { managementApi } from "../../services/managementApi.js";
import { passkeyApi } from "../../services/passkeyApi.js";
import { apiItems } from "../../services/useApiResource.js";
import {
  isPeopleOperationsDepartment,
  isRetiredRoleName,
  managedRolesFrom,
} from "../../utils/managedRoles.js";
import "../../styles/roles-workflow.css";

const tabs = [
  "Organisation",
  "Permissions",
  "Workflow",
  "Delegation",
];

const formatNaira = (value) =>
  new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 2,
  }).format(Number(value || 0));
function roleTabsFor(scope, currentUser) {
  if (scope === "superadmin") return tabs;
  const permissions = new Set(Array.isArray(currentUser?.permissions) ? currentUser.permissions : []);
  return [
    ...(permissions.has("hr_access") ? ["Organisation"] : []),
    ...(permissions.has("manage_roles") ? ["Permissions"] : []),
    ...(permissions.has("configure_workflow") ? ["Workflow"] : []),
    ...(permissions.has("hr_access") && (permissions.has("configure_workflow") || currentUser?.canApprove) ? ["Delegation"] : []),
  ];
}

function RolesPage({ scope = "superadmin", onInvite, currentUser, initialTab = "Organisation" }) {
  const { confirm, prompt, dialog } = useActionDialog();
  const visibleTabs = roleTabsFor(scope, currentUser);
  const permissionsSet = new Set(Array.isArray(currentUser?.permissions) ? currentUser.permissions : []);
  const canManagePeople = scope === "superadmin" || permissionsSet.has("hr_access");
  const canManageRoles = scope === "superadmin" || permissionsSet.has("manage_roles");
  const canConfigureWorkflow = scope === "superadmin" || permissionsSet.has("configure_workflow");
  const canViewDelegations = scope === "superadmin" || (canManagePeople && (canConfigureWorkflow || currentUser?.canApprove === true));
  const [activeTab, setActiveTab] = useState(() => visibleTabs.includes(initialTab) ? initialTab : visibleTabs[0] || "Workflow");
  const [departments, setDepartments] = useState([]);
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [roleOptions, setRoleOptions] = useState([]);
  const [users, setUsers] = useState([]);
  const [rules, setRules] = useState([]);
  const [delegations, setDelegations] = useState([]);
  const [delegationError, setDelegationError] = useState("");
  const [hierarchies, setHierarchies] = useState([]);
  const [errors, setErrors] = useState([]);
  const [loading, setLoading] = useState(isApiConfigured());
  const [notice, setNotice] = useState("");
  const [categoryEdits, setCategoryEdits] = useState({});
  const [categoryEditingId, setCategoryEditingId] = useState("");
  const [savingCategory, setSavingCategory] = useState("");
  const [roleEdits, setRoleEdits] = useState({});
  const [ruleForm, setRuleForm] = useState(null);
  const [ruleFormAmountFocused, setRuleFormAmountFocused] = useState("");
  const [approvalLimitFocused, setApprovalLimitFocused] = useState("");
  const [delegationForm, setDelegationForm] = useState(null);
  const [busyId, setBusyId] = useState("");
  const [hierarchyEdits, setHierarchyEdits] = useState({});
  const [approvalLaddersOpen, setApprovalLaddersOpen] = useState(false);
  const [selectedRuleCategoryId, setSelectedRuleCategoryId] = useState("");
  const [ruleAmount, setRuleAmount] = useState("850000");
  const [ruleAmountFocused, setRuleAmountFocused] = useState(false);
  const [approvalPreview, setApprovalPreview] = useState([]);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [previewError, setPreviewError] = useState("");
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryDescription, setNewCategoryDescription] = useState("");
  const [categoryFormOpen, setCategoryFormOpen] = useState(false);
  const [categoryBusy, setCategoryBusy] = useState(false);
  const [categoryDeleteBusyId, setCategoryDeleteBusyId] = useState("");
  const [departmentName, setDepartmentName] = useState("");
  const [departmentBusy, setDepartmentBusy] = useState(false);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState("");
  const [selectedRuleDepartmentId, setSelectedRuleDepartmentId] = useState("");
  const [permissionsDepartmentId, setPermissionsDepartmentId] = useState("");
  const [departmentFormOpen, setDepartmentFormOpen] = useState(false);
  const [departmentError, setDepartmentError] = useState("");
  const [departmentRestoreTarget, setDepartmentRestoreTarget] = useState(null);
  const [departmentMoveRequest, setDepartmentMoveRequest] = useState(null);
  const [departmentMoveBusy, setDepartmentMoveBusy] = useState(false);
  const [newRolePermissions, setNewRolePermissions] = useState([]);

  useEffect(() => {
    const nextTab = visibleTabs.includes(initialTab) ? initialTab : visibleTabs[0] || "Workflow";
    if (nextTab !== activeTab) setActiveTab(nextTab);
  }, [initialTab, scope, currentUser?.canApprove, currentUser?.permissions?.join(",")]);

  function closeDepartmentDrawer() {
    setDepartmentFormOpen(false);
    setDepartmentName("");
    setDepartmentError("");
    setDepartmentRestoreTarget(null);
  }
  const approvalLaddersDialogRef = useDialogAccessibility({
    open: approvalLaddersOpen,
    onEscape: () => setApprovalLaddersOpen(false),
  });
  const departmentDialogRef = useDialogAccessibility({
    open: departmentFormOpen && scope === "superadmin",
    onEscape: closeDepartmentDrawer,
  });
  const departmentMoveDialogRef = useDialogAccessibility({
    open: Boolean(departmentMoveRequest) && scope === "superadmin",
    onEscape: () => !departmentMoveBusy && setDepartmentMoveRequest(null),
  });

  useEffect(() => {
    if (!isApiConfigured()) return undefined;
    let active = true;
    async function loadWorkflow() {
      const keys = [];
      const tasks = [];
      const addTask = (key, task) => { keys.push(key); tasks.push(task); };
      addTask("departments", scope === "admin" ? managementApi.listDepartments() : managementApi.listManagedDepartments({ active: true }));
      if (canManageRoles) {
        addTask("roles", managementApi.listRoles());
        addTask("permissions", managementApi.listPermissions());
      }
      if (canConfigureWorkflow) {
        addTask("categories", managementApi.listRequestCategories());
        addTask("rules", managementApi.listApprovalRules());
        addTask("roleOptions", managementApi.listRoleOptions());
      }
      if (canViewDelegations) addTask("delegations", managementApi.listDelegations());
      if (canManagePeople) addTask("users", managementApi.listUsers({ status: "Active", page: 1, pageSize: 100 }));
      const results = await Promise.allSettled(tasks);
      if (!active) return;
      const resultByKey = Object.fromEntries(keys.map((key, index) => [key, results[index]]));
      const failures = [];
      const read = (result, label, setter) => {
        if (!result) return;
        if (result.status === "fulfilled") setter(apiItems(result.value));
        else
          failures.push(
            `${label}: ${result.reason?.message || "could not be loaded"}`,
          );
      };
      read(resultByKey.departments, "Departments", setDepartments);
      read(resultByKey.roles, "Roles", (result) => setRoles(managedRolesFrom(result)));
      read(resultByKey.permissions, "Permissions", setPermissions);
      read(resultByKey.categories, "Request categories", setCategories);
      read(resultByKey.rules, "Approval rules", setRules);
      read(resultByKey.delegations, "Delegations", setDelegations);
      if (resultByKey.roleOptions?.status === "fulfilled") setRoleOptions(apiItems(resultByKey.roleOptions.value));
      if (resultByKey.users?.status === "fulfilled") setUsers(apiItems(resultByKey.users.value));
      const departmentRows = resultByKey.departments?.status === "fulfilled" ? apiItems(resultByKey.departments.value) : [];
      setPermissionsDepartmentId((current) => {
        if (current && departmentRows.some((department) => String(department.id) === String(current))) return current;
        return String(departmentRows.find((department) => department.name?.trim().toLowerCase() === "engineering")?.id || departmentRows[0]?.id || "");
      });
      setSelectedRuleDepartmentId((current) => {
        if (current && departmentRows.some((department) => String(department.id) === String(current))) return current;
        return String(departmentRows.find((department) => department.name?.trim().toLowerCase() === "engineering")?.id || departmentRows[0]?.id || "");
      });
      setSelectedDepartmentId(
        (current) => current || departmentRows[0]?.id || "",
      );
      const categoryRows = resultByKey.categories?.status === "fulfilled" ? apiItems(resultByKey.categories.value) : [];
      setSelectedRuleCategoryId(
        (current) =>
          current ||
          categoryRows.find((category) => category.isActive !== false)?.id ||
          "",
      );
      const hierarchyResults = canConfigureWorkflow ? await Promise.allSettled(
        departmentRows.map((department) => managementApi.getDepartmentApprovalHierarchy(department.id)),
      ) : [];
      if (!active) return;
      const loadedHierarchies = [];
      hierarchyResults.forEach((result, index) => {
        if (result.status === "fulfilled") {
          loadedHierarchies.push({
            ...result.value,
            departmentId:
              result.value?.departmentId || departmentRows[index].id,
            departmentName: departmentRows[index].name,
          });
        } else
          failures.push(
            `Approval hierarchy for ${departmentRows[index].name}: ${result.reason?.message || "could not be loaded"}`,
          );
      });
      setHierarchies(loadedHierarchies);
      setErrors(failures);
      setLoading(false);
    }
    loadWorkflow().catch((error) => {
      if (active) {
        setErrors([error?.message || "Could not load workflow data."]);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [scope, canManagePeople, canManageRoles, canConfigureWorkflow, canViewDelegations]);

  const selectedDepartment = departments.find(
    (department) => String(department.id) === String(selectedDepartmentId),
  );
  const selectedRuleDepartment = departments.find(
    (department) => String(department.id) === String(selectedRuleDepartmentId),
  );
  const isSystemAdminDepartment = (department) =>
    String(department?.name || "").trim().toLowerCase() === "admin";
  const permissionsDepartment = departments.find(
    (department) => String(department.id) === String(permissionsDepartmentId),
  );
  const rolesForPermissionsDepartment = permissionsDepartment
    ? (() => {
        if (!canConfigureWorkflow && !canManagePeople) return roles;
        const departmentRoleIds = new Set(
          (hierarchies.find((item) => String(item.departmentId) === String(permissionsDepartmentId))?.rungs || [])
            .map((rung) => String(rung.roleId || rung.role?.id || ""))
            .filter(Boolean),
        );
        const departmentRoleNames = new Set(
          users
            .filter((person) => String(person.department || person.departmentName || "").toLowerCase() === String(permissionsDepartment.name || "").toLowerCase())
            .map((person) => String(person.role || person.roleName || "").toLowerCase())
            .filter(Boolean),
        );
        return roles.filter((role) => departmentRoleIds.has(String(role.id)) || departmentRoleNames.has(String(role.name || "").toLowerCase()));
      })()
    : [];
  const permissionsDepartmentPicker = (
    <label className="pm-department-picker" title="Choose a department to review its roles and access rules.">
      <span>Department</span>
      <select
        className="pm-department-select"
        aria-label="Filter roles by department"
        value={permissionsDepartmentId}
        onChange={(event) => {
          setPermissionsDepartmentId(event.target.value);
          setRoleEdits({});
          setNewRolePermissions([]);
          setNotice("");
          setErrors([]);
        }}
        disabled={loading || !departments.length}
      >
        {departments.map((department) => <option key={department.id} value={String(department.id)}>{department.name}</option>)}
      </select>
    </label>
  );
  const summaryPeople = selectedDepartment
    ? users.filter(
        (person) =>
          String(
            person.department || person.departmentName || "",
          ).toLowerCase() === selectedDepartment.name?.toLowerCase(),
      )
    : [];
  const getDepartmentPeopleCount = (department) => {
    const apiCount = department?.peopleInDepartment ?? department?.userCount;
    if (
      apiCount !== undefined &&
      apiCount !== null &&
      Number.isFinite(Number(apiCount))
    )
      return Number(apiCount);
    return users.filter(
      (person) =>
        String(
          person.department || person.departmentName || "",
        ).toLowerCase() === department?.name?.toLowerCase(),
    ).length;
  };

  // Ladder membership itself grants approval eligibility; don't require a static
  // approve_requests permission before a role can be configured as a rung.
  const employeeRoleOption = roleOptions.find(
    (option) => String(option.name || option.title || "").trim().toLowerCase() === "employee",
  );
  const approverRoleOptions = roleOptions.filter(
    (option) =>
      !isRetiredRoleName(option.name || option.title) &&
      String(option.id) !== String(employeeRoleOption?.id),
  );
  const rungs = hierarchies.flatMap((hierarchy) =>
    (hierarchy.rungs || []).map((role) => ({
      ...role,
      departmentId: hierarchy.departmentId,
      departmentName: hierarchy.departmentName,
    })),
  );
  const selectedHierarchy = hierarchies.find(
    (hierarchy) =>
      String(hierarchy.departmentId) === String(selectedDepartmentId),
  );
  const selectedRuleHierarchy = hierarchies.find(
    (hierarchy) =>
      String(hierarchy.departmentId) === String(selectedRuleDepartmentId),
  );
  const selectedRuleCategory = categories.find(
    (category) => String(category.id) === String(selectedRuleCategoryId),
  );
  const parsedRuleAmount = Number(ruleAmount.replaceAll(",", ""));
  const formattedRuleAmount =
    ruleAmount.trim() === "" || !Number.isFinite(parsedRuleAmount) ? null : parsedRuleAmount;
  const categoryRules = rules.filter(
    (rule) =>
      String(rule.categoryId) === String(selectedRuleCategoryId) &&
      (!rule.departmentId ||
        String(rule.departmentId) === String(selectedRuleDepartmentId)),
  );
  const eligibleRules = categoryRules.filter(
    (rule) =>
      rule.isActive !== false &&
      (formattedRuleAmount == null
        ? Number(rule.minAmount || 0) === 0 && rule.maxAmount == null
        : formattedRuleAmount >= Number(rule.minAmount || 0) &&
          (rule.maxAmount == null ||
            formattedRuleAmount <= Number(rule.maxAmount))),
  );
  const matchedRule =
    eligibleRules.find(
      (rule) => String(rule.departmentId) === String(selectedRuleDepartmentId),
    ) || eligibleRules.find((rule) => !rule.departmentId);
  const ruleFormMin =
    ruleForm?.minAmount === "" || ruleForm?.minAmount == null
      ? NaN
      : Number(String(ruleForm.minAmount).replaceAll(",", ""));
  const ruleFormMax =
    ruleForm?.maxAmount === "" || ruleForm?.maxAmount == null
      ? null
      : Number(String(ruleForm.maxAmount).replaceAll(",", ""));
  const ruleFormRangeError = !ruleForm
    ? ""
    : !Number.isFinite(ruleFormMin) || ruleFormMin < 0
      ? "Enter a minimum amount of zero or more."
      : ruleFormMax != null &&
          (!Number.isFinite(ruleFormMax) || ruleFormMax < ruleFormMin)
        ? "The maximum must be the same as or higher than the minimum."
        : rules.some(
              (rule) =>
                rule.isActive !== false &&
                String(rule.categoryId) === String(ruleForm.categoryId) &&
                String(rule.departmentId || "") ===
                  String(ruleForm.departmentId || "") &&
                String(rule.id) !== String(ruleForm.id || "") &&
                ruleFormMin <= Number(rule.maxAmount ?? Infinity) &&
                Number(rule.minAmount || 0) <= (ruleFormMax ?? Infinity),
            )
          ? "This amount range overlaps an active rule for the same category and scope. Adjust the range before saving."
          : "";
  useEffect(() => {
    if (
      activeTab !== "Workflow" ||
      !isApiConfigured() ||
      !selectedRuleCategoryId ||
      !selectedRuleDepartmentId ||
      (formattedRuleAmount != null &&
        (!Number.isFinite(formattedRuleAmount) || formattedRuleAmount < 0))
    ) {
      setApprovalPreview([]);
      setPreviewError("");
      setPreviewBusy(false);
      return undefined;
    }
    if (ruleForm) {
      setApprovalPreview([]);
      setPreviewError("");
      setPreviewBusy(false);
      return undefined;
    }
    let active = true;
    setPreviewBusy(true);
    setPreviewError("");
    const timer = window.setTimeout(async () => {
      try {
        const result = await managementApi.previewApprovalRoute({
          categoryId: selectedRuleCategoryId,
          departmentId: selectedRuleDepartmentId,
          amount: formattedRuleAmount,
        });
        if (active)
          setApprovalPreview(Array.isArray(result) ? result : apiItems(result));
      } catch (error) {
        if (active) {
          setApprovalPreview([]);
          setPreviewError(
            userFacingErrorMessage(
              error,
              "The approval order could not be previewed.",
            ),
          );
        }
      } finally {
        if (active) setPreviewBusy(false);
      }
    }, 220);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [
    activeTab,
    selectedRuleCategoryId,
    selectedRuleDepartmentId,
    formattedRuleAmount,
    rules,
    hierarchies,
    ruleForm,
  ]);
  const inputStyle = {
    minHeight: 38,
    padding: "7px 10px",
    border: "1px solid var(--line)",
    borderRadius: 9,
    background: "var(--surface)",
    color: "var(--ink)",
    font: "inherit",
  };
  const section = (title, hint, rows, render) => (
    <Panel className="rw-panel">
      <h2
        style={{
          margin: "0 0 5px",
          fontFamily: "Sora, Inter, sans-serif",
          fontSize: 18,
        }}
      >
        {title}
      </h2>
      <p style={{ margin: "0 0 14px", color: "var(--muted)", fontSize: 12 }}>
        {hint}
      </p>
      {loading ? (
        <p role="status">Loading from the API…</p>
      ) : rows.length ? (
        <div>
          {rows.map((row, index) => (
            <div
              key={row.id || row.roleId || row.key || row.name || index}
              style={{
                padding: "12px 4px",
                borderTop: index ? "1px solid var(--line-soft)" : 0,
              }}
            >
              {render(row)}
            </div>
          ))}
        </div>
      ) : (
        <p style={{ color: "var(--muted)", fontSize: 12 }}>
          {title === "Delegations"
            ? "No delegations yet."
            : `No ${title.toLowerCase()} have been returned by the API.`}
        </p>
      )}
    </Panel>
  );
  const renderApprovalLadderDrawer = () =>
    approvalLaddersOpen && (
      <div
        className="rw-department-drawer-backdrop rw-ladders-backdrop"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget)
            setApprovalLaddersOpen(false);
        }}
      >
        <aside
          ref={approvalLaddersDialogRef}
          tabIndex={-1}
          className="rw-department-drawer rw-ladders-drawer"
          role="dialog"
          aria-modal="true"
          aria-labelledby="rw-ladders-title"
        >
          <header className="rw-department-drawer-heading">
            <h2 id="rw-ladders-title">Approval ladders</h2>
            <button
              type="button"
              className="rw-department-drawer-close"
              aria-label="Close approval ladders"
              onClick={() => setApprovalLaddersOpen(false)}
            >
              ×
            </button>
          </header>
          <p className="rw-ladders-description">
            The current approval order for each department.
          </p>
          <h3 className="rw-ladders-current-heading">In use now</h3>
          {loading ? (
            <p role="status" className="rw-empty">
              Loading approval ladders…
            </p>
          ) : hierarchies.length ? (
            <div className="rw-ladders-list">
              {departments.map((department) => {
                const departmentHierarchy = hierarchies.find(
                  (item) => String(item.departmentId) === String(department.id),
                );
                const departmentRungs = departmentHierarchy
                  ? (departmentHierarchy.rungs || []).map((item) => ({
                      roleId: item.roleId,
                      scope: item.scope || "Department",
                      approvalLimit: item.approvalLimit ?? null,
                    }))
                  : [];
                return (
                  <section
                    className="rw-ladders-department"
                    key={department.id}
                  >
                    <h3>{department.name}</h3>
                    {departmentRungs.length ? (
                      <div className="rw-ladder-chips">
                        {departmentRungs.map((rung, index) => {
                          const role =
                            roleOptions.find(
                              (item) =>
                                String(item.id) === String(rung.roleId),
                            ) ||
                            departmentHierarchy.rungs?.find(
                              (item) =>
                                String(item.roleId) ===
                                String(rung.roleId),
                            );
                          const title =
                            role?.title ||
                            role?.role ||
                            role?.name ||
                            "Approver";
                          return (
                            <span
                              className="rw-ladder-chip"
                              key={`${department.id}-${rung.roleId}-${index}`}
                            >
                              <b>{index + 1}</b>
                              {title}
                              {String(
                                rung.scope || "Department",
                              ).toLowerCase() === "bank" && (
                                <small>bank-wide</small>
                              )}
                              {rung.approvalLimit != null && (
                                <small>≤ {formatNaira(rung.approvalLimit)}</small>
                              )}
                            </span>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="rw-ladders-empty">
                        No ladder has been configured.
                      </p>
                    )}
                  </section>
                );
              })}
            </div>
          ) : (
            <p className="rw-empty">No approval ladders are available yet.</p>
          )}
        </aside>
      </div>
    );

  const renderProcurementRules = () => {
    const draftRoute = ruleForm
      ? ruleForm.useCustomSteps
        ? ruleForm.steps.map((step, index) => {
            const role = roleOptions.find(
              (item) => String(item.id) === String(step.roleId),
            );
            return {
              id: `draft-${index}`,
              role: role?.title || role?.name || "Choose an approver",
              scope: step.scope || "Department",
            };
          })
        : (selectedRuleHierarchy?.rungs || [])
            .slice(0, Math.max(0, Number(ruleForm.finalLevel) || 0))
            .map((rung, index) => {
              const role = roleOptions.find(
                (item) => String(item.id) === String(rung.roleId),
              );
              return {
                id: `draft-${index}`,
                role: role?.title || role?.name || rung.roleName || `Stage ${index + 1}`,
                scope: rung.scope || "Department",
              };
            })
      : null;
    const route = draftRoute || (Array.isArray(approvalPreview)
      ? approvalPreview
      : apiItems(approvalPreview));
    const previewRule = ruleForm || matchedRule;
    const editingCategory = categories.find(
      (category) => String(category.id) === String(categoryEditingId),
    );
    const categoryEdit = editingCategory
      ? categoryEdits[editingCategory.id] || editingCategory
      : null;
    const money = (value) =>
      new Intl.NumberFormat("en-NG", {
        style: "currency",
        currency: "NGN",
        maximumFractionDigits: 2,
      }).format(Number(value || 0));
    const describeRange = (rule) =>
      Number(rule.minAmount || 0) === 0 && rule.maxAmount == null
        ? "Any amount"
        : `${money(rule.minAmount)} – ${rule.maxAmount == null ? "and above" : money(rule.maxAmount)}`;
    const departmentLabel = (departmentId) =>
      departmentId
        ? departments.find(
            (department) => String(department.id) === String(departmentId),
          )?.name || "Archived department"
        : "All departments";
    const ruleRouteLabel = (rule) => {
      if (rule.steps?.length) {
        return rule.steps.map((step, index) => {
          const role = roleOptions.find((item) => String(item.id) === String(step.roleId));
          return role?.title || role?.name || step.roleName || `Approver ${index + 1}`;
        }).join(" → ");
      }
      const departmentHierarchy = hierarchies.find((item) => String(item.departmentId) === String(rule.departmentId));
      const finalLevel = Number(rule.finalLevel || 0);
      const stages = (departmentHierarchy?.rungs || [])
        .slice(0, finalLevel || undefined)
        .map((rung, index) => {
          const role = roleOptions.find((item) => String(item.id) === String(rung.roleId));
          return role?.title || role?.name || rung.roleName || `Stage ${index + 1}`;
        });
      return stages.length ? stages.join(" → ") : `Department ladder · through stage ${rule.finalLevel || "all"}`;
    };
    const categoryLabel = (categoryId) =>
      categories.find((category) => String(category.id) === String(categoryId))
        ?.name || "Archived category";
    const allThresholdRules = rules.filter((rule) => rule.isActive !== false).sort((a, b) => {
      const categoryOrder = categoryLabel(a.categoryId).localeCompare(
        categoryLabel(b.categoryId),
      );
      if (categoryOrder) return categoryOrder;
      const departmentOrder = departmentLabel(a.departmentId).localeCompare(
        departmentLabel(b.departmentId),
      );
      if (departmentOrder) return departmentOrder;
      return Number(a.minAmount || 0) - Number(b.minAmount || 0);
    });
    const amountRuleLabel = ruleForm
      ? `${money(ruleForm.minAmount)} – ${ruleForm.maxAmount === "" ? "and above" : money(ruleForm.maxAmount)}`
      : matchedRule
        ? describeRange(matchedRule)
        : "Matched by backend";
    const onAddCategory = async () => {
      const name = newCategoryName.trim();
      if (!name) return;
      setCategoryBusy(true);
      setErrors([]);
      setNotice("");
      try {
        const created = await managementApi.createRequestCategory({
          name,
          description: newCategoryDescription.trim(),
        });
        if (created?.kind || created?.status === 202)
          setNotice("Request category sent to the Super Admin for approval.");
        else {
          setCategories((current) =>
            [...current, created].sort((a, b) => a.name.localeCompare(b.name)),
          );
          setSelectedRuleCategoryId(created.id);
          setNotice(`${created.name} category added.`);
        }
        setCategoryFormOpen(false);
        setNewCategoryName("");
        setNewCategoryDescription("");
      } catch (error) {
        setErrors((current) => [
          ...current,
          userFacingErrorMessage(error, "Could not add this category."),
        ]);
      } finally {
        setCategoryBusy(false);
      }
    };
    const onDeleteCategory = async (category) => {
      const confirmed = await confirm({
        title: `Delete ${category.name}?`,
        message:
          "It will be removed from the active category list. Existing requests and approval history will be kept.",
        submitLabel: "Delete category",
        intent: "danger",
      });
      if (!confirmed) return;
      setCategoryDeleteBusyId(String(category.id));
      setErrors([]);
      setNotice("");
      try {
        const result = await managementApi.setRequestCategoryStatus(
          category.id,
          { isActive: false },
        );
        if (result?.kind || result?.status === 202) {
          setNotice("Category removal sent to the Super Admin for approval.");
          return;
        }
        setCategories((current) =>
          current.map((item) =>
            String(item.id) === String(category.id)
              ? { ...item, isActive: false }
              : item,
          ),
        );
        if (String(selectedRuleCategoryId) === String(category.id)) {
          setSelectedRuleCategoryId(
            categories.find(
              (item) =>
                String(item.id) !== String(category.id) &&
                item.isActive !== false,
            )?.id || "",
          );
          setRuleForm(null);
        }
        if (String(categoryEditingId) === String(category.id))
          setCategoryEditingId("");
        setNotice(
          `${category.name} was deactivated. Existing requests and approval history were kept.`,
        );
      } catch (error) {
        setErrors([
          userFacingErrorMessage(error, "Could not delete this category."),
        ]);
      } finally {
        setCategoryDeleteBusyId("");
      }
    };
    const onReactivateCategory = async (category) => {
      setCategoryDeleteBusyId(String(category.id));
      setErrors([]);
      setNotice("");
      try {
        const result = await managementApi.setRequestCategoryStatus(
          category.id,
          { isActive: true },
        );
        if (result?.kind || result?.status === 202) {
          setNotice("Category reactivation sent to the Super Admin for approval.");
          return;
        }
        setCategories((current) =>
          current.map((item) =>
            String(item.id) === String(category.id) ? result : item,
          ),
        );
        setNotice(`${category.name} is active again.`);
      } catch (error) {
        setErrors([
          userFacingErrorMessage(error, "Could not reactivate this category."),
        ]);
      } finally {
        setCategoryDeleteBusyId("");
      }
    };
    const openRuleEditor = (current = matchedRule) => {
      if (!current && (!selectedRuleCategoryId || !selectedRuleDepartmentId)) return;
      const categoryId = current?.categoryId || selectedRuleCategoryId;
      if (!categoryId) return;
      setSelectedRuleCategoryId(categoryId);
      if (current?.departmentId) setSelectedRuleDepartmentId(current.departmentId);
      const ruleDepartmentId = current
        ? current.departmentId == null
          ? ""
          : String(current.departmentId)
        : String(selectedRuleDepartmentId);
      const formHierarchy = hierarchies.find(
        (item) => String(item.departmentId) === String(current?.departmentId || selectedRuleDepartmentId),
      );
      setRuleForm({
        id: current?.id || "",
        categoryId,
        departmentId: ruleDepartmentId,
        minAmount: current?.minAmount ?? 0,
        maxAmount: current ? (current.maxAmount ?? "") : "",
        finalLevel:
          current?.finalLevel ||
          (current?.steps?.length
            ? ""
            : Math.max(1, formHierarchy?.rungs?.length || 1)),
        useCustomSteps: Boolean(current?.steps?.length),
        steps: (current?.steps || []).map((step) => ({
          roleId: step.roleId,
          scope: step.scope || "Department",
        })),
        useApprovalLimits: Boolean(current?.useApprovalLimits),
        requiresReconciliation: Boolean(current?.requiresReconciliation),
        whenLastApproverAway: current?.whenLastApproverAway || "GoUpLadder",
        fallbackRoleId: current?.fallback?.roleId || "",
        fallbackScope: current?.fallback?.scope || "Department",
      });
    };
    const submitRule = async (event) => {
      event.preventDefault();
      const draft = ruleForm;
      const finalLevel = Number(draft?.finalLevel);
      if (
        !draft?.categoryId ||
        ruleFormRangeError ||
        (!draft.useCustomSteps &&
          (!Number.isInteger(finalLevel) || finalLevel < 1)) ||
        (draft.useCustomSteps &&
          (!draft.steps.length ||
            draft.steps.some((step) => !step.roleId))) ||
        (draft.whenLastApproverAway === "SendTo" && !draft.fallbackRoleId)
      )
        return;
      setBusyId("rule:new");
      setErrors([]);
      setNotice("");
      try {
        const payload = {
          categoryId: draft.categoryId,
          departmentId: draft.departmentId || null,
          minAmount: Number(String(draft.minAmount).replaceAll(",", "")),
          maxAmount: draft.maxAmount === "" ? null : Number(String(draft.maxAmount).replaceAll(",", "")),
          finalLevel: draft.useCustomSteps ? null : finalLevel,
          steps: draft.useCustomSteps
            ? draft.steps.map((step) => ({
                roleId: step.roleId,
                scope: step.scope || "Department",
              }))
            : null,
          fallback:
            draft.whenLastApproverAway === "SendTo"
              ? {
                  roleId: draft.fallbackRoleId,
                  scope: draft.fallbackScope || "Department",
                }
              : null,
          requiresReconciliation: Boolean(draft.requiresReconciliation),
          useApprovalLimits: Boolean(draft.useApprovalLimits),
          whenLastApproverAway: draft.whenLastApproverAway,
        };
        const result = draft.id
          ? await managementApi.updateApprovalRule(draft.id, payload)
          : await managementApi.createApprovalRule(payload);
        if (result?.kind || result?.status === 202)
          setNotice("Approval rule sent to the Super Admin for approval.");
        else {
          setRules((current) =>
            draft.id
              ? current.map((item) =>
                  String(item.id) === String(draft.id) ? result : item,
                )
              : [...current, result],
          );
          try {
            setRules(apiItems(await managementApi.listApprovalRules()));
          } catch {
            /* Keep the successful API response in view if a refresh is unavailable. */
          }
          setNotice(
            draft.id ? "Approval rule updated." : "Approval rule saved.",
          );
        }
        setSelectedRuleCategoryId(draft.categoryId);
        if (draft.departmentId) setSelectedRuleDepartmentId(draft.departmentId);
        setRuleForm(null);
      } catch (error) {
        setErrors((current) => [
          ...current,
          userFacingErrorMessage(error, "Could not save this approval rule."),
        ]);
      } finally {
        setBusyId("");
      }
    };
    return (
      <Panel className="rw-panel rw-procurement-panel">
        <header className="rw-procurement-heading">
          <div>
            <h2>Categories and amount thresholds</h2>
            <p>
              Configure request categories, every amount range, and the approval
              route each rule uses.
            </p>
          </div>
        </header>
        <section className="rw-procurement-section rw-category-section">
          <h3>Request categories</h3>
          <p className="rw-threshold-hint">
            Select a category to inspect its route. Add or edit categories here; set each category’s approval amounts below.
          </p>
          <div
            className="rw-category-chips"
            role="group"
            aria-label="Active request categories"
          >
            {categories
              .filter((category) => category.isActive !== false)
              .map((category) => {
                const selected =
                  String(category.id) === String(selectedRuleCategoryId);
                return (
                  <div
                    className={
                      selected
                        ? "rw-category-pill is-selected"
                        : "rw-category-pill"
                    }
                    key={category.id}
                  >
                    <button
                      type="button"
                      className="rw-category-chip"
                      aria-pressed={selected}
                      onClick={() => {
                        setSelectedRuleCategoryId(category.id);
                        setRuleForm(null);
                      }}
                    >
                      {category.name}
                    </button>
                    <button
                      type="button"
                      className="rw-category-edit"
                      aria-label={`Edit ${category.name} category`}
                      onClick={() => editCategory(category)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="rw-category-delete"
                      aria-label={`Delete ${category.name} category`}
                      title={`Delete ${category.name} category`}
                      disabled={Boolean(categoryDeleteBusyId) || categoryBusy}
                      onClick={() => onDeleteCategory(category)}
                    >
                      <Icon name="close" size={15} />
                    </button>
                  </div>
                );
              })}
            {!categories.some((category) => category.isActive !== false) && !loading && (
              <span className="rw-empty">No request categories yet.</span>
            )}
          </div>
          {editingCategory && categoryEdit && (
            <form
              className="rw-category-editor"
              onSubmit={(event) => {
                event.preventDefault();
                saveCategory(editingCategory);
              }}
            >
              <div className="rw-category-editor-heading">
                <div>
                  <b>Edit {editingCategory.name}</b>
                  <small>
                    Existing requests keep their saved category details.
                  </small>
                </div>
                <button
                  type="button"
                  className="rw-icon-button"
                  aria-label="Close category editor"
                  onClick={() => {
                    setCategoryEditingId("");
                    setCategoryEdits((current) => {
                      const next = { ...current };
                      delete next[editingCategory.id];
                      return next;
                    });
                  }}
                >
                  ×
                </button>
              </div>
              <div className="rw-category-editor-grid">
                <label className="rw-field-label">
                  Category name
                  <input
                    required
                    maxLength={100}
                    value={categoryEdit.name || ""}
                    onChange={(event) =>
                      setCategoryEdits((current) => ({
                        ...current,
                        [editingCategory.id]: {
                          ...categoryEdit,
                          name: event.target.value,
                        },
                      }))
                    }
                  />
                </label>
                <label className="rw-field-label rw-category-description">
                  Description
                  <textarea
                    maxLength={500}
                    rows={3}
                    value={categoryEdit.description || ""}
                    onChange={(event) =>
                      setCategoryEdits((current) => ({
                        ...current,
                        [editingCategory.id]: {
                          ...categoryEdit,
                          description: event.target.value,
                        },
                      }))
                    }
                  />
                </label>
              </div>
              <div className="rw-category-editor-actions">
                <button
                  type="button"
                  className="rw-secondary"
                  onClick={() => {
                    setCategoryEditingId("");
                    setCategoryEdits((current) => {
                      const next = { ...current };
                      delete next[editingCategory.id];
                      return next;
                    });
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rw-primary"
                  disabled={
                    savingCategory === editingCategory.id ||
                    !categoryEdit.name?.trim()
                  }
                >
                  {savingCategory === editingCategory.id
                    ? "Saving…"
                    : "Save category"}
                </button>
              </div>
            </form>
          )}
          {categoryFormOpen ? (
            <form
              className="rw-add-category-form"
              onSubmit={(event) => {
                event.preventDefault();
                onAddCategory();
              }}
            >
              <label className="rw-field-label">
                Category name
                <input
                  autoFocus
                  required
                  maxLength={100}
                  value={newCategoryName}
                  onChange={(event) => setNewCategoryName(event.target.value)}
                  placeholder="e.g. Office supplies"
                />
              </label>
              <label className="rw-field-label">
                Description
                <input
                  maxLength={500}
                  value={newCategoryDescription}
                  onChange={(event) =>
                    setNewCategoryDescription(event.target.value)
                  }
                  placeholder="What belongs in this category?"
                />
              </label>
              <button
                className="rw-primary"
                type="submit"
                disabled={categoryBusy || !newCategoryName.trim()}
              >
                {categoryBusy ? "Adding…" : "Save category"}
              </button>
              <button
                className="rw-secondary"
                type="button"
                onClick={() => {
                  setCategoryFormOpen(false);
                  setNewCategoryName("");
                  setNewCategoryDescription("");
                  setNewCategoryPurchasedBy("Requester");
                }}
              >
                Cancel
              </button>
            </form>
          ) : (
            <button
              type="button"
              className="rw-secondary rw-add-category"
              onClick={() => setCategoryFormOpen(true)}
            >
              ＋ Add category
            </button>
          )}
        </section>
        <div className="rw-threshold-workbench">
        <section className="rw-procurement-section rw-threshold-section">
          <header className="rw-threshold-heading">
            <div>
              <h3>Saved amount rules</h3>
              <p>Active thresholds across every department.</p>
            </div>
            <button
              type="button"
              className="rw-primary"
              onClick={() => openRuleEditor(null)}
              disabled={!selectedRuleCategoryId || !selectedRuleDepartmentId}
            >
              ＋ Add rule
            </button>
          </header>
          <p className="rw-threshold-hint rw-rules-explainer">
            A rule matches one category, one department (or all departments), and an amount range. The minimum and maximum are included; a blank maximum means no upper limit.
          </p>
          {loading ? (
            <p className="rw-empty" role="status">
              Loading category and amount rules…
            </p>
          ) : allThresholdRules.length ? (
            <div className="rw-threshold-list rw-category-rules-table" role="table" aria-label="Category and amount rules">
              <div className="rw-threshold-row rw-threshold-header" role="row">
                <span role="columnheader">Category</span>
                <span role="columnheader">Department</span>
                <span role="columnheader">Amount range</span>
                <span role="columnheader">Approvers</span>
                <span role="columnheader">Actions</span>
              </div>
              {allThresholdRules.map((rule) => {
                const ruleCategory = categories.find(
                  (category) =>
                    String(category.id) === String(rule.categoryId),
                );
                const categoryIsActive = ruleCategory?.isActive !== false;
                const ruleIsActive = rule.isActive !== false;
                const effective = ruleIsActive && categoryIsActive;
                return (
                  <div className="rw-threshold-row" role="row" key={rule.id}>
                    <div className="rw-threshold-cell rw-threshold-category" role="cell" data-label="Category">
                      <b>{categoryLabel(rule.categoryId)}</b>
                      {!effective && <small className="rw-rule-inactive-label">{!ruleIsActive ? "Off" : "Category off"}</small>}
                    </div>
                    <div className="rw-threshold-cell rw-threshold-department" role="cell" data-label="Department">
                      <b>{departmentLabel(rule.departmentId)}</b>
                    </div>
                    <div className="rw-threshold-cell rw-threshold-range" role="cell" data-label="Amount range">
                      <b>{describeRange(rule)}</b>
                    </div>
                    <div className="rw-threshold-cell rw-threshold-route" role="cell" data-label="Approvers">
                      <span>{ruleRouteLabel(rule)}</span>
                      {(rule.requiresReconciliation || rule.useApprovalLimits) && (
                        <small>
                          {rule.requiresReconciliation ? "Receipt check" : ""}
                          {rule.requiresReconciliation && rule.useApprovalLimits ? " · " : ""}
                          {rule.useApprovalLimits ? "Limits can finish approval early" : ""}
                        </small>
                      )}
                    </div>
                    <div className="rw-threshold-actions" role="cell" data-label="Actions">
                      {ruleIsActive && (
                        <>
                          <button
                            type="button"
                            className="rw-secondary"
                            onClick={() => openRuleEditor(rule)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="rw-rule-disable-button"
                            aria-label={`Turn off rule for ${categoryLabel(rule.categoryId)}: ${describeRange(rule)}`}
                            title="Turn off rule"
                            disabled={busyId === `rule:${rule.id}`}
                            onClick={() => deactivateRule(rule)}
                          >
                            <Icon name="trash" size={16} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="rw-empty">
              No amount thresholds have been configured yet. Add a rule to set
              the amount range and approval route for a category.
            </p>
          )}
        </section>
        <section className="rw-procurement-section rw-route-section">
          <header className="rw-route-heading">
            <div>
              <div className="rw-route-title-line"><h3>Live route preview</h3></div>
            </div>
            <div className="rw-route-controls">
              <label className="rw-preview-field">
                <span>Category</span>
                <select
                  aria-label="Preview category"
                  value={String(selectedRuleCategoryId)}
                  onChange={(event) => setSelectedRuleCategoryId(event.target.value)}
                  disabled={loading || !categories.length}
                >
                  {categories.filter((category) => category.isActive !== false).map((category) => (
                    <option key={category.id} value={String(category.id)}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="rw-preview-field">
                <span>Department</span>
                <select aria-label="Preview department" value={String(selectedRuleDepartmentId)} onChange={(event) => setSelectedRuleDepartmentId(event.target.value)} disabled={loading || !departments.length}>
                  {departments.map((department) => <option key={department.id} value={String(department.id)}>{department.name}</option>)}
                </select>
              </label>
              <label className="rw-preview-field rw-preview-amount">
                <span>Amount</span>
                <span className="rw-amount-control">
                  <span aria-hidden="true">₦</span>
                  <input
                    id="rw-rule-amount"
                    type="text"
                    inputMode="numeric"
                    value={ruleAmountFocused || !ruleAmount.trim() ? ruleAmount : Number(ruleAmount.replaceAll(",", "")).toLocaleString("en-NG")}
                    onFocus={() => setRuleAmountFocused(true)}
                    onBlur={() => setRuleAmountFocused(false)}
                    onChange={(event) => setRuleAmount(event.target.value.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1"))}
                    aria-label="Test request amount in naira"
                    placeholder="Enter amount"
                  />
                </span>
              </label>
            </div>
          </header>
          {!selectedRuleCategoryId || !selectedRuleDepartmentId ? (
            <p className="rw-empty">
              Choose a category and department to preview its route.
            </p>
          ) : previewBusy ? (
            <p role="status" className="rw-empty">
              Checking the approval order…
            </p>
          ) : previewError ? (
            <p className="rw-route-error" role="status">
              {previewError}
            </p>
          ) : route.length ? (
            <div className="rw-route-preview rw-route-preview-compact">
              {route.map((step, index) => (
                <div
                  className="rw-route-step"
                  key={step.id || `${step.role}-${index}`}
                >
                  <span className="rw-route-number" aria-hidden="true" />
                  <div><b>{step.role || step.title || step.roleName || step.name || `Approver ${index + 1}`}</b></div>
                </div>
              ))}
            </div>
          ) : (
            <p className="rw-empty">
              {ruleForm && !ruleForm.useCustomSteps
                ? "This department has no approval stages yet. Add stages in the approval ladder above."
                : "No approval route was returned for this category, amount and department. Create a saved amount rule to define one."}
            </p>
          )}
        </section>
        </div>
          {ruleForm && (
            <div className="rw-rule-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setRuleForm(null); }}>
            <section className="rw-procurement-section rw-rule-editor-section" role="dialog" aria-modal="true" aria-labelledby="rw-rule-editor-title">
            <form className="rw-rule-editor" onSubmit={submitRule}>
              <div className="rw-rule-editor-heading">
                <div>
                  <h4 id="rw-rule-editor-title">
                    {ruleForm.id ? "Edit amount rule" : "Create amount rule"}
                  </h4>
                  <p>
                    These settings apply to requests submitted in the future.
                  </p>
                </div>
                <button
                  type="button"
                  className="rw-icon-button"
                  aria-label="Close rule editor"
                  onClick={() => setRuleForm(null)}
                >
                  ×
                </button>
              </div>
              <div className="rw-rule-editor-grid rw-rule-scope-grid">
                <label className="rw-field-label">
                  Category
                  <select
                    required
                    value={ruleForm.categoryId}
                    onChange={(event) => {
                      setSelectedRuleCategoryId(event.target.value);
                      setRuleForm((current) => ({
                        ...current,
                        categoryId: event.target.value,
                      }));
                    }}
                  >
                    {categories
                      .filter(
                        (category) =>
                          category.isActive !== false ||
                          String(category.id) === String(ruleForm.categoryId),
                      )
                      .map((category) => (
                        <option
                          value={category.id}
                          key={category.id}
                          disabled={category.isActive === false}
                        >
                          {category.name}
                          {category.isActive === false ? " · inactive" : ""}
                        </option>
                      ))}
                  </select>
                </label>
                <label className="rw-field-label">
                  Applies to
                  <select
                    value={ruleForm.departmentId}
                    onChange={(event) => {
                      if (event.target.value) setSelectedRuleDepartmentId(event.target.value);
                      setRuleForm((current) => ({
                        ...current,
                        departmentId: event.target.value,
                      }));
                    }}
                  >
                    <option value="">All departments</option>
                    {departments.map((department) => (
                      <option value={String(department.id)} key={department.id}>
                        {department.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="rw-field-label">
                  Minimum amount (₦)
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={ruleFormAmountFocused === "min" || !ruleForm.minAmount ? ruleForm.minAmount : Number(String(ruleForm.minAmount).replaceAll(",", "")).toLocaleString("en-NG")}
                    onFocus={() => setRuleFormAmountFocused("min")}
                    onBlur={() => setRuleFormAmountFocused("")}
                    onChange={(event) =>
                      setRuleForm((current) => ({
                        ...current,
                        minAmount: event.target.value.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1"),
                      }))
                    }
                  />
                </label>
                <label className="rw-field-label">
                  Maximum amount (₦)
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="No limit"
                    value={ruleFormAmountFocused === "max" || !ruleForm.maxAmount ? ruleForm.maxAmount : Number(String(ruleForm.maxAmount).replaceAll(",", "")).toLocaleString("en-NG")}
                    onFocus={() => setRuleFormAmountFocused("max")}
                    onBlur={() => setRuleFormAmountFocused("")}
                    onChange={(event) =>
                      setRuleForm((current) => ({
                        ...current,
                        maxAmount: event.target.value.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1"),
                      }))
                    }
                  />
                </label>
              </div>
              <p className="rw-threshold-hint">
                Both limits are inclusive. Leave the maximum empty for this rule
                to cover amounts above its minimum.
              </p>
              {ruleFormRangeError && (
                <p className="rw-rule-validation" role="alert">
                  {ruleFormRangeError}
                </p>
              )}
              <div className="rw-rule-mode">
                <button
                  type="button"
                  aria-pressed={!ruleForm.useCustomSteps}
                  className={!ruleForm.useCustomSteps ? "is-selected" : ""}
                  onClick={() =>
                    setRuleForm((current) => ({
                      ...current,
                      useCustomSteps: false,
                      finalLevel: current.finalLevel || 1,
                    }))
                  }
                >
                  Use department ladder
                </button>
                <button
                  type="button"
                  aria-pressed={ruleForm.useCustomSteps}
                  className={ruleForm.useCustomSteps ? "is-selected" : ""}
                  onClick={() =>
                    setRuleForm((current) => ({
                      ...current,
                      useCustomSteps: true,
                      steps: current.steps.length
                        ? current.steps
                        : [
                            {
                              roleId: approverRoleOptions[0]?.id || "",
                              scope: "Department",
                            },
                          ],
                    }))
                  }
                >
                  Set a custom chain
                </button>
              </div>
              {ruleForm.useCustomSteps ? (
                <div className="rw-custom-chain">
                  {ruleForm.steps.map((step, index) => (
                    <div
                      className="rw-custom-chain-row"
                      key={`rule-step-${index}`}
                    >
                      <span className="rw-stage-number">{index + 1}</span>
                      <select
                        aria-label={`Chain approver ${index + 1}`}
                        value={step.roleId}
                        onChange={(event) =>
                          setRuleForm((current) => ({
                            ...current,
                            steps: current.steps.map((item, i) =>
                              i === index
                                ? { ...item, roleId: event.target.value }
                                : item,
                            ),
                          }))
                        }
                      >
                        <option value="">Choose a role</option>
                        {approverRoleOptions
                          .filter(
                            (role) =>
                              !ruleForm.steps.some(
                                (item, i) =>
                                  i !== index &&
                                  String(item.roleId) ===
                                    String(role.id),
                              ),
                          )
                          .map((role) => (
                            <option value={role.id} key={role.id}>
                              {role.title || role.name}
                            </option>
                          ))}
                      </select>
                      <select
                        aria-label={`Chain scope ${index + 1}`}
                        value={step.scope}
                        onChange={(event) =>
                          setRuleForm((current) => ({
                            ...current,
                            steps: current.steps.map((item, i) =>
                              i === index
                                ? { ...item, scope: event.target.value }
                                : item,
                            ),
                          }))
                        }
                      >
                        <option value="Department">Department</option>
                        <option value="Bank">Bank-wide</option>
                      </select>
                      <button
                        type="button"
                        className="rw-icon-button"
                        aria-label={`Remove chain stage ${index + 1}`}
                        disabled={ruleForm.steps.length === 1}
                        onClick={() =>
                          setRuleForm((current) => ({
                            ...current,
                            steps: current.steps.filter((_, i) => i !== index),
                          }))
                        }
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    className="rw-secondary"
                    disabled={
                      ruleForm.steps.length >= 10 ||
                      !approverRoleOptions.some(
                        (role) =>
                          !ruleForm.steps.some(
                            (step) =>
                              String(step.roleId) === String(role.id),
                          ),
                      )
                    }
                    onClick={() =>
                      setRuleForm((current) => ({
                        ...current,
                        steps: [
                          ...current.steps,
                          {
                            roleId:
                              approverRoleOptions.find(
                                (option) =>
                                  !current.steps.some(
                                    (step) =>
                                      String(step.roleId) ===
                                      String(option.id),
                                  ),
                              )?.id || "",
                            scope: "Department",
                          },
                        ],
                      }))
                    }
                  >
                    ＋ Add approver
                  </button>
                </div>
              ) : (
                <div className="rw-rule-editor-grid">
                  <label className="rw-field-label">
                    Approval up to stage
                    <input
                      type="number"
                      min="1"
                      max={Math.max(
                        1,
                        ruleForm.departmentId
                          ? hierarchies.find(
                              (item) =>
                                String(item.departmentId) ===
                                String(ruleForm.departmentId),
                            )?.rungs?.length || 1
                          : Math.max(
                              ...hierarchies.map(
                                (item) => item.rungs?.length || 0,
                              ),
                              1,
                            ),
                      )}
                      required
                      value={ruleForm.finalLevel}
                      onChange={(event) =>
                        setRuleForm((current) => ({
                          ...current,
                          finalLevel: event.target.value,
                        }))
                      }
                    />
                  </label>
                </div>
              )}
              <div className="rw-rule-editor-grid">
                <label className="rw-field-label">
                  If the last approver is away
                  <select
                    value={ruleForm.whenLastApproverAway}
                    onChange={(event) =>
                      setRuleForm((current) => ({
                        ...current,
                        whenLastApproverAway: event.target.value,
                      }))
                    }
                  >
                    <option value="GoUpLadder">Go up the ladder</option>
                    <option value="EndAtPrevious">
                      End at previous approver
                    </option>
                    <option value="SendTo">Send to an alternate</option>
                    <option value="Refuse">Pause submission</option>
                  </select>
                </label>
              </div>
              {ruleForm.whenLastApproverAway === "SendTo" && (
                <div className="rw-rule-editor-grid rw-fallback-fields">
                  <label className="rw-field-label">
                    Alternate approver
                    <select
                      required
                      value={ruleForm.fallbackRoleId}
                      onChange={(event) =>
                        setRuleForm((current) => ({
                          ...current,
                          fallbackRoleId: event.target.value,
                        }))
                      }
                    >
                      <option value="">Choose a role</option>
                      {approverRoleOptions.map((role) => (
                        <option value={role.id} key={role.id}>
                          {role.title || role.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="rw-field-label">
                    Alternate scope
                    <select
                      value={ruleForm.fallbackScope}
                      onChange={(event) =>
                        setRuleForm((current) => ({
                          ...current,
                          fallbackScope: event.target.value,
                        }))
                      }
                    >
                      <option value="Department">Department</option>
                      <option value="Bank">Bank-wide</option>
                    </select>
                  </label>
                </div>
              )}
              <label className="rw-rule-reconciliation">
                <input
                  type="checkbox"
                  checked={ruleForm.requiresReconciliation}
                  onChange={(event) =>
                    setRuleForm((current) => ({
                      ...current,
                      requiresReconciliation: event.target.checked,
                    }))
                  }
                />{" "}
                Finance checks the receipt after payment
              </label>
              <div className="rw-rule-editor-actions">
                <button
                  type="button"
                  className="rw-secondary"
                  onClick={() => setRuleForm(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rw-primary"
                  disabled={
                    busyId === "rule:new" || Boolean(ruleFormRangeError)
                  }
                >
                  {busyId === "rule:new" ? "Saving…" : "Save amount rule"}
                </button>
              </div>
            </form>
            </section>
            </div>
          )}
      </Panel>
    );
  };

  const workflowToolbar = (onAddStage, canAddStage) => (
    <div className="rw-workflow-toolbar rw-workflow-toolbar-wide">
      <div className="rw-workflow-controls">
        <label className="rw-workflow-department">
          <span>Department</span>
          <select
            value={String(selectedDepartmentId)}
            onChange={(event) => {
              const department = departments.find(
                (item) => String(item.id) === event.target.value,
              );
              setSelectedDepartmentId(department?.id || "");
            }}
            disabled={loading || !departments.length}
          >
            <option value="">Choose a department</option>
            {departments.map((department) => (
              <option key={department.id} value={String(department.id)}>
                {department.name}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="rw-primary rw-pill-action" onClick={onAddStage} disabled={!canAddStage}>+ Add stage</button>
      </div>
    </div>
  );

  const renderLadderPreview = (hierarchy, rungs, ladderActions) => (
    <Panel className="rw-panel rw-ladder-preview-panel">
      <header className="rw-ladder-preview-heading">
        <h3>Live ladder preview</h3>
        <div className="rw-ladder-heading-actions">
          <button type="button" className="rw-secondary rw-pill-action" onClick={() => setApprovalLaddersOpen(true)} disabled={!departments.length}>View ladders</button>
        </div>
      </header>
      {rungs.length ? (
        <ol className="rw-ladder-preview-list" aria-live="polite">
          {rungs.map((rung, index) => {
            const role = roleOptions.find((option) => String(option.id) === String(rung.roleId));
            const roleName = role?.title || role?.name || rung.roleName || rung.role?.name || "Choose an approver";
            const scope = String(rung.scope || "Department").toLowerCase() === "bank" ? "Bank-wide" : "Department";
            const limit = index === 0 || rung.approvalLimit == null || rung.approvalLimit === ""
              ? "No approval limit"
              : `Up to ${formatNaira(rung.approvalLimit)}`;
            return (
              <li className="rw-ladder-preview-step" key={`${hierarchy?.departmentId || "empty"}-${rung.roleId}-${index}`}>
                <span className="rw-ladder-preview-number">{index + 1}</span>
                <span className="rw-ladder-preview-copy">
                  <b>{roleName}</b>
                  <small>{scope} · {limit}</small>
                </span>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="rw-empty">Add an approval stage to build this department’s route.</p>
      )}
    </Panel>
  );

  const renderApprovalLadder = () => {
    const hierarchy = selectedHierarchy;
    const rungs = hierarchy ? ladderFor(hierarchy) : [];
    const isDirty = Boolean(hierarchy && hierarchyEdits[hierarchy.departmentId]);
    const update = (next) => {
      if (!hierarchy) return;
      setHierarchyEdits((current) => ({
        ...current,
        [hierarchy.departmentId]: next,
      }));
    };
    const discard = () => {
      if (!hierarchy) return;
      setHierarchyEdits((current) => {
        const next = { ...current };
        delete next[hierarchy.departmentId];
        return next;
      });
    };
    const unusedApprover = approverRoleOptions.find(
      (option) => !rungs.some((rung) => String(rung.roleId) === String(option.id)),
    );
    const saving = Boolean(hierarchy && busyId === `ladder:${hierarchy.departmentId}`);

    return (
      <>
        {workflowToolbar(
          () => update([...rungs, { roleId: unusedApprover?.id || "", scope: "Department", approvalLimit: "" }]),
          Boolean(hierarchy && unusedApprover),
        )}
        <div className="rw-workflow-editor-layout">
          <Panel className="rw-panel rw-workflow-ladder">
            {!hierarchy ? (
              <p className="rw-empty" role="status">
                {loading
                  ? "Loading approval ladder…"
                  : selectedDepartmentId
                    ? "No approval ladder was returned for this department."
                    : "Choose a department to configure its approval ladder."}
              </p>
            ) : (
              <>
                <div className="rw-ladder-column-head" aria-hidden="true">
                  <span>Stage</span><span>Approver role</span><span>Scope</span><span>Approval limit</span><span>Reorder</span>
                </div>
                <div className="rw-ladder-list">
                  {rungs.map((rung, index) => (
                    <div className="rw-ladder-row" key={`${hierarchy.departmentId}-${index}`}>
                      <span className="rw-stage-number">{index + 1}</span>
                      <label className="rw-ladder-field">
                        <span>Approver role</span>
                        <select
                          aria-label={`Approver role at stage ${index + 1}`}
                          value={rung.roleId}
                          onChange={(event) => update(rungs.map((item, i) => i === index ? { ...item, roleId: event.target.value } : item))}
                        >
                          {(index === 0 && employeeRoleOption ? [employeeRoleOption, ...approverRoleOptions] : approverRoleOptions).map((role) => (
                            <option
                              key={role.id}
                              value={role.id}
                              disabled={String(rung.roleId) !== String(role.id) && rungs.some((item, i) => i !== index && String(item.roleId) === String(role.id))}
                            >
                              {role.title || role.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="rw-ladder-field">
                        <span>Scope</span>
                        <select
                          aria-label={`Scope for approval stage ${index + 1}`}
                          value={String(rung.scope || "Department").toLowerCase() === "bank" ? "Bank" : "Department"}
                          onChange={(event) => update(rungs.map((item, i) => i === index ? { ...item, scope: event.target.value } : item))}
                        >
                          <option value="Department">This department</option>
                          <option value="Bank">Anywhere in the bank</option>
                        </select>
                      </label>
                      <label className="rw-ladder-limit">
                        <span>{index === 0 ? "No limit at start" : "Approval limit (₦)"}</span>
                        <input
                          type="text"
                          inputMode="decimal"
                          aria-label={`Approval limit for stage ${index + 1}`}
                          placeholder={index === 0 ? "No limit" : "No limit"}
                          value={approvalLimitFocused === String(index) ? String(rung.approvalLimit ?? "") : formatAmount(rung.approvalLimit ?? "")}
                          onFocus={() => setApprovalLimitFocused(String(index))}
                          onBlur={() => setApprovalLimitFocused("")}
                          disabled={index === 0}
                          onChange={(event) => update(rungs.map((item, i) => i === index ? { ...item, approvalLimit: cleanAmount(event.target.value) } : item))}
                        />
                      </label>
                      <div className="rw-ladder-actions" aria-label={`Reorder stage ${index + 1}`}>
                        <button
                          type="button"
                          aria-label={`Move stage ${index + 1} earlier`}
                          title="Move earlier"
                          disabled={index === 0}
                          onClick={() => { const next = [...rungs]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; update(next); }}
                        >↑</button>
                        <button
                          type="button"
                          aria-label={`Move stage ${index + 1} later`}
                          title="Move later"
                          disabled={index === rungs.length - 1}
                          onClick={() => { const next = [...rungs]; [next[index + 1], next[index]] = [next[index], next[index + 1]]; update(next); }}
                        >↓</button>
                        <button
                          type="button"
                          aria-label={`Remove stage ${index + 1}`}
                          title="Remove stage"
                          onClick={() => update(rungs.filter((_, i) => i !== index))}
                        >×</button>
                      </div>
                    </div>
                  ))}
                  {!rungs.length && <p className="rw-empty">This department has no approval stages yet. Add a stage to start its ladder.</p>}
                </div>
                <footer className="rw-ladder-footer">
                  <div>
                    <button type="button" className="rw-secondary rw-pill-action" disabled={!isDirty || saving} onClick={discard}>Discard changes</button>
                    <button
                      type="button"
                      className="rw-primary rw-pill-action"
                      onClick={() => saveLadder(hierarchy)}
                      disabled={!isDirty || saving || !rungs.length || rungs.some((item) => !item.roleId)}
                    >
                      {saving ? "Saving…" : "Save changes"}
                    </button>
                  </div>
                </footer>
              </>
            )}
          </Panel>
          {renderLadderPreview(hierarchy, rungs)}
        </div>
        {renderProcurementRules()}
        {renderApprovalLadderDrawer()}
      </>
    );
  };

  function editCategory(category) {
    setCategoryEditingId(String(category.id));
    setCategoryEdits((current) => ({
      ...current,
      [category.id]: {
        name: category.name,
        description: category.description || "",
      },
    }));
  }

  async function saveCategory(category) {
    const edit = categoryEdits[category.id] || category;
    setSavingCategory(category.id);
    setNotice("");
    try {
      const updated = await managementApi.updateRequestCategory(category.id, {
        name: edit.name,
        description: edit.description || "",
      });
      if (updated?.kind || updated?.status === 202) {
        setCategoryEditingId("");
        setCategoryEdits((current) => {
          const next = { ...current };
          delete next[category.id];
          return next;
        });
        setNotice("Category change sent to the Super Admin for approval.");
        return;
      }
      setCategories((current) =>
        current.map((item) => (item.id === category.id ? updated : item)),
      );
      setCategoryEditingId("");
      setCategoryEdits((current) => {
        const next = { ...current };
        delete next[category.id];
        return next;
      });
      setNotice(`${updated.name} category updated.`);
    } catch (requestError) {
      setErrors((current) => [
        ...current,
        requestError.message || "Could not update this category.",
      ]);
    } finally {
      setSavingCategory("");
    }
  }

  async function saveRole(role) {
    const permissions =
      roleEdits[role.id] ??
      (role.permissions || [])
        .map((item) => (typeof item === "string" ? item : item.code))
        .filter(Boolean);
    setBusyId(`role:${role.id}`);
    setNotice("");
    try {
      const update = (acknowledgeWarnings = false) => passkeyApi.runProtectedAction(
        "ChangeRoleAccess",
        role.id,
        (confirmation) => managementApi.updateRolePermissions(role.id, {
          permissions,
          reason: "Updated from Roles & workflow",
          acknowledgeWarnings,
        }, confirmation),
      );
      let result;
      try {
        result = await update();
      } catch (requestError) {
        if (requestError.code !== "RoleAccessWarning") throw requestError;
        const details = requestError.details || {};
        const changes = (details.changes || []).join(", ");
        const accepted = await confirm({
          title: `Change access for ${details.holders || "existing"} people?`,
          message: `${details.departments ?? "Several"} department${details.departments === 1 ? "" : "s"} will be affected${changes ? ` (${changes})` : ""}. Their Finance or HR access will change together. Continue only if this is intended.`,
          submitLabel: "Apply access change",
          intent: "danger",
        });
        if (!accepted) return;
        result = await update(true);
      }
      if (result?.kind || result?.status === 202) {
        setNotice(
          "Role permission change sent to the Super Admin for approval.",
        );
        return;
      }
      setRoles((current) =>
        current.map((item) =>
          item.id === role.id ? { ...item, permissions } : item,
        ),
      );
      setRoleEdits((current) => {
        const next = { ...current };
        delete next[role.id];
        return next;
      });
      setNotice(`${role.name} permissions saved.`);
    } catch (error) {
      setErrors((current) => [
        ...current,
        error.message || "Could not save role permissions.",
      ]);
    } finally {
      setBusyId("");
    }
  }

  async function deleteRole(role) {
    const reason = await prompt({
      title: `Delete ${role.name}?`,
      message:
        "This role can be deleted only when nobody holds it and no approval role uses it. The reason is saved in the audit log.",
      label: "Reason for deletion",
      placeholder: "Why is this role being removed?",
      minLength: 3,
      maxLength: 500,
      validationMessage: "Enter at least 3 characters so the audit record has a clear reason.",
      submitLabel: "Delete role",
      intent: "danger",
    });
    if (!reason) return;
    setBusyId(`role:delete:${role.id}`);
    setErrors([]);
    setNotice("");
    try {
      const result = await managementApi.deleteRole(role.id, reason);
      if (result?.kind || result?.status === 202) {
        setNotice("Role deletion sent to the Super Admin for approval.");
        return;
      }
      setRoles((current) =>
        current.filter((item) => String(item.id) !== String(role.id)),
      );
      setRoleEdits((current) => {
        const next = { ...current };
        delete next[role.id];
        return next;
      });
      setNotice(`${role.name} role deleted.`);
    } catch (error) {
      setErrors([userFacingErrorMessage(error, "Could not delete this role.")]);
    } finally {
      setBusyId("");
    }
  }

  async function createRole(event) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const payload = {
      name: String(form.get("name") || "").trim(),
      description: String(form.get("description") || "").trim() || null,
      permissions: newRolePermissions,
      reason: String(form.get("reason") || "").trim(),
    };
    if (isRetiredRoleName(payload.name)) {
      setErrors(["Internal Auditor is a retired role. Choose a different name."]);
      return false;
    }
    if (!payload.permissions.length) {
      setErrors(["Choose at least one permission for this role."]);
      return false;
    }
    setBusyId("role:new");
    setErrors([]);
    setNotice("");
    try {
      const result = await passkeyApi.runProtectedAction(
        "ChangeRoleAccess",
        "00000000-0000-0000-0000-000000000000",
        (confirmation) => managementApi.createRole(payload, confirmation),
      );
      if (result?.kind || result?.status === 202)
        setNotice("Role creation sent to the Super Admin for approval.");
      else {
        setRoles((current) =>
          managedRolesFrom([...current, result]).sort((a, b) =>
            a.name.localeCompare(b.name),
          ),
        );
        setNotice(`${payload.name} role created.`);
      }
      setNewRolePermissions([]);
      formElement.reset();
      return true;
    } catch (error) {
      setErrors([error.message || "Could not create this role."]);
      return false;
    } finally {
      setBusyId("");
    }
  }

  async function deactivateRule(rule) {
    const confirmed = await confirm({
      title: "Switch off this approval rule?",
      message:
        "Requests already submitted will continue using the rule they were submitted with.",
      submitLabel: "Switch off rule",
      intent: "danger",
    });
    if (!confirmed) return;
    setBusyId(`rule:${rule.id}`);
    try {
      await managementApi.deleteApprovalRule(rule.id);
      setRules((current) =>
        current.map((item) =>
          item.id === rule.id ? { ...item, isActive: false } : item,
        ),
      );
      setNotice("Approval rule switched off.");
    } catch (error) {
      setErrors((current) => [
        ...current,
        userFacingErrorMessage(error, "Could not switch off this rule."),
      ]);
    } finally {
      setBusyId("");
    }
  }

  async function createDelegation(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const toUtcBoundary = (value, endOfDay = false) => {
      const [year, month, day] = String(value).split("-").map(Number);
      return new Date(
        year,
        month - 1,
        day,
        endOfDay ? 23 : 0,
        endOfDay ? 59 : 0,
        endOfDay ? 59 : 0,
        endOfDay ? 999 : 0,
      ).toISOString();
    };
    setDelegationError("");
    setNotice("");
    setBusyId("delegation:new");
    try {
      const result = await managementApi.createDelegation({
        fromUserId: form.get("fromUserId"),
        toUserId: form.get("toUserId"),
        startsAt: toUtcBoundary(form.get("startsOn")),
        endsAt: toUtcBoundary(form.get("endsOn"), true),
        reason: form.get("reason"),
      });
      setDelegations((current) => [result, ...current]);
      setDelegationForm(null);
      setNotice("Delegation created.");
    } catch (error) {
      setDelegationError(
        userFacingErrorMessage(error, "Could not create this delegation."),
      );
    } finally {
      setBusyId("");
    }
  }

  async function endDelegation(item) {
    setBusyId(`delegation:${item.id}`);
    try {
      await managementApi.endDelegation(item.id);
      setDelegations((current) =>
        current.map((entry) =>
          entry.id === item.id ? { ...entry, status: "Ended" } : entry,
        ),
      );
      setNotice("Delegation ended.");
      return true;
    } catch (error) {
      setErrors((current) => [
        ...current,
        userFacingErrorMessage(error, "Could not end this delegation."),
      ]);
      return false;
    } finally {
      setBusyId("");
    }
  }

  function ladderFor(hierarchy) {
    return (
      hierarchyEdits[hierarchy.departmentId] ??
      (hierarchy.rungs || []).map((item) => ({
        roleId: item.roleId,
        scope: item.scope || "Department",
        approvalLimit: item.approvalLimit ?? "",
      }))
    );
  }

  async function saveLadder(hierarchy) {
    const ladderRungs = ladderFor(hierarchy);
    setBusyId(`ladder:${hierarchy.departmentId}`);
    setNotice("");
    try {
      const result = await managementApi.updateDepartmentApprovalHierarchy(
        hierarchy.departmentId,
        {
          rungs: ladderRungs.map((rung) => {
            const amount = rung.approvalLimit === "" || rung.approvalLimit == null
              ? null
              : Number(rung.approvalLimit);
            return {
              roleId: rung.roleId,
              scope: rung.scope || "Department",
              ...(amount == null
                ? { removeApprovalLimit: true }
                : { approvalLimit: amount }),
            };
          }),
        },
      );
      if (result?.kind || result?.status === 202) {
        setNotice(
          "Ladder change is awaiting Super Admin approval. It will apply to new requests after approval; existing requests keep their current route.",
        );
        return;
      }
      const rungs = result.rungs || [];
      setHierarchies((current) =>
        current.map((item) =>
          item.departmentId === hierarchy.departmentId
            ? { ...item, ...result, rungs }
            : item,
        ),
      );
      setHierarchyEdits((current) => {
        const next = { ...current };
        delete next[hierarchy.departmentId];
        return next;
      });
      setNotice(`${hierarchy.departmentName} approval ladder saved.`);
    } catch (error) {
      setErrors((current) => [
        ...current,
        error.message || "Could not save the department ladder.",
      ]);
    } finally {
      setBusyId("");
    }
  }

  async function createDepartment(event) {
    event.preventDefault();
    const name = departmentName.trim();
    if (!name) return;
    setDepartmentBusy(true);
    setDepartmentError("");
    setDepartmentRestoreTarget(null);
    setErrors([]);
    setNotice("");
    try {
      const department = await managementApi.createDepartment({ name });
      setDepartments((current) =>
        [
          ...current.filter((item) => item.id !== department.id),
          department,
        ].sort((a, b) => a.name.localeCompare(b.name)),
      );
      setSelectedDepartmentId(department.id);
      closeDepartmentDrawer();
      try {
        const hierarchy = await managementApi.getDepartmentApprovalHierarchy(
          department.id,
        );
        setHierarchies((current) => [
          ...current.filter((item) => item.departmentId !== department.id),
          {
            ...hierarchy,
            departmentId: hierarchy?.departmentId || department.id,
            departmentName: department.name,
          },
        ]);
      } catch {
        // The department is already saved; keep it visible even if the ladder refresh fails.
      }
      setNotice(
        `${department.name} department added. Configure its approval ladder before team members submit requests.`,
      );
    } catch (error) {
      const errorDetail =
        error.details?.message || error.details?.detail || error.message || "";
      const archivedName =
        error.code === "DepartmentNameArchived" ||
        /deleted department has this name/i.test(errorDetail);
      if (archivedName) {
        try {
          const archivedDepartments = apiItems(
            await managementApi.listManagedDepartments({ active: false }),
          );
          const match = archivedDepartments.find(
            (item) =>
              String(item.name || "")
                .trim()
                .toLowerCase() === name.toLowerCase(),
          );
          setDepartmentRestoreTarget(match || null);
          setDepartmentError(
            match
              ? `A deleted department named “${match.name}” already exists. Restore it, or change the name to create a different department.`
              : "A deleted department has this name. Refresh the department list, then try again.",
          );
        } catch {
          setDepartmentRestoreTarget(null);
          setDepartmentError(
            "A deleted department has this name. Refresh the department list, then try again.",
          );
        }
      } else {
        setDepartmentError(
          userFacingErrorMessage(error, "Could not add this department."),
        );
      }
    } finally {
      setDepartmentBusy(false);
    }
  }

  async function restoreArchivedDepartment() {
    if (!departmentRestoreTarget) return;
    setDepartmentBusy(true);
    setDepartmentError("");
    setErrors([]);
    setNotice("");
    try {
      const restored = await managementApi.restoreDepartment(
        departmentRestoreTarget.id,
      );
      const department = restored || departmentRestoreTarget;
      setDepartments((current) =>
        [
          ...current.filter(
            (item) => String(item.id) !== String(department.id),
          ),
          department,
        ].sort((a, b) => a.name.localeCompare(b.name)),
      );
      setSelectedDepartmentId(department.id);
      closeDepartmentDrawer();
      try {
        const hierarchy = await managementApi.getDepartmentApprovalHierarchy(
          department.id,
        );
        setHierarchies((current) => [
          ...current.filter(
            (item) => String(item.departmentId) !== String(department.id),
          ),
          {
            ...hierarchy,
            departmentId: hierarchy?.departmentId || department.id,
            departmentName: department.name,
          },
        ]);
      } catch {
        // The department is restored; keep it visible even if the ladder refresh fails.
      }
      setNotice(`${department.name} department restored.`);
    } catch (error) {
      setDepartmentError(
        userFacingErrorMessage(error, "Could not restore this department."),
      );
    } finally {
      setDepartmentBusy(false);
    }
  }

  async function archiveEmptyDepartment(department) {
    await managementApi.deleteDepartment(department.id);
    setDepartments((current) =>
      current.filter((item) => String(item.id) !== String(department.id)),
    );
    if (String(selectedDepartmentId) === String(department.id))
      setSelectedDepartmentId(
        departments.find((item) => String(item.id) !== String(department.id))?.id || "",
      );
    setHierarchies((current) =>
      current.filter((item) => String(item.departmentId) !== String(department.id)),
    );
    setHierarchyEdits((current) => {
      const next = { ...current };
      delete next[department.id];
      return next;
    });
  }

  async function loadDepartmentPeople(departmentId) {
    const pageSize = 100;
    const people = [];
    let page = 1;
    let totalCount = Infinity;
    while (people.length < totalCount) {
      const response = await managementApi.listUsers({ departmentId, page, pageSize });
      const pageItems = apiItems(response);
      people.push(...pageItems);
      totalCount = Number(response?.totalCount ?? people.length);
      if (!pageItems.length) break;
      page += 1;
    }
    return people.filter((person) => String(person.status || "").toLowerCase() !== "deactivated");
  }

  async function deleteDepartment(department) {
    setNotice("");
    setErrors([]);
    const peopleCount = getDepartmentPeopleCount(department);
    if (isSystemAdminDepartment(department)) {
      setErrors(["Admin is the system department for the Super Admin account and can’t be deleted."]);
      return;
    }
    if (peopleCount > 0) {
      setDepartmentBusy(true);
      try {
        const people = await loadDepartmentPeople(department.id);
        if (people.length) {
          const destination = departments.find((item) => String(item.id) !== String(department.id) && !isSystemAdminDepartment(item));
          setDepartmentMoveRequest({
            department,
            people,
            destinationId: "",
          });
          return;
        }
      } catch (error) {
        setErrors([userFacingErrorMessage(error, "Could not load the people in this department.")]);
        return;
      } finally {
        setDepartmentBusy(false);
      }
    }

    const confirmed = await confirm({
      title: `Delete ${department.name}?`,
      message:
        "The department will be removed from the active list. Its history will be kept.",
      submitLabel: "Delete department",
      intent: "danger",
    });
    if (!confirmed) return;
    setDepartmentBusy(true);
    try {
      await archiveEmptyDepartment(department);
      setNotice(`${department.name} department deleted from the active department list.`);
    } catch (error) {
      if (error?.code === "DepartmentHasPeople") {
        try {
          const people = await loadDepartmentPeople(department.id);
          if (people.length) {
            setDepartmentMoveRequest({ department, people, destinationId: "" });
            return;
          }
        } catch {
          // Keep the original delete error visible if the refreshed membership cannot be loaded.
        }
      }
      setErrors([userFacingErrorMessage(error, "Could not delete this department.")]);
    } finally {
      setDepartmentBusy(false);
    }
  }

  async function movePeopleAndDeleteDepartment(event) {
    event.preventDefault();
    if (!departmentMoveRequest || !departmentMoveRequest.destinationId || departmentMoveBusy) return;
    const { department, people, destinationId } = departmentMoveRequest;
    const destination = departments.find((item) => String(item.id) === String(destinationId));
    if (!destination || String(destination.id) === String(department.id) || isSystemAdminDepartment(destination)) return;
    setDepartmentMoveBusy(true);
    setErrors([]);
    setNotice("");
    try {
      const failedMoves = [];
      for (const person of people) {
        try {
          const profile = await managementApi.getUser(person.id);
          await managementApi.updateUser(person.id, {
            fullName: profile.fullName,
            departmentId: destination.id,
            reportsToId: profile.reportsToId || null,
          });
        } catch (error) {
          failedMoves.push(`${person.fullName || person.email}: ${error.message || "could not move"}`);
        }
      }
      const remainingPeople = await loadDepartmentPeople(department.id);
      if (remainingPeople.length) {
        setDepartmentMoveRequest({ ...departmentMoveRequest, people: remainingPeople });
        throw new Error(
          failedMoves.length
            ? `Some people could not be moved: ${failedMoves.join("; ")}. The department was kept so you can retry.`
            : `${remainingPeople.length} people still belong to ${department.name}. The department was kept so you can retry.`,
        );
      }
      await archiveEmptyDepartment(department);
      setUsers((current) => current.map((person) =>
        people.some((moved) => String(moved.id) === String(person.id))
          ? { ...person, department: destination.name, departmentName: destination.name }
          : person,
      ));
      setDepartmentMoveRequest(null);
      setNotice(`Moved ${people.length} ${people.length === 1 ? "person" : "people"} to ${destination.name} and deleted ${department.name}.`);
    } catch (error) {
      setErrors([error.message || "Could not move everyone and delete this department."]);
    } finally {
      setDepartmentMoveBusy(false);
    }
  }

  return (
    <div className="rw-page">
      {dialog}
      <FeedbackToast message={errors.join(" ")} type="error" onClose={() => setErrors([])} />
      <FeedbackToast message={notice} type="success" onClose={() => setNotice("")} />
      {departmentMoveRequest && scope === "superadmin" && (
        <div
          className="rw-department-move-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !departmentMoveBusy)
              setDepartmentMoveRequest(null);
          }}
        >
          <form
            ref={departmentMoveDialogRef}
            tabIndex={-1}
            className="rw-department-move-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="rw-department-move-title"
            onSubmit={movePeopleAndDeleteDepartment}
          >
            <header className="rw-department-move-heading">
              <div>
                <span>DEPARTMENT CLEANUP</span>
                <h2 id="rw-department-move-title">Move people before deleting</h2>
              </div>
              <button
                type="button"
                className="rw-department-drawer-close"
                aria-label="Close move people dialog"
                disabled={departmentMoveBusy}
                onClick={() => setDepartmentMoveRequest(null)}
              >×</button>
            </header>
            <p className="rw-department-move-copy">
              <b>{departmentMoveRequest.department.name}</b> can’t be deleted while {departmentMoveRequest.people.length} {departmentMoveRequest.people.length === 1 ? "person is" : "people are"} assigned to it. Choose another department for everyone; it will be deleted after the move succeeds.
            </p>
            {departments.some((item) => String(item.id) !== String(departmentMoveRequest.department.id) && !isSystemAdminDepartment(item)) ? (
              <>
                <label className="rw-field-label">
                  Move everyone to
                  <select
                    required
                    value={departmentMoveRequest.destinationId}
                    onChange={(event) => setDepartmentMoveRequest((current) => ({ ...current, destinationId: event.target.value }))}
                    disabled={departmentMoveBusy}
                  >
                    <option value="" disabled>Choose a department</option>
                    {departments.filter((item) => String(item.id) !== String(departmentMoveRequest.department.id) && !isSystemAdminDepartment(item)).map((item) => (
                      <option key={item.id} value={String(item.id)}>{item.name}</option>
                    ))}
                  </select>
                </label>
                <div className="rw-department-move-people" aria-label="People to move">
                  {departmentMoveRequest.people.map((person) => (
                    <div key={person.id}>
                      <b>{person.fullName || "Team member"}</b>
                      <small>{person.email || person.status || "Account"}</small>
                    </div>
                  ))}
                </div>
                <footer className="rw-department-move-actions">
                  <button type="button" className="rw-secondary" disabled={departmentMoveBusy} onClick={() => setDepartmentMoveRequest(null)}>Cancel</button>
                  <button type="submit" className="rw-primary" disabled={departmentMoveBusy || !departmentMoveRequest.destinationId}>
                    {departmentMoveBusy ? "Moving people…" : "Move people & delete department"}
                  </button>
                </footer>
              </>
            ) : (
              <div className="rw-department-move-empty">
                <p>Create another department first so these people have somewhere to move.</p>
                <div className="rw-department-move-actions">
                  <button type="button" className="rw-secondary" onClick={() => setDepartmentMoveRequest(null)}>Cancel</button>
                  <button type="button" className="rw-primary" onClick={() => { setDepartmentMoveRequest(null); setDepartmentError(""); setDepartmentRestoreTarget(null); setDepartmentFormOpen(true); }}>Create department</button>
                </div>
              </div>
            )}
          </form>
        </div>
      )}
      <PageHeader
        title="Roles"
        description="Set up departments, role access, workflow, delegation and security."
      />
      {!isApiConfigured() && (
        <Panel>
          <p style={{ margin: 0, color: "var(--muted)", fontSize: 13 }}>
            Connect to the API to load roles and workflow settings.
          </p>
        </Panel>
      )}
      <div
        role="tablist"
        aria-label="Roles and workflow settings"
        className="rw-tabs"
      >
        {visibleTabs.map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            onClick={() => setActiveTab(tab)}
            className="rw-tab"
          >
            {tab}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        className={
          ["Workflow", "Delegation"].includes(activeTab)
            ? "rw-tab-content rw-workflow-content"
            : "rw-tab-content"
        }
      >
        {activeTab === "Organisation" && (
          <div className="rw-organisation">
            <Panel className="rw-panel rw-departments-panel">
              <div className="rw-panel-heading">
                <div>
                  <h2>Departments</h2>
                  <p>Choose a department to manage its people.</p>
                </div>
                <div className="rw-department-heading-actions">
                  {scope === "superadmin" && (
                    <button
                      type="button"
                      className="rw-primary rw-new-department-button"
                      onClick={() => {
                        setDepartmentError("");
                        setDepartmentRestoreTarget(null);
                        setDepartmentFormOpen(true);
                      }}
                    >
                      + New department
                    </button>
                  )}
                </div>
              </div>
              {loading ? (
                <p role="status" className="rw-empty">
                  Loading departments…
                </p>
              ) : (
                <div className="rw-department-list">
                  {departments.map((department) => {
                    const count = getDepartmentPeopleCount(department);
                    const selected = department.id === selectedDepartmentId;
                    return (
                      <div
                        key={department.id}
                        className={
                          selected
                            ? "rw-department-option is-selected"
                            : "rw-department-option"
                        }
                      >
                        <button
                          type="button"
                          aria-pressed={selected}
                          className="rw-department-select"
                          onClick={() => setSelectedDepartmentId(department.id)}
                        >
                          <span className="rw-department-name">
                            <span className="rw-department-name-text">{department.name}</span>
                            {isSystemAdminDepartment(department) && <small className="rw-department-system-label">System</small>}
                          </span>
                          <span className="rw-department-count">
                            {count} {count === 1 ? "person" : "people"}
                          </span>
                        </button>
                        {scope === "superadmin" && !isSystemAdminDepartment(department) && (
                          <button
                            type="button"
                            className="rw-delete-department"
                            disabled={departmentBusy}
                            aria-label={"Delete " + department.name}
                            title={"Delete " + department.name}
                            onClick={() => deleteDepartment(department)}
                          >
                            ×
                          </button>
                        )}
                      </div>
                    );
                  })}
                  {!departments.length && !loading && (
                    <p className="rw-empty">
                      No departments yet. Add the first one to start organising
                      approvals.
                    </p>
                  )}
                </div>
              )}
            </Panel>

            <Panel className="rw-panel rw-department-detail">
              {selectedDepartment ? (
                <>
                  <header className="rw-detail-heading">
                    <div>
                      <h2>{selectedDepartment.name}</h2>
                      <p>
                        {summaryPeople.length} {summaryPeople.length === 1 ? "person" : "people"}
                        {isSystemAdminDepartment(selectedDepartment) ? " · System department for the Super Admin account" : ""}
                      </p>
                    </div>
                    <div className="rw-detail-actions">
                      {scope === "superadmin" && onInvite && (
                        <button
                          type="button"
                          className="rw-primary"
                          onClick={onInvite}
                        >
                          Invite team member
                        </button>
                      )}
                    </div>
                  </header>

                  <section className="rw-subsection">
                    <div className="rw-section-heading">
                      <div>
                        <h3>People</h3>
                        <p>Team members assigned to this department.</p>
                      </div>
                    </div>
                    {loading ? (
                      <p role="status" className="rw-empty">
                        Loading people…
                      </p>
                    ) : summaryPeople.length ? (
                      <div className="rw-member-list">
                        {summaryPeople.map((person, index) => (
                          <div className="rw-member-row" key={person.id}>
                            <div className="rw-person">
                              <span
                                className={"rw-avatar rw-avatar-" + (index % 4)}
                              >
                                {(person.fullName || "?")
                                  .split(/\s+/)
                                  .map((part) => part[0])
                                  .slice(0, 2)
                                  .join("")
                                  .toUpperCase()}
                              </span>
                              <span>
                                <b>{person.fullName}</b>
                                <small>
                                  {person.email ||
                                    person.role ||
                                    "Team member"}
                                </small>
                              </span>
                            </div>
                            <span className="rw-member-role">
                              {person.role ||
                                (Array.isArray(person.roles)
                                  ? person.roles.join(", ")
                                  : person.role) ||
                                "Team member"}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="rw-empty">
                        No people in {selectedDepartment.name} yet. Invite a
                        team member to get started.
                      </p>
                    )}
                  </section>
                </>
              ) : (
                <div className="rw-no-selection">
                  <h2>Choose a department</h2>
                  <p>Select one from the list to view its people.</p>
                </div>
              )}
            </Panel>
            {departmentFormOpen && scope === "superadmin" && (
              <div
                className="rw-department-drawer-backdrop"
                onMouseDown={(event) => {
                  if (event.target === event.currentTarget)
                    closeDepartmentDrawer();
                }}
              >
                <form
                  ref={departmentDialogRef}
                  tabIndex={-1}
                  className="rw-department-drawer"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="rw-department-drawer-title"
                  onSubmit={createDepartment}
                >
                  <header className="rw-department-drawer-heading">
                    <h2 id="rw-department-drawer-title">New department</h2>
                    <button
                      type="button"
                      className="rw-department-drawer-close"
                      aria-label="Close new department"
                      onClick={closeDepartmentDrawer}
                    >
                      ×
                    </button>
                  </header>
                  <label className="rw-field-label">
                    Department name
                    <input
                      autoFocus
                      required
                      minLength={2}
                      maxLength={100}
                      value={departmentName}
                      onChange={(event) => {
                        const nextName = event.target.value;
                        setDepartmentName(nextName);
                        setDepartmentError("");
                        if (
                          departmentRestoreTarget &&
                          nextName.trim().toLowerCase() !==
                            departmentRestoreTarget.name.trim().toLowerCase()
                        )
                          setDepartmentRestoreTarget(null);
                      }}
                      placeholder="e.g. Marketing"
                    />
                  </label>
                  {departmentError && (
                    <p className="rw-department-drawer-error" role="alert">
                      {departmentError}
                    </p>
                  )}
                  <div
                    className={
                      departmentRestoreTarget
                        ? "rw-department-drawer-actions has-restore"
                        : "rw-department-drawer-actions"
                    }
                  >
                    <button
                      type="submit"
                      className="rw-primary rw-full"
                      disabled={departmentBusy || !departmentName.trim()}
                    >
                      {departmentBusy ? "Creating…" : "Create department"}
                    </button>
                    {departmentRestoreTarget && (
                      <button
                        type="button"
                        className="rw-primary rw-full"
                        disabled={departmentBusy}
                        onClick={restoreArchivedDepartment}
                      >
                        {departmentBusy ? "Restoring…" : "Restore department"}
                      </button>
                    )}
                  </div>
                  <p className="rw-department-drawer-hint">
                    It starts empty. When you invite team members, choose this
                    department for them.
                  </p>
                </form>
              </div>
            )}
          </div>
        )}
        {activeTab === "Permissions" && (scope === "superadmin" || (isPeopleOperationsDepartment(currentUser?.department || currentUser?.departmentName) && /head of department/i.test(currentUser?.role || currentUser?.roleName || "")) ? (
          <>
            <PermissionsMatrixPreview
              roles={rolesForPermissionsDepartment}
              permissions={permissions}
              roleEdits={roleEdits}
              setRoleEdits={setRoleEdits}
              onSaveRole={saveRole}
              busyId={busyId}
              newRolePermissions={newRolePermissions}
              setNewRolePermissions={setNewRolePermissions}
              onCreateRole={createRole}
              onDeleteRole={scope === "superadmin" ? deleteRole : undefined}
              loading={loading || !permissionsDepartmentId}
              departmentPicker={permissionsDepartmentPicker}
              departmentSelected={Boolean(permissionsDepartmentId)}
              canConfigureElevatedPermissions={scope === "superadmin"}
            />
          </>
          ) : (
            <>
              <div className="rw-admin-permission-picker">{permissionsDepartmentPicker}</div>
              {section(
                "Roles",
                "Edit a role used in this department. Permission changes apply everywhere that role is used.",
                rolesForPermissionsDepartment,
                (role) => {
                  const current =
                    roleEdits[role.id] ??
                    (role.permissions || [])
                      .map((item) =>
                        typeof item === "string" ? item : item.code,
                      )
                      .filter(Boolean);
                  const fixed = role.name?.toLowerCase() === "super admin";
                  const discard = () =>
                    setRoleEdits((edits) => {
                      const next = { ...edits };
                      delete next[role.id];
                      return next;
                    });
                  return (
                    <>
                      <b>{role.name}</b>
                      <p
                        style={{
                          margin: "4px 0 10px",
                          color: "var(--muted)",
                          fontSize: 11,
                        }}
                      >
                        {role.description || ""}
                      </p>
                      {!fixed && (
                        <>
                          <div
                            style={{
                              display: "grid",
                              gridTemplateColumns:
                                "repeat(auto-fit,minmax(180px,1fr))",
                              gap: 7,
                            }}
                          >
                            {permissions
                              .filter(
                                (permission) => !permission.superAdminOnly,
                              )
                              .map((permission) => {
                                const code = permission.code || permission.name;
                                return (
                                  <label
                                    key={code}
                                    style={{
                                      display: "flex",
                                      alignItems: "center",
                                      gap: 6,
                                      color: "var(--muted)",
                                      fontSize: 11,
                                    }}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={current.includes(code)}
                                      onChange={(event) =>
                                        setRoleEdits((edits) => ({
                                          ...edits,
                                          [role.id]: event.target.checked
                                            ? [...current, code]
                                            : current.filter(
                                                (item) => item !== code,
                                              ),
                                        }))
                                      }
                                    />
                                    {code}
                                  </label>
                                );
                              })}
                          </div>
                          <div
                            style={{
                              display: "flex",
                              gap: 8,
                              flexWrap: "wrap",
                              marginTop: 10,
                            }}
                          >
                            <button
                              type="button"
                              disabled={busyId === `role:${role.id}`}
                              onClick={() => saveRole(role)}
                              style={inputStyle}
                            >
                              {busyId === `role:${role.id}`
                                ? "Saving…"
                                : "Save permissions"}
                            </button>
                            {roleEdits[role.id] && (
                              <button
                                type="button"
                                disabled={busyId === `role:${role.id}`}
                                onClick={discard}
                                style={inputStyle}
                              >
                                Cancel changes
                              </button>
                            )}
                          </div>
                        </>
                      )}
                      {fixed && (
                        <p style={{ color: "var(--muted)", fontSize: 11 }}>
                          The Super Admin role is fixed by the backend.
                        </p>
                      )}
                    </>
                  );
                },
              )}
              {section(
                "Permission definitions",
                "Available permissions are managed by the backend. Add new permission types to the service first.",
                permissions,
                (permission) => (
                  <>
                    <b>{permission.code || permission.name}</b>
                    <p
                      style={{
                        margin: "4px 0 0",
                        color: "var(--muted)",
                        fontSize: 11,
                      }}
                    >
                      {permission.description || ""}
                    </p>
                  </>
                ),
              )}
              <Panel className="rw-panel rw-role-create">
                <div className="rw-section-heading">
                  <div>
                    <h2>Create a role</h2>
                    <p>
                      Choose exactly what this role can do. The backend may send
                      the change to the Super Admin for review.
                    </p>
                  </div>
                </div>
                <form onSubmit={createRole} className="rw-role-form">
                  <label className="rw-field-label">
                    Role name
                    <input
                      name="name"
                      required
                      minLength={2}
                      maxLength={60}
                      placeholder="e.g. Procurement Lead"
                    />
                  </label>
                  <label className="rw-field-label">
                    Description
                    <input
                      name="description"
                      maxLength={300}
                      placeholder="What is this role for?"
                    />
                  </label>
                  <fieldset className="rw-permission-choices">
                    <legend>Permissions</legend>
                    {permissions
                      .filter((permission) => !permission.superAdminOnly)
                      .map((permission) => {
                        const code = permission.code || permission.name;
                        return (
                          <label key={code}>
                            <input
                              type="checkbox"
                              checked={newRolePermissions.includes(code)}
                              onChange={(event) =>
                                setNewRolePermissions((current) =>
                                  event.target.checked
                                    ? [...current, code]
                                    : current.filter((item) => item !== code),
                                )
                              }
                            />
                            <span>{code}</span>
                          </label>
                        );
                      })}
                  </fieldset>
                  <label className="rw-field-label">
                    Reason for the audit log
                    <input
                      name="reason"
                      required
                      minLength={3}
                      maxLength={500}
                      placeholder="Why is this role needed?"
                    />
                  </label>
                  <button
                    type="submit"
                    className="rw-primary"
                    disabled={
                      busyId === "role:new" || !newRolePermissions.length
                    }
                  >
                    {busyId === "role:new" ? "Creating…" : "Create role"}
                  </button>
                </form>
              </Panel>
            </>
          ))}
        {activeTab === "Workflow" && renderApprovalLadder()}
        {activeTab === "Delegation" && (
          <DelegationTab
            users={users}
            delegations={delegations}
            delegationForm={delegationForm}
            setDelegationForm={setDelegationForm}
            createDelegation={createDelegation}
            endDelegation={endDelegation}
            busyId={busyId}
            loading={loading}
            delegationError={delegationError}
            setDelegationError={setDelegationError}
          />
        )}
      </div>
    </div>
  );
}

export default RolesPage;
