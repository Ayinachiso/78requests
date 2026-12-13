import { useEffect, useState } from "react";
import PageHeader from "../../components/PageHeader.jsx";
import Panel from "../../components/Panel.jsx";
import MetricCard from "../../components/MetricCard.jsx";
import Icon from "../../components/Icon.jsx";
import AuditCategoryTag from "../../components/AuditCategoryTag.jsx";
import { dashboardStyles as styles } from "../../styles/dashboardStyles.js";
import { managementApi } from "../../services/managementApi.js";
import { auditApi } from "../../services/auditApi.js";
import { isApiConfigured } from "../../services/apiClient.js";
import "../../styles/overview.css";
import "../../styles/audit-tags.css";

function OverviewPage({ onNavigate, onInvite, currentUser, refreshKey = 0 }) {
  const [people, setPeople] = useState([]);
  const [activity, setActivity] = useState([]);
  const [counts, setCounts] = useState({
    everyone: null,
    active: null,
    waiting: null,
    suspended: null,
  });
  const [loading, setLoading] = useState(isApiConfigured());
  const [error, setError] = useState("");
  const [installHint, setInstallHint] = useState(() => {
    try {
      return (
        window.localStorage.getItem("78requests-install-hint-dismissed") !==
        "true"
      );
    } catch {
      return true;
    }
  });
  useEffect(() => {
    if (!isApiConfigured()) {
      setLoading(false);
      return undefined;
    }
    setLoading(true);
    let active = true;
    Promise.allSettled([
      managementApi.listUsers({ page: 1, pageSize: 100 }),
      ...["Active", "Created", "Invited", "Suspended"].map((status) =>
        managementApi.listUsers({ status, page: 1, pageSize: 1 }),
      ),
      auditApi.list({ page: 1, pageSize: 5 }),
    ])
      .then(
        ([
          usersResult,
          activeResult,
          createdResult,
          invitedResult,
          suspendedResult,
          auditResult,
        ]) => {
          if (!active) return;
          const failures = [];
          if (usersResult.status === "fulfilled") {
            setPeople(usersResult.value?.items || []);
            setCounts((current) => ({
              ...current,
              everyone:
                usersResult.value?.totalCount ??
                usersResult.value?.items?.length ??
                0,
            }));
          } else
            failures.push(
              usersResult.reason?.message || "Could not load users.",
            );
          if (activeResult.status === "fulfilled")
            setCounts((current) => ({
              ...current,
              active:
                activeResult.value?.totalCount ??
                activeResult.value?.items?.length ??
                0,
            }));
          if (
            createdResult.status === "fulfilled" &&
            invitedResult.status === "fulfilled"
          )
            setCounts((current) => ({
              ...current,
              waiting:
                (createdResult.value?.totalCount ??
                  createdResult.value?.items?.length ??
                  0) +
                (invitedResult.value?.totalCount ??
                  invitedResult.value?.items?.length ??
                  0),
            }));
          if (suspendedResult.status === "fulfilled")
            setCounts((current) => ({
              ...current,
              suspended:
                suspendedResult.value?.totalCount ??
                suspendedResult.value?.items?.length ??
                0,
            }));
          if (auditResult.status === "fulfilled")
            setActivity(auditResult.value?.items || []);
          else
            failures.push(
              auditResult.reason?.message || "Could not load recent activity.",
            );
          setError(failures.join(" "));
        },
      )
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [currentUser?.id, refreshKey]);
  const titleName =
    currentUser?.fullName || currentUser?.name || currentUser?.email || "";
  const dismissInstallHint = () => {
    setInstallHint(false);
    try {
      window.localStorage.setItem("78requests-install-hint-dismissed", "true");
    } catch {
      /* The hint can still be dismissed for this visit. */
    }
  };
  return (
    <>
      <PageHeader
        eyebrow="Super Admin"
        title={
          titleName ? `Good morning, ${titleName.split(" ")[0]}` : "Super Admin"
        }
        description="Manage company access, roles, and request workflow."
        actions={
          <>
            <button
              type="button"
              onClick={() => onNavigate("make-request")}
              style={styles.secondaryButton}
            >
              <Icon name="send" size={17} />
              Make a request
            </button>
            <button type="button" onClick={onInvite} style={styles.button}>
              <Icon name="plus" size={17} />
              Invite team member
            </button>
          </>
        }
      />
      {installHint && (
        <section
          role="note"
          aria-label="Install 78 Requests"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 14,
            marginBottom: 18,
            padding: "16px 20px",
            borderRadius: 20,
            background: "var(--mint-soft)",
          }}
        >
          <span
            aria-hidden="true"
            style={{
              display: "grid",
              flex: "0 0 auto",
              width: 44,
              height: 44,
              placeItems: "center",
              borderRadius: "50%",
              background: "var(--mint)",
            }}
          >
            <Icon name="plus" size={22} />
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <b style={{ display: "block", fontSize: 14 }}>
              Add 78 Requests to your home screen
            </b>
            <span
              style={{
                display: "block",
                marginTop: 5,
                fontSize: 12,
                lineHeight: 1.6,
              }}
            >
              1. iPhone: tap Share, then “Add to Home Screen”
              <br />
              2. Android: tap the menu, then “Install app”
            </span>
          </div>
          <button
            type="button"
            onClick={dismissInstallHint}
            style={{
              ...styles.secondaryButton,
              minHeight: 36,
              padding: "0 16px",
            }}
          >
            Got it
          </button>
        </section>
      )}
      {error && (
        <p
          role="alert"
          style={{
            margin: "0 0 12px",
            padding: 11,
            borderRadius: 12,
            background: "var(--error-bg)",
            color: "var(--error-text)",
            fontSize: 12,
          }}
        >
          {error}
        </p>
      )}
      <div
        className="workspace-grid-four"
        style={{ ...styles.gridFour, marginBottom: 18 }}
      >
        <MetricCard
          label="Everyone"
          value={loading || counts.everyone === null ? "—" : counts.everyone}
          icon="users"
          onClick={() => onNavigate("users")}
        />
        <MetricCard
          label="Active"
          value={loading || counts.active === null ? "—" : counts.active}
          icon="check"
          onClick={() => onNavigate("users")}
          tint="var(--status-ok-bg)"
        />
        <MetricCard
          label="Waiting to join"
          value={loading || counts.waiting === null ? "—" : counts.waiting}
          icon="activity"
          onClick={() => onNavigate("users")}
          tint="var(--status-lavender-bg)"
        />
        <MetricCard
          label="Suspended"
          value={loading || counts.suspended === null ? "—" : counts.suspended}
          icon="lock"
          onClick={() => onNavigate("users")}
          tint="var(--status-warn-bg)"
        />
      </div>
      <div style={{ display: "grid", gap: 16 }}>
        <Panel className="attention-panel">
          <div className="overview-attention-heading">
            <h2
              style={{
                margin: 0,
                fontFamily: "Sora, Inter, sans-serif",
                fontSize: 18,
              }}
            >
              Attention needed
            </h2>
            <button
              type="button"
              className="overview-attention-invite"
              onClick={onInvite}
              style={styles.button}
            >
              Invite team member
            </button>
          </div>
          {people
            .filter((person) =>
              ["Created", "Invited", "Suspended"].includes(person.status),
            )
            .slice(0, 4)
            .map((person) => (
              <div
                key={person.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  padding: "10px 0",
                  borderTop: "1px solid var(--line-soft)",
                }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b style={{ display: "block", fontSize: 13 }}>
                    {person.fullName}
                  </b>
                  <span style={{ color: "var(--muted)", fontSize: 11 }}>
                    {person.email} · {person.status}
                  </span>
                </div>
              </div>
            ))}
          {!loading &&
            !people.some((person) =>
              ["Created", "Invited", "Suspended"].includes(person.status),
            ) && (
              <p style={{ color: "var(--muted)", fontSize: 12 }}>
                No people currently need attention.
              </p>
            )}
        </Panel>
        <Panel>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              marginBottom: 8,
            }}
          >
            <h2
              style={{
                display: "flex",
                alignItems: "center",
                gap: 7,
                margin: 0,
                fontFamily: "Sora, Inter, sans-serif",
                fontSize: 18,
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background: "var(--ink)",
                }}
              />
              Live activity
            </h2>
            <button
              type="button"
              onClick={() => onNavigate("audit")}
              style={styles.secondaryButton}
            >
              See everything
            </button>
          </div>
          {activity.map((entry) => (
            <div
              key={entry.id}
              className="overview-live-activity-row"
            >
              <span className="overview-live-activity-time">
                {entry.createdAt
                  ? new Date(entry.createdAt).toLocaleString()
                  : ""}
              </span>
              <div className="overview-live-activity-copy">
                <b>
                  {String(entry.action || "").replace(
                    /([a-z])([A-Z])/g,
                    "$1 $2",
                  )}
                </b>
                <span>
                  {entry.actorName || entry.actorEmail || ""}
                </span>
              </div>
              <AuditCategoryTag category={entry.category} />
            </div>
          ))}
          {!loading && !activity.length && (
            <p
              style={{
                padding: "12px 8px",
                color: "var(--muted)",
                fontSize: 12,
              }}
            >
              {error
                ? "Activity could not be loaded."
                : "No activity has been recorded yet."}
            </p>
          )}
        </Panel>
      </div>
    </>
  );
}
export default OverviewPage;
