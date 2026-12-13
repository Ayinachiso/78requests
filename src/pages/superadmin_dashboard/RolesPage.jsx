import { useEffect, useState } from "react";
import PageHeader from "../../components/PageHeader.jsx";
import Panel from "../../components/Panel.jsx";
import Icon from "../../components/Icon.jsx";
import PermissionsMatrixPreview from "./PermissionsMatrixPreview.jsx";
import DelegationTab from "./DelegationTab.jsx";
import SecurityTab from "./SecurityTab.jsx";
import { useActionDialog } from "../../components/useActionDialog.jsx";
import { useDialogAccessibility } from "../../components/useDialogAccessibility.js";
import {
  isApiConfigured,
  userFacingErrorMessage,
} from "../../services/apiClient.js";
import { managementApi } from "../../services/managementApi.js";
import { apiItems } from "../../services/useApiResource.js";
import {
  isRetiredRoleName,
  managedRolesFrom,
} from "../../utils/managedRoles.js";
import "../../styles/roles-workflow.css";

const tabs = [
  "Organisation",
  "Permissions",
  "Workflow",
  "Delegation",
  "Security",
];

const formatNaira = (value) =>
  new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

function RolesPage({ scope = "superadmin", onNavigate, onInvite }) {
  const { confirm, prompt, dialog } = useActionDialog();
  const [activeTab, setActiveTab] = useState("Organisation");
  const [departments, setDepartments] = useState([]);
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [positionOptions, setPositionOptions] = useState([]);
  const [users, setUsers] = useState([]);
  const [rules, setRules] = useState([]);
  const [delegations, setDelegations] = useState([]);
  const [delegationError, setDelegationError] = useState("");
  const [hierarchies, setHierarchies] = useState([]);
  const [errors, setErrors] = useState([]);
  const [loading, setLoading] = useState(isApiConfigured());
  const [positionEdits, setPositionEdits] = useState({});
  const [savingPosition, setSavingPosition] = useState("");
  const [notice, setNotice] = useState("");
  const [categoryEdits, setCategoryEdits] = useState({});
  const [categoryEditingId, setCategoryEditingId] = useState("");
  const [savingCategory, setSavingCategory] = useState("");
  const [roleEdits, setRoleEdits] = useState({});
  const [ruleForm, setRuleForm] = useState(null);
  const [delegationForm, setDelegationForm] = useState(null);
  const [busyId, setBusyId] = useState("");
  const [hierarchyEdits, setHierarchyEdits] = useState({});
  const [approvalLaddersOpen, setApprovalLaddersOpen] = useState(false);
  const [selectedRuleCategoryId, setSelectedRuleCategoryId] = useState("");
  const [ruleAmount, setRuleAmount] = useState("850000");
  const [approvalPreview, setApprovalPreview] = useState([]);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [previewError, setPreviewError] = useState("");
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryDescription, setNewCategoryDescription] = useState("");
  const [newCategoryPurchasedBy, setNewCategoryPurchasedBy] = useState("Requester");
  const [categoryFormOpen, setCategoryFormOpen] = useState(false);
  const [categoryBusy, setCategoryBusy] = useState(false);
  const [categoryDeleteBusyId, setCategoryDeleteBusyId] = useState("");
  const [departmentName, setDepartmentName] = useState("");
  const [departmentBusy, setDepartmentBusy] = useState(false);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState("");
  const [departmentFormOpen, setDepartmentFormOpen] = useState(false);
  const [departmentError, setDepartmentError] = useState("");
  const [departmentRestoreTarget, setDepartmentRestoreTarget] = useState(null);
  const [newRolePermissions, setNewRolePermissions] = useState([]);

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

  useEffect(() => {
    if (!isApiConfigured()) return undefined;
    let active = true;
    async function loadWorkflow() {
      const results = await Promise.allSettled([
        managementApi.listManagedDepartments({ active: true }),
        managementApi.listRoles(),
        managementApi.listPermissions(),
        managementApi.listRequestCategories(),
        managementApi.listApprovalRules(),
        managementApi.listDelegations(),
        managementApi.listPositions(),
        managementApi.listUsers({ status: "Active", page: 1, pageSize: 100 }),
      ]);
      if (!active) return;
      const [
        departmentResult,
        roleResult,
        permissionResult,
        categoryResult,
        ruleResult,
        delegationResult,
        positionResult,
        userResult,
      ] = results;
      const failures = [];
      const read = (result, label, setter) => {
        if (result.status === "fulfilled") setter(apiItems(result.value));
        else
          failures.push(
            `${label}: ${result.reason?.message || "could not be loaded"}`,
          );
      };
      read(departmentResult, "Departments", setDepartments);
      read(roleResult, "Roles", (result) => setRoles(managedRolesFrom(result)));
      read(permissionResult, "Permissions", setPermissions);
      read(categoryResult, "Request categories", setCategories);
      read(ruleResult, "Approval rules", setRules);
      read(delegationResult, "Delegations", setDelegations);
      if (positionResult.status === "fulfilled")
        setPositionOptions(apiItems(positionResult.value));
      if (userResult.status === "fulfilled")
        setUsers(apiItems(userResult.value));
      const departmentRows =
        departmentResult.status === "fulfilled"
          ? apiItems(departmentResult.value)
          : [];
      setSelectedDepartmentId(
        (current) => current || departmentRows[0]?.id || "",
      );
      const categoryRows =
        categoryResult.status === "fulfilled"
          ? apiItems(categoryResult.value)
          : [];
      setSelectedRuleCategoryId(
        (current) =>
          current ||
          categoryRows.find((category) => category.isActive !== false)?.id ||
          "",
      );
      const hierarchyResults = await Promise.allSettled(
        departmentRows.map((department) =>
          managementApi.getDepartmentApprovalHierarchy(department.id),
        ),
      );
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
  }, [scope]);

  const selectedDepartment = departments.find(
    (department) => String(department.id) === String(selectedDepartmentId),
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

  const visibleTabs =
    scope === "admin" ? tabs.filter((tab) => tab !== "Security") : tabs;
  const positions = hierarchies.flatMap((hierarchy) =>
    (hierarchy.positions || []).map((position) => ({
      ...position,
      departmentId: hierarchy.departmentId,
      departmentName: hierarchy.departmentName,
    })),
  );
  const selectedHierarchy = hierarchies.find(
    (hierarchy) =>
      String(hierarchy.departmentId) === String(selectedDepartmentId),
  );
  const selectedRuleCategory = categories.find(
    (category) => String(category.id) === String(selectedRuleCategoryId),
  );
  const formattedRuleAmount =
    ruleAmount.trim() === "" ? null : Number(ruleAmount);
  const categoryRules = rules.filter(
    (rule) =>
      String(rule.categoryId) === String(selectedRuleCategoryId) &&
      (!rule.departmentId ||
        String(rule.departmentId) === String(selectedDepartmentId)),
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
      (rule) => String(rule.departmentId) === String(selectedDepartmentId),
    ) || eligibleRules.find((rule) => !rule.departmentId);
  const ruleFormMin =
    ruleForm?.minAmount === "" || ruleForm?.minAmount == null
      ? NaN
      : Number(ruleForm.minAmount);
  const ruleFormMax =
    ruleForm?.maxAmount === "" || ruleForm?.maxAmount == null
      ? null
      : Number(ruleForm.maxAmount);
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
      !selectedDepartmentId ||
      (formattedRuleAmount != null &&
        (!Number.isFinite(formattedRuleAmount) || formattedRuleAmount < 0))
    ) {
      setApprovalPreview([]);
      setPreviewError("");
      return undefined;
    }
    let active = true;
    setPreviewBusy(true);
    setPreviewError("");
    const timer = window.setTimeout(async () => {
      try {
        const result = await managementApi.previewApprovalRoute({
          categoryId: selectedRuleCategoryId,
          departmentId: selectedDepartmentId,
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
    selectedDepartmentId,
    formattedRuleAmount,
    rules,
    hierarchies,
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
              key={row.id || row.positionId || row.key || row.name || index}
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
                  ? (departmentHierarchy.positions || []).map((item) => ({
                      positionId: item.positionId,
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
                          const position =
                            positionOptions.find(
                              (item) =>
                                String(item.id) === String(rung.positionId),
                            ) ||
                            departmentHierarchy.positions?.find(
                              (item) =>
                                String(item.positionId) ===
                                String(rung.positionId),
                            );
                          const title =
                            position?.title ||
                            position?.position ||
                            position?.name ||
                            "Approver";
                          return (
                            <span
                              className="rw-ladder-chip"
                              key={`${department.id}-${rung.positionId}-${index}`}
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
    const route = Array.isArray(approvalPreview)
      ? approvalPreview
      : apiItems(approvalPreview);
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
    const categoryLabel = (categoryId) =>
      categories.find((category) => String(category.id) === String(categoryId))
        ?.name || "Archived category";
    const allThresholdRules = [...rules].sort((a, b) => {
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
    const amountRuleLabel = matchedRule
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
          purchasedBy: newCategoryPurchasedBy,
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
        setNewCategoryPurchasedBy("Requester");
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
      if (!current && (!selectedRuleCategoryId || !selectedDepartmentId)) return;
      const categoryId = current?.categoryId || selectedRuleCategoryId;
      if (!categoryId) return;
      setSelectedRuleCategoryId(categoryId);
      if (current?.departmentId)
        setSelectedDepartmentId(current.departmentId);
      const startingAmount =
        formattedRuleAmount == null ? "" : String(formattedRuleAmount);
      setRuleForm({
        id: current?.id || "",
        categoryId,
        departmentId: current
          ? current.departmentId == null
            ? ""
            : String(current.departmentId)
          : selectedDepartmentId,
        minAmount:
          current?.minAmount ?? (startingAmount === "" ? 0 : startingAmount),
        maxAmount: current ? (current.maxAmount ?? "") : startingAmount,
        finalLevel:
          current?.finalLevel ||
          (current?.steps?.length
            ? ""
            : Math.max(1, selectedHierarchy?.positions?.length || 1)),
        useCustomSteps: Boolean(current?.steps?.length),
        steps: (current?.steps || []).map((step) => ({
          positionId: step.positionId,
          scope: step.scope || "Department",
        })),
        useApprovalLimits: Boolean(current?.useApprovalLimits),
        requiresReconciliation: Boolean(current?.requiresReconciliation),
        whenLastApproverAway: current?.whenLastApproverAway || "GoUpLadder",
        fallbackPositionId: current?.fallback?.positionId || "",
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
            draft.steps.some((step) => !step.positionId))) ||
        (draft.whenLastApproverAway === "SendTo" && !draft.fallbackPositionId)
      )
        return;
      setBusyId("rule:new");
      setErrors([]);
      setNotice("");
      try {
        const payload = {
          categoryId: draft.categoryId,
          departmentId: draft.departmentId || null,
          minAmount: Number(draft.minAmount),
          maxAmount: draft.maxAmount === "" ? null : Number(draft.maxAmount),
          finalLevel: draft.useCustomSteps ? null : finalLevel,
          steps: draft.useCustomSteps
            ? draft.steps.map((step) => ({
                positionId: step.positionId,
                scope: step.scope || "Department",
              }))
            : null,
          fallback:
            draft.whenLastApproverAway === "SendTo"
              ? {
                  positionId: draft.fallbackPositionId,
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
        if (draft.departmentId)
          setSelectedDepartmentId(draft.departmentId);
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
            Configure the categories people can choose, what each category
            means, and who buys the items.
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
          {categories.some((category) => category.isActive === false) && (
            <div className="rw-inactive-categories">
              <h4>Inactive categories</h4>
              {categories
                .filter((category) => category.isActive === false)
                .map((category) => (
                  <div className="rw-inactive-category" key={category.id}>
                    <div>
                      <b>{category.name}</b>
                      <small>Unavailable for new requests</small>
                    </div>
                    <button
                      type="button"
                      className="rw-secondary"
                      onClick={() => editCategory(category)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="rw-secondary"
                      disabled={Boolean(categoryDeleteBusyId)}
                      onClick={() => onReactivateCategory(category)}
                    >
                      {categoryDeleteBusyId === String(category.id)
                        ? "Saving…"
                        : "Reactivate"}
                    </button>
                  </div>
                ))}
            </div>
          )}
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
                <label className="rw-field-label">
                  Who buys this?
                  <select
                    value={categoryEdit.purchasedBy || "Requester"}
                    onChange={(event) =>
                      setCategoryEdits((current) => ({
                        ...current,
                        [editingCategory.id]: {
                          ...categoryEdit,
                          purchasedBy: event.target.value,
                        },
                      }))
                    }
                  >
                    <option value="Requester">Requester</option>
                    <option value="ProcurementOfficer">
                      Procurement Officer
                    </option>
                  </select>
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
              <label className="rw-field-label">
                Who buys this?
                <select
                  value={newCategoryPurchasedBy}
                  onChange={(event) =>
                    setNewCategoryPurchasedBy(event.target.value)
                  }
                >
                  <option value="Requester">Requester</option>
                  <option value="ProcurementOfficer">Procurement Officer</option>
                </select>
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
        <section className="rw-procurement-section rw-amount-section">
          <label className="rw-amount-label" htmlFor="rw-rule-amount">
            Preview amount
          </label>
          <div className="rw-amount-control">
            <span aria-hidden="true">₦</span>
            <input
              id="rw-rule-amount"
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={ruleAmount}
              onChange={(event) => setRuleAmount(event.target.value)}
              aria-label="Preview request amount in naira"
              placeholder="Any amount"
            />
          </div>
          <p className="rw-threshold-hint">
            The backend matches inclusive minimum and maximum amounts. Leave
            this blank to preview a rule for requests with no amount.
          </p>
        </section>
        <section className="rw-procurement-section rw-threshold-section">
          <header className="rw-threshold-heading">
            <div>
              <h3>All amount thresholds</h3>
              <p>
                Every configured range across categories and departments,
                including inactive rules.
              </p>
            </div>
            <button
              type="button"
              className="rw-secondary"
              onClick={() => openRuleEditor(null)}
              disabled={!selectedRuleCategoryId || !selectedDepartmentId}
            >
              ＋ Add amount rule
            </button>
          </header>
          {loading ? (
            <p className="rw-empty" role="status">
              Loading amount thresholds…
            </p>
          ) : allThresholdRules.length ? (
            <div className="rw-threshold-list">
              {allThresholdRules.map((rule) => {
                const ruleCategory = categories.find(
                  (category) =>
                    String(category.id) === String(rule.categoryId),
                );
                const categoryIsActive = ruleCategory?.isActive !== false;
                const ruleIsActive = rule.isActive !== false;
                const effective = ruleIsActive && categoryIsActive;
                return (
                  <article className="rw-threshold-row" key={rule.id}>
                    <div className="rw-threshold-copy">
                      <b>
                        {categoryLabel(rule.categoryId)} · {describeRange(rule)}
                      </b>
                      <span>
                        {departmentLabel(rule.departmentId)} ·{" "}
                        {rule.steps?.length
                          ? `${rule.steps.length}-step custom chain`
                          : `Department ladder through stage ${rule.finalLevel}`}
                        {rule.requiresReconciliation
                          ? " · Receipt reconciliation"
                          : ""}
                        {rule.useApprovalLimits
                          ? " · Rung limits can finish approval early"
                          : ""}
                      </span>
                    </div>
                    <span
                      className={
                        effective
                          ? "rw-threshold-status"
                          : "rw-threshold-status is-inactive"
                      }
                    >
                      {!ruleIsActive
                        ? "Off"
                        : categoryIsActive
                          ? "Active"
                          : "Category off"}
                    </span>
                    <div className="rw-threshold-actions">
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
                            className="rw-secondary"
                            disabled={busyId === `rule:${rule.id}`}
                            onClick={() => deactivateRule(rule)}
                          >
                            {busyId === `rule:${rule.id}`
                              ? "Turning off…"
                              : "Turn off"}
                          </button>
                        </>
                      )}
                    </div>
                  </article>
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
              <h3>See who approves</h3>
              {selectedRuleCategory && selectedDepartment && (
                <p>
                  {selectedRuleCategory.name} request for{" "}
                  <b>
                    {formattedRuleAmount == null
                      ? "any amount"
                      : money(formattedRuleAmount)}
                  </b>{" "}
                  in {selectedDepartment.name}.
                </p>
              )}
            </div>
            <button
              type="button"
              className="rw-primary rw-edit-chain"
              onClick={() => openRuleEditor(matchedRule)}
              disabled={!selectedRuleCategoryId || !selectedDepartmentId}
            >
              {matchedRule ? "Edit matching rule" : "Create approval rule"}
            </button>
          </header>
          {matchedRule?.steps?.length > 0 && (
            <p className="rw-threshold-hint" role="status">
              This matching rule uses a custom chain, so department ladder
              changes will not affect it. Edit the rule and choose “Use
              department ladder” to route requests through the ladder.
            </p>
          )}
          {!selectedRuleCategoryId || !selectedDepartmentId ? (
            <p className="rw-empty">
              Choose a category and department to preview the approval order.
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
            <div className="rw-route-preview">
              <div className="rw-route-start">
                <span>✓</span>
                <div>
                  <b>Requester sends the request</b>
                  <small>The chain starts here</small>
                </div>
              </div>
              {route.map((step, index) => (
                <div
                  className="rw-route-step"
                  key={step.id || `${step.position}-${index}`}
                >
                  <span className="rw-route-number">{index + 1}</span>
                  <div>
                    <b>
                      {step.position || step.title || `Approver ${index + 1}`}
                    </b>
                    <small>
                      {step.scope === "Bank"
                        ? "Bank-wide approval"
                        : "Department approval"}
                    </small>
                    <i>{amountRuleLabel}</i>
                  </div>
                </div>
              ))}
              <div className="rw-route-end">
                <span>₦</span>
                <div>
                  <b>Finance Officer pays</b>
                  <small>
                    {selectedRuleCategory?.purchasedBy === "ProcurementOfficer"
                      ? "To the vendor after every approver says yes"
                      : "From Bank78 after every approver says yes"}
                  </small>
                </div>
              </div>
              {selectedRuleCategory?.purchasedBy === "ProcurementOfficer" ? (
                <div className="rw-route-end">
                  <span>✓</span>
                  <div>
                    <b>Requester confirms delivery</b>
                    <small>After the items arrive</small>
                  </div>
                </div>
              ) : (
                <>
                  {matchedRule?.requiresReconciliation && (
                    <>
                      <div className="rw-route-end">
                        <span>↗</span>
                        <div>
                          <b>Requester uploads the receipt</b>
                          <small>After the purchase is complete</small>
                        </div>
                      </div>
                      <div className="rw-route-end">
                        <span>✓</span>
                        <div>
                          <b>Finance checks the receipt</b>
                          <small>To complete reconciliation</small>
                        </div>
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          ) : (
            <p className="rw-empty">
              No approval route was returned for this category, amount and
              department. Create a saved amount rule to define one.
            </p>
          )}
          {ruleForm && (
            <form className="rw-rule-editor" onSubmit={submitRule}>
              <div className="rw-rule-editor-heading">
                <div>
                  <h4>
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
                    onChange={(event) =>
                      setRuleForm((current) => ({
                        ...current,
                        categoryId: event.target.value,
                      }))
                    }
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
                    onChange={(event) =>
                      setRuleForm((current) => ({
                        ...current,
                        departmentId: event.target.value,
                      }))
                    }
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
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={ruleForm.minAmount}
                    onChange={(event) =>
                      setRuleForm((current) => ({
                        ...current,
                        minAmount: event.target.value,
                      }))
                    }
                  />
                </label>
                <label className="rw-field-label">
                  Maximum amount (₦)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="No limit"
                    value={ruleForm.maxAmount}
                    onChange={(event) =>
                      setRuleForm((current) => ({
                        ...current,
                        maxAmount: event.target.value,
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
                              positionId: positionOptions[0]?.id || "",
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
                        value={step.positionId}
                        onChange={(event) =>
                          setRuleForm((current) => ({
                            ...current,
                            steps: current.steps.map((item, i) =>
                              i === index
                                ? { ...item, positionId: event.target.value }
                                : item,
                            ),
                          }))
                        }
                      >
                        <option value="">Choose a position</option>
                        {positionOptions
                          .filter(
                            (position) =>
                              !ruleForm.steps.some(
                                (item, i) =>
                                  i !== index &&
                                  String(item.positionId) ===
                                    String(position.id),
                              ),
                          )
                          .map((position) => (
                            <option value={position.id} key={position.id}>
                              {position.title || position.name}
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
                      !positionOptions.some(
                        (position) =>
                          !ruleForm.steps.some(
                            (step) =>
                              String(step.positionId) === String(position.id),
                          ),
                      )
                    }
                    onClick={() =>
                      setRuleForm((current) => ({
                        ...current,
                        steps: [
                          ...current.steps,
                          {
                            positionId:
                              positionOptions.find(
                                (option) =>
                                  !current.steps.some(
                                    (step) =>
                                      String(step.positionId) ===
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
                            )?.positions?.length || 1
                          : Math.max(
                              ...hierarchies.map(
                                (item) => item.positions?.length || 0,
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
                      value={ruleForm.fallbackPositionId}
                      onChange={(event) =>
                        setRuleForm((current) => ({
                          ...current,
                          fallbackPositionId: event.target.value,
                        }))
                      }
                    >
                      <option value="">Choose a position</option>
                      {positionOptions.map((position) => (
                        <option value={position.id} key={position.id}>
                          {position.title || position.name}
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
              <label className="rw-rule-reconciliation rw-rule-limit-toggle">
                <input
                  type="checkbox"
                  checked={ruleForm.useApprovalLimits}
                  onChange={(event) =>
                    setRuleForm((current) => ({
                      ...current,
                      useApprovalLimits: event.target.checked,
                    }))
                  }
                />
                <span>
                  <b>Let approval limits finish a request early</b>
                  <small>
                    For NGN requests, an approver whose saved department-ladder
                    limit covers the amount can complete approval early, even
                    within a custom chain.
                  </small>
                </span>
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
          )}
        </section>
      </Panel>
    );
  };

  const renderApprovalLadder = () => {
    const hierarchy = selectedHierarchy;
    if (!hierarchy)
      return (
        <>
          <Panel className="rw-panel rw-workflow-ladder">
            <div className="rw-workflow-toolbar">
              <div>
                <h2>Approval ladder</h2>
                <p>The order a request climbs in a department.</p>
                <p className="rw-threshold-hint">
                  Saved ladder changes affect new requests that use the department
                  ladder. Custom-chain rules keep their own approvers, and
                  existing requests keep their saved approval route.
                </p>
              </div>
              <div className="rw-workflow-controls">
                <button
                  type="button"
                  className="rw-secondary"
                  onClick={() => setApprovalLaddersOpen(true)}
                >
                  View all ladders
                </button>
                <label className="rw-workflow-department">
                  <select
                    value={String(selectedDepartmentId)}
                    onChange={(event) =>
                      setSelectedDepartmentId(
                        departments.find(
                          (item) => String(item.id) === event.target.value,
                        )?.id || "",
                      )
                    }
                  >
                    <option value="">Choose a department</option>
                    {departments.map((department) => (
                      <option key={department.id} value={String(department.id)}>
                        {department.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
            <p className="rw-empty">
              {loading
                ? "Loading approval ladder…"
                : selectedDepartmentId
                  ? "No approval ladder was returned for this department."
                  : "Choose a department to view its approval ladder."}
            </p>
          </Panel>
          {renderProcurementRules()}
          {renderApprovalLadderDrawer()}
        </>
      );

    const rungs = ladderFor(hierarchy);
    const update = (next) =>
      setHierarchyEdits((current) => ({
        ...current,
        [hierarchy.departmentId]: next,
      }));
    const discard = () =>
      setHierarchyEdits((current) => {
        const next = { ...current };
        delete next[hierarchy.departmentId];
        return next;
      });
    return (
      <>
        <Panel className="rw-panel rw-workflow-ladder">
          <div className="rw-workflow-toolbar">
            <div>
              <h2>Approval ladder</h2>
              <p>The order a request climbs in a department.</p>
              <p className="rw-threshold-hint">
                Saved ladder changes affect new requests that use the department
                ladder. Custom-chain rules keep their own approvers, and
                existing requests keep their saved approval route. A rung limit
                is the most an approver can approve without sending the request
                higher; the first rung has no limit, and limits must stay level
                or increase up the ladder.
              </p>
            </div>
            <div className="rw-workflow-controls">
              <button
                type="button"
                className="rw-secondary"
                onClick={() => setApprovalLaddersOpen(true)}
              >
                View all ladders
              </button>
              <label className="rw-workflow-department">
                <select
                  value={String(selectedDepartmentId)}
                  onChange={(event) =>
                    setSelectedDepartmentId(
                      departments.find(
                        (item) => String(item.id) === event.target.value,
                      )?.id || "",
                    )
                  }
                >
                  <option value="">Choose a department</option>
                  {departments.map((department) => (
                    <option key={department.id} value={String(department.id)}>
                      {department.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
          <div className="rw-ladder-list">
            {rungs.map((rung, index) => (
              <div
                className="rw-ladder-row"
                key={hierarchy.departmentId + "-" + index}
              >
                <span className="rw-stage-number">{index + 1}</span>
                <select
                  aria-label={"Approver position " + (index + 1)}
                  value={rung.positionId}
                  onChange={(event) =>
                    update(
                      rungs.map((item, i) =>
                        i === index
                          ? { ...item, positionId: event.target.value }
                          : item,
                      ),
                    )
                  }
                >
                  {positionOptions.map((position) => (
                    <option
                      key={position.id}
                      value={position.id}
                      disabled={
                        String(rung.positionId) !== String(position.id) &&
                        rungs.some(
                          (item, i) =>
                            i !== index &&
                            String(item.positionId) === String(position.id),
                        )
                      }
                    >
                      {position.title || position.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label={"Scope for stage " + (index + 1)}
                  value={rung.scope || "Department"}
                  onChange={(event) =>
                    update(
                      rungs.map((item, i) =>
                        i === index
                          ? { ...item, scope: event.target.value }
                          : item,
                      ),
                    )
                  }
                >
                  <option value="Department">Department</option>
                  <option value="Bank">Bank-wide</option>
                </select>
                <label className="rw-ladder-limit">
                  <span>{index === 0 ? "No limit at start" : "Approval limit (₦)"}</span>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    inputMode="decimal"
                    aria-label={`Approval limit for stage ${index + 1}`}
                    placeholder={index === 0 ? "Not available" : "No limit"}
                    value={rung.approvalLimit ?? ""}
                    disabled={index === 0}
                    onChange={(event) =>
                      update(
                        rungs.map((item, i) =>
                          i === index
                            ? { ...item, approvalLimit: event.target.value }
                            : item,
                        ),
                      )
                    }
                  />
                </label>
                <div className="rw-ladder-actions">
                  <button
                    type="button"
                    aria-label="Move earlier"
                    disabled={index === 0}
                    onClick={() => {
                      const next = [...rungs];
                      [next[index - 1], next[index]] = [
                        next[index],
                        next[index - 1],
                      ];
                      update(next);
                    }}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    aria-label="Move later"
                    disabled={index === rungs.length - 1}
                    onClick={() => {
                      const next = [...rungs];
                      [next[index + 1], next[index]] = [
                        next[index],
                        next[index + 1],
                      ];
                      update(next);
                    }}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    aria-label="Remove position"
                    onClick={() => update(rungs.filter((_, i) => i !== index))}
                  >
                    ×
                  </button>
                </div>
              </div>
            ))}
          </div>
          <div className="rw-ladder-footer">
            <button
              type="button"
              className="rw-secondary"
              disabled={
                !positionOptions.some(
                  (item) =>
                    !rungs.some(
                      (rung) => String(rung.positionId) === String(item.id),
                    ),
                )
              }
              onClick={() =>
                update([
                  ...rungs,
                  {
                    positionId:
                      positionOptions.find(
                        (item) =>
                          !rungs.some(
                            (rung) =>
                              String(rung.positionId) === String(item.id),
                          ),
                      )?.id || "",
                    scope: "Department",
                    approvalLimit: "",
                  },
                ])
              }
            >
              + Add stage
            </button>
            <div>
              <button
                type="button"
                className="rw-secondary"
                disabled={
                  !hierarchyEdits[hierarchy.departmentId] ||
                  busyId === "ladder:" + hierarchy.departmentId
                }
                onClick={discard}
              >
                Cancel changes
              </button>
              <button
                type="button"
                className="rw-primary"
                onClick={() => saveLadder(hierarchy)}
                disabled={
                  busyId === "ladder:" + hierarchy.departmentId ||
                  !rungs.length ||
                  rungs.some((item) => !item.positionId)
                }
              >
                {busyId === "ladder:" + hierarchy.departmentId
                  ? "Saving…"
                  : "Save ladder"}
              </button>
            </div>
          </div>
        </Panel>
        {renderProcurementRules()}
        {renderApprovalLadderDrawer()}
      </>
    );
  };

  async function savePosition(position) {
    const id = position.positionId;
    const edit = positionEdits[id] || position;
    const role = roles.find(
      (item) =>
        item.name?.toLowerCase() ===
        String(position.suggestedRole || "").toLowerCase(),
    );
    if (!role?.id) {
      setErrors((current) => [
        ...current,
        `Could not find the role mapped to ${position.position}.`,
      ]);
      return;
    }
    setSavingPosition(id);
    setNotice("");
    try {
      const updated = await managementApi.updatePositionApprovalSettings(id, {
        roleId: role.id,
        canBeBypassed: Boolean(edit.canBeBypassed),
        requiresPasskey: Boolean(edit.requiresPasskey),
      });
      if (updated?.id) {
        setNotice("Sent to the Super Admin for approval.");
        return;
      }
      setHierarchies((current) =>
        current.map((hierarchy) => ({
          ...hierarchy,
          positions: (hierarchy.positions || []).map((item) =>
            item.positionId === id
              ? {
                  ...item,
                  canBeBypassed: edit.canBeBypassed,
                  requiresPasskey: edit.requiresPasskey,
                }
              : item,
          ),
        })),
      );
      setPositionEdits((current) => {
        const next = { ...current };
        delete next[id];
        return next;
      });
      setNotice(`${position.position} approval security settings saved.`);
    } catch (requestError) {
      setErrors((current) => [
        ...current,
        requestError.message || "Could not update position security.",
      ]);
    } finally {
      setSavingPosition("");
    }
  }

  function editCategory(category) {
    setCategoryEditingId(String(category.id));
    setCategoryEdits((current) => ({
      ...current,
      [category.id]: {
        name: category.name,
        description: category.description || "",
        purchasedBy: category.purchasedBy || "Requester",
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
        purchasedBy: edit.purchasedBy || "Requester",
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
      const result = await managementApi.updateRolePermissions(role.id, {
        permissions,
        reason: "Updated from Roles & workflow",
      });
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
        "This role can be deleted only when nobody holds it and no approval position uses it. The reason is saved in the audit log.",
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
      const result = await managementApi.createRole(payload);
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
      (hierarchy.positions || []).map((item) => ({
        positionId: item.positionId,
        scope: item.scope || "Department",
        approvalLimit: item.approvalLimit ?? "",
      }))
    );
  }

  async function saveLadder(hierarchy) {
    const rungs = ladderFor(hierarchy);
    setBusyId(`ladder:${hierarchy.departmentId}`);
    setNotice("");
    try {
      const result = await managementApi.updateDepartmentApprovalHierarchy(
        hierarchy.departmentId,
        {
          rungs: rungs.map((rung) => {
            const amount = rung.approvalLimit === "" || rung.approvalLimit == null
              ? null
              : Number(rung.approvalLimit);
            return {
              positionId: rung.positionId,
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
      const positions = result.positions || [];
      setHierarchies((current) =>
        current.map((item) =>
          item.departmentId === hierarchy.departmentId
            ? { ...item, ...result, positions }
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

  async function deleteDepartment(department) {
    const peopleCount = getDepartmentPeopleCount(department);
    if (peopleCount > 0) {
      setNotice("");
      setErrors([
        `${department.name} still has ${peopleCount} ${peopleCount === 1 ? "person" : "people"} assigned. Move them to another department or deactivate them first.`,
      ]);
      return;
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
    setErrors([]);
    setNotice("");
    try {
      await managementApi.deleteDepartment(department.id);
      setDepartments((current) =>
        current.filter((item) => item.id !== department.id),
      );
      if (selectedDepartmentId === department.id)
        setSelectedDepartmentId(
          departments.find((item) => item.id !== department.id)?.id || "",
        );
      setHierarchies((current) =>
        current.filter((item) => item.departmentId !== department.id),
      );
      setHierarchyEdits((current) => {
        const next = { ...current };
        delete next[department.id];
        return next;
      });
      setNotice(
        `${department.name} department deleted from the active department list.`,
      );
    } catch (error) {
      setErrors([error.message || "Could not delete this department."]);
    } finally {
      setDepartmentBusy(false);
    }
  }

  return (
    <div className="rw-page">
      {dialog}
      <PageHeader
        title="Roles"
        description="Set up departments, role access, workflow, delegation and security."
      />
      {errors.length > 0 && (
        <div
          role="alert"
          style={{
            margin: "0 0 14px",
            padding: "11px 14px",
            borderRadius: 12,
            background: "var(--error-bg)",
            color: "var(--error-text)",
            fontSize: 12,
          }}
        >
          {errors.map((error) => (
            <p key={error} style={{ margin: 0 }}>
              {error}
            </p>
          ))}
        </div>
      )}
      {notice && (
        <p role="status" style={{ color: "var(--status-ok-fg)", fontSize: 12 }}>
          {notice}
        </p>
      )}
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
          ["Workflow", "Delegation", "Security"].includes(activeTab)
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
                            {department.name}
                          </span>
                          <span className="rw-department-count">
                            {count} {count === 1 ? "person" : "people"}
                          </span>
                        </button>
                        {scope === "superadmin" && (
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
                        {summaryPeople.length}{" "}
                        {summaryPeople.length === 1 ? "person" : "people"}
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
                                    person.position ||
                                    "Team member"}
                                </small>
                              </span>
                            </div>
                            <span className="rw-member-role">
                              {person.position ||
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
        {activeTab === "Permissions" &&
          (scope === "superadmin" ? (
            <PermissionsMatrixPreview
              roles={roles}
              permissions={permissions}
              roleEdits={roleEdits}
              setRoleEdits={setRoleEdits}
              onSaveRole={saveRole}
              busyId={busyId}
              newRolePermissions={newRolePermissions}
              setNewRolePermissions={setNewRolePermissions}
              onCreateRole={createRole}
              onDeleteRole={scope === "superadmin" ? deleteRole : undefined}
              loading={loading}
            />
          ) : (
            <>
              {section(
                "Roles",
                "Edit the permission set for each role. The API applies permission and approval rules.",
                roles,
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
        {activeTab === "Security" && (
          <SecurityTab
            loading={loading}
            positions={positions}
            positionEdits={positionEdits}
            setPositionEdits={setPositionEdits}
            savePosition={savePosition}
            savingPosition={savingPosition}
          />
        )}
      </div>
    </div>
  );
}

export default RolesPage;
