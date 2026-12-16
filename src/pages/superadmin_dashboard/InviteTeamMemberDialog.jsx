import { useEffect, useMemo, useState } from "react";
import { managementApi } from "../../services/managementApi.js";
import { useDialogAccessibility } from "../../components/useDialogAccessibility.js";
import { apiItems } from "../../services/useApiResource.js";
import { isPeopleOperationsDepartment, isSuperAdminRole, isLikelyAdminRoleName } from "../../utils/managedRoles.js";
import { passkeyApi } from "../../services/passkeyApi.js";
import Icon from "../../components/Icon.jsx";
import InlineErrorPopup from "../../components/InlineErrorPopup.jsx";
import "../../styles/invitation-dialogs.css";

const emptyInvite = { fullName: "", email: "", departmentId: "", roleId: "" };
const staffEmailPattern =
  /^[a-z]+(-[a-z]+)*\.[a-z]+(-[a-z]+)*[0-9]*@bank78\.co$/i;
const normalizedName = (value) => String(value || "").trim().toLowerCase();
const isPeopleOnboardingRole = (value) => /^(team\s*lead|head\s*of\s*department)$/i.test(String(value || "").trim());

function InviteTeamMemberDialog({ onClose, onBulkUpload, onComplete, scope = "superadmin", initialValues = null }) {
  const [step, setStep] = useState("details");
  const [invite, setInvite] = useState(emptyInvite);
  const [departments, setDepartments] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dialogRef = useDialogAccessibility({
    onEscape: () => { if (!busy) onClose(); },
  });

  useEffect(() => {
    let active = true;
    Promise.all([managementApi.listDepartments(), managementApi.listRoleOptions()])
      .then(([departmentResult, roleResult]) => {
        if (!active) return;
        const departmentRows = apiItems(departmentResult);
        const roleRows = apiItems(roleResult);
        setDepartments(departmentRows);
        setRoles(roleRows);
        if (initialValues) {
          const initialDepartment = departmentRows.find((department) => {
            const name = normalizedName(department.name);
            const requestedName = normalizedName(initialValues.departmentName);
            return name === requestedName || (isPeopleOperationsDepartment(name) && isPeopleOperationsDepartment(requestedName));
          });
          const initialRole = roleRows.find((role) =>
            normalizedName(role.name || role.title) === normalizedName(initialValues.roleName),
          );
          setInvite((current) => ({
            ...current,
            departmentId: current.departmentId || initialDepartment?.id || "",
            roleId: current.roleId || initialRole?.id || "",
          }));
        }
      })
      .catch((requestError) => {
        if (active)
          setError(
            requestError.message || "Invitation options could not be loaded.",
          );
      })
      .finally(() => {
        if (active) setLoadingOptions(false);
      });
    return () => {
      active = false;
    };
  }, [initialValues]);

  const assignedRole = roles.find(
    (role) => String(role.id) === String(invite.roleId),
  );
  const departmentName =
    departments.find(
      (department) => String(department.id) === String(invite.departmentId),
    )?.name || "";
  const roleSummary = assignedRole?.name || "Employee";
  const selectedPeopleOperations = isPeopleOperationsDepartment(departmentName);
  const selectedOnboardingRole = selectedPeopleOperations && isPeopleOnboardingRole(roleSummary);
  const selectableDepartments = scope === "superadmin"
    ? departments
    : departments.filter((department) => !isPeopleOperationsDepartment(department.name));
  const initials = useMemo(
    () =>
      invite.fullName
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0])
        .join("")
        .toUpperCase(),
    [invite.fullName],
  );
  const hasStarted = Boolean(invite.fullName.trim() || invite.email.trim());
  const selectableRoles = roles.filter((role) => !isSuperAdminRole(role) && !/compliance|auditor|hr\s*officer/i.test(role.name || "") && (scope === "superadmin" || !isLikelyAdminRoleName(role.name)));

  const update = (key) => (event) => {
    const value = event.target.value;
    setInvite((current) => {
      if (key !== "fullName") return { ...current, [key]: value };
      const parts = value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const generatedEmail = parts.length >= 2
        ? `${parts[0].replace(/[^a-z0-9-]/g, "")}.${parts.at(-1).replace(/[^a-z0-9-]/g, "")}@bank78.co`
        : "";
      const previousGenerated = current.fullName.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const wasAutoFilled = !current.email || (previousGenerated.length >= 2 && current.email === `${previousGenerated[0]}.${previousGenerated.at(-1)}@bank78.co`);
      return { ...current, fullName: value, email: wasAutoFilled ? generatedEmail : current.email };
    });
  };

  function continueToReview(event) {
    event.preventDefault();
    setError("");
    if (invite.fullName.trim().length < 2) {
      setError("Enter the team member’s full name.");
      return;
    }
    if (!staffEmailPattern.test(invite.email.trim())) {
      setError("Use a unique staff email in the firstname.lastname@bank78.co format.");
      return;
    }
    if (!invite.departmentId || !selectableDepartments.some((department) => String(department.id) === String(invite.departmentId))) {
      setError("Choose a department before continuing.");
      return;
    }
    if (invite.roleId && !selectableRoles.some((role) => String(role.id) === String(invite.roleId))) {
      setError("Choose an available role.");
      return;
    }
    setStep("review");
  }

  async function sendInvite(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const body = {
        fullName: invite.fullName.trim(),
        email: invite.email.trim().toLowerCase(),
        departmentId: invite.departmentId,
        roleId: !invite.roleId || assignedRole?.name?.trim().toLowerCase() === "employee" ? null : invite.roleId,
      };
      const result = await passkeyApi.runProtectedAction("ChangeAdminAccount", "00000000-0000-0000-0000-000000000000", (confirmation) => managementApi.createUser(body, confirmation));
      onComplete?.(result);
    } catch (requestError) {
      setError(requestError.message || "Could not send the invitation.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="invite-dialog-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <section
        ref={dialogRef}
        tabIndex={-1}
        className="invite-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="invite-team-title"
      >
        <header className="invite-dialog-header">
          <h2 id="invite-team-title">{initialValues?.title || "Invite team member"}</h2>
          <div className="invite-header-actions">
            <button
              type="button"
              className="invite-bulk-shortcut"
              onClick={onBulkUpload}
              disabled={busy}
            >
              <Icon name="upload" size={15} />
              Bulk upload
            </button>
            <button
              type="button"
              className="invite-close"
              aria-label="Close invitation"
              onClick={onClose}
              disabled={busy}
            >
              <Icon name="close" size={18} />
            </button>
          </div>
        </header>

        <div
          className="invite-progress"
          aria-label={
            step === "details" ? "Step 1 of 2: Details" : "Step 2 of 2: Review"
          }
        >
          <div className={step === "details" ? "is-current" : "is-complete"}>
            <span />
            <b>Details</b>
          </div>
          <div className={step === "review" ? "is-current" : ""}>
            <span />
            <b>Review</b>
          </div>
        </div>

        {hasStarted && (
          <div className="invite-person-preview">
            <span aria-hidden="true" className="invite-person-avatar">
              {initials}
            </span>
            <span>
              {invite.fullName.trim() && <b>{invite.fullName.trim()}</b>}
              {invite.email.trim() && (
                <small>{invite.email.trim().toLowerCase()}</small>
              )}
            </span>
          </div>
        )}

        {loadingOptions ? (
          <p role="status" className="invite-loading">
            Loading departments and roles…
          </p>
        ) : step === "details" ? (
          <form noValidate className="invite-form" onSubmit={continueToReview}>
            <label className="invite-field">
              Full name
              <input
                autoFocus
                required
                minLength={2}
                maxLength={150}
                placeholder="e.g. Ife Daniels"
                value={invite.fullName}
                onChange={update("fullName")}
              />
            </label>
            <label className="invite-field">
              Company email (their login)
              <input
                required
                type="email"
                placeholder="firstname.lastname@bank78.co"
                value={invite.email}
                onChange={update("email")}
              />
            </label>
            <div className="invite-form-pair">
              <label className="invite-field">
                Department
                <select
                  required
                  value={invite.departmentId}
                  onChange={update("departmentId")}
                >
                  <option value="">Choose department</option>
                  {selectableDepartments.map((department) => (
                    <option key={department.id} value={department.id}>
                      {department.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="invite-field">
                Role
                <select
                  value={invite.roleId}
                  onChange={update("roleId")}
                >
                  <option value="">Employee</option>
                  {selectableRoles.filter((role) => role.name?.toLowerCase() !== "employee").map((role) => (
                    <option key={role.id} value={role.id}>{role.name}{selectedPeopleOperations && isPeopleOnboardingRole(role.name) ? " · onboarding role" : ""}</option>
                  ))}
                </select>
              </label>
            </div>
            {selectedPeopleOperations && <div className={`invite-access-note${selectedOnboardingRole ? " is-enabled" : ""}`} role="status">
              <span className="invite-access-note-mark" aria-hidden="true">{selectedOnboardingRole ? "✓" : "i"}</span>
              <span><b>{selectedOnboardingRole ? "Onboarding access through the approval ladder" : "People Operations access"}</b><small>{selectedOnboardingRole
                ? `${roleSummary} receives onboarding access when it sits above Employee on the People Operations approval ladder. Access is available after the account becomes active.`
                : "Assign Team Lead or Head of Department and keep that role above Employee on the People Operations approval ladder to provide onboarding access."}</small></span>
            </div>}
            <InlineErrorPopup message={error} onClose={() => setError("")} />
            <button
              type="submit"
              className="invite-primary"
              disabled={!selectableDepartments.length || !selectableRoles.length}
            >
              Continue
            </button>
          </form>
        ) : (
          <form className="invite-review" onSubmit={sendInvite}>
            <p className="invite-review-intro">
              Check the details before we send a one-time link to set their
              password.
            </p>
            <dl className="invite-summary">
              <div>
                <dt>Full name</dt>
                <dd>{invite.fullName.trim()}</dd>
              </div>
              <div>
                <dt>Company email</dt>
                <dd>{invite.email.trim().toLowerCase()}</dd>
              </div>
              <div>
                <dt>Department</dt>
                <dd>{departmentName}</dd>
              </div>
              <div>
                <dt>Role</dt>
                <dd>{roleSummary}</dd>
              </div>
            </dl>
            {selectedOnboardingRole && <div className="invite-access-note is-enabled" role="status">
              <span className="invite-access-note-mark" aria-hidden="true">✓</span>
              <span><b>Onboarding access through the approval ladder</b><small>{roleSummary} receives access when it sits above Employee on the People Operations approval ladder. Access is available after the account becomes active.</small></span>
            </div>}
            <InlineErrorPopup message={error} onClose={() => setError("")} />
            <div className="invite-review-actions">
              <button
                type="button"
                className="invite-secondary"
                disabled={busy}
                onClick={() => {
                  setError("");
                  setStep("details");
                }}
              >
                Back to details
              </button>
              <button type="submit" className="invite-primary" disabled={busy}>
                {busy ? "Sending invitation…" : "Send invitation"}
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}

export default InviteTeamMemberDialog;
