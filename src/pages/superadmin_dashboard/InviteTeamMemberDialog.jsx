import { useEffect, useMemo, useState } from "react";
import { managementApi } from "../../services/managementApi.js";
import { useDialogAccessibility } from "../../components/useDialogAccessibility.js";
import { apiItems } from "../../services/useApiResource.js";
import { isSuperAdminRole, managedRolesFrom } from "../../utils/managedRoles.js";
import Icon from "../../components/Icon.jsx";
import "../../styles/invitation-dialogs.css";

const emptyInvite = { fullName: "", email: "", departmentId: "", roleId: "" };
const staffEmailPattern =
  /^[a-z]+(-[a-z]+)*\.[a-z]+(-[a-z]+)*[0-9]*@bank78\.co$/i;

function InviteTeamMemberDialog({ onClose, onBulkUpload, onComplete }) {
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
    Promise.all([managementApi.listDepartments(), managementApi.listRoles()])
      .then(([departmentResult, roleResult]) => {
        if (!active) return;
        setDepartments(apiItems(departmentResult));
        setRoles(managedRolesFrom(roleResult));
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
  }, []);

  const assignedRole = roles.find(
    (role) => String(role.id) === String(invite.roleId),
  );
  const departmentName =
    departments.find(
      (department) => String(department.id) === String(invite.departmentId),
    )?.name || "";
  const roleSummary = assignedRole?.name || "";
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
  const selectableRoles = roles.filter((role) => !isSuperAdminRole(role));

  const update = (key) => (event) =>
    setInvite((current) => ({ ...current, [key]: event.target.value }));

  function continueToReview(event) {
    event.preventDefault();
    setError("");
    if (invite.fullName.trim().length < 2) {
      setError("Enter the team member’s full name.");
      return;
    }
    if (!staffEmailPattern.test(invite.email.trim())) {
      setError("Use a unique staff email such as name@bank78.co.");
      return;
    }
    if (!invite.departmentId) {
      setError("Choose a department before continuing.");
      return;
    }
    if (
      !invite.roleId ||
      !selectableRoles.some((role) => String(role.id) === String(invite.roleId))
    ) {
      setError("Choose a role.");
      return;
    }
    setStep("review");
  }

  async function sendInvite(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = await managementApi.createUser({
        fullName: invite.fullName.trim(),
        email: invite.email.trim().toLowerCase(),
        departmentId: invite.departmentId,
        roleId:
          assignedRole?.name?.trim().toLowerCase() === "employee"
            ? null
            : invite.roleId,
      });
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
          <h2 id="invite-team-title">Invite team member</h2>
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
          <form className="invite-form" onSubmit={continueToReview}>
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
                placeholder="name@bank78.co"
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
                  {departments.map((department) => (
                    <option key={department.id} value={department.id}>
                      {department.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="invite-field">
                Role
                <select
                  required
                  value={invite.roleId}
                  onChange={update("roleId")}
                >
                  <option value="">Choose role</option>
                  {roles.map((role) => (
                    <option key={role.id} value={isSuperAdminRole(role) ? "" : role.id} disabled={isSuperAdminRole(role)}>
                      {isSuperAdminRole(role) ? `${role.name} (managed through handover)` : role.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {error && (
              <p className="invite-error" role="alert">
                {error}
              </p>
            )}
            <button
              type="submit"
              className="invite-primary"
              disabled={!departments.length || !selectableRoles.length}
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
            {error && (
              <p className="invite-error" role="alert">
                {error}
              </p>
            )}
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
