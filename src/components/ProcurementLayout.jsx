import { useEffect, useState } from 'react'
import Icon from './Icon.jsx'
import Avatar from './Avatar.jsx'
import { Button } from './ProcurementUI.jsx'
import { canAccessDashboardPage, roleLabels, roleNavigation } from '../data/productNavigation.js'
import AccessibilityPanel from './AccessibilityPanel.jsx'
import { tokens } from '../styles/tokens.js'
import { responsiveDashboardCss } from '../styles/dashboardStyles.js'
import FeedbackToast from './FeedbackToast.jsx'
import AccountProfileMenu from './AccountProfileMenu.jsx'
import brandMark from '../assets/icons/78-requests-mark-black.svg'
import { workflowApi } from '../services/workflowApi.js'
import { isApiConfigured } from '../services/apiClient.js'
import { apiItems } from '../services/useApiResource.js'
import { dateTime } from '../services/requestPresentation.js'
import { notificationPage } from '../services/notificationNavigation.js'

const css = `
html, body, #root { min-height: 100%; margin: 0; }
*, *::before, *::after { box-sizing: border-box; }
body { background: var(--app-bg); color: var(--ink); font-family: Inter, system-ui, sans-serif; }
button, input, textarea, select { font: inherit; }
  .workspace-app > a:focus { left:8px !important; }
button:focus-visible, a:focus-visible, input:focus-visible, textarea:focus-visible, select:focus-visible { outline: 3px solid var(--focus); outline-offset: 3px; }
  .workspace-app { min-height:100vh; background:var(--app-bg); color:var(--ink); }
.workspace-app[data-theme=dark] { color-scheme:dark; }
  .workspace-sidebar { position:fixed; inset:0 auto 0 0; z-index:10; width:248px; padding:22px 14px 16px; display:flex; flex-direction:column; gap:22px; background:var(--nav-bg); color:var(--nav-text); transition:width .18s ease; }
  .workspace-main { min-height:100vh; margin-left:248px; transition:margin-left .18s ease; }
  .workspace-header { position:sticky; top:0; z-index:8; min-height:72px; display:flex; align-items:center; justify-content:space-between; gap:16px; padding:0 30px; border-bottom:1px solid var(--line); background:var(--surface); }
.workspace-superadmin-profile > span,.workspace-app[data-role=admin] .workspace-header button>span,.workspace-app[data-role=employee] .workspace-header button>span,.workspace-app:is([data-role=approver],[data-role=compliance]) .workspace-header button>span,.workspace-app[data-role=finance] .workspace-header button>span { border-radius:50% !important; background:#171717 !important; color:var(--mint) !important; }
.workspace-content { width:min(100%, 1500px); margin:auto; padding:28px 30px 60px; }
.workspace-brand { display:flex; align-items:center; gap:10px; color:var(--nav-text); font:700 18px Sora,sans-serif; letter-spacing:-.05em; }
  .workspace-brand-logo { width:34px; height:34px; flex:0 0 34px; object-fit:contain; }
  .workspace-sidebar[data-collapsed=true] .workspace-brand-label,
  .workspace-sidebar[data-collapsed=true] .workspace-nav-label,
  .workspace-sidebar[data-collapsed=true] .workspace-nav-badge,
  .workspace-sidebar[data-collapsed=true] .workspace-profile-copy,
  .workspace-sidebar[data-collapsed=true] > div:last-child { display:none; }
  .workspace-app[data-role=superadmin][data-theme=dark] .workspace-brand-logo { filter:invert(1); }
  .workspace-nav { display:grid; gap:5px; }
.workspace-nav button { min-height:48px; display:flex; align-items:center; gap:14px; width:100%; padding:0 16px; border:0; border-radius:999px; background:transparent; color:inherit; text-align:left; font:600 15px Inter,sans-serif; cursor:pointer; }
  .workspace-nav button[aria-current=page] { background:var(--nav-active); color:var(--mint); font-weight:650; }
  .workspace-sidebar[data-collapsed=true]:not(:hover) .workspace-nav button[data-nav-item=flagged] { position:relative; }
  .workspace-sidebar[data-collapsed=true]:not(:hover) .workspace-nav button[data-nav-item=flagged] .workspace-nav-badge { position:absolute;top:3px;right:4px;min-width:17px;height:17px;display:grid!important;place-items:center;padding:0 3px!important;border-radius:999px;background:var(--mint)!important;color:#163b36!important;font-size:9px!important;z-index:2; }
  .workspace-mobile-nav { display:none; }
  .workspace-sidebar[data-collapsed=true] { width:76px; padding-inline:10px; }
  .workspace-sidebar[data-collapsed=true] .workspace-brand { width:100%; justify-content:center !important; }
  .workspace-sidebar[data-collapsed=true] + .workspace-main { margin-left:76px; }
  @media (min-width:901px) {
    .workspace-sidebar[data-collapsed=true]:hover,
.workspace-sidebar[data-collapsed=true]:hover { width:248px; padding:22px 14px 16px; align-items:stretch; box-shadow:8px 0 28px rgba(20,20,20,.1); }
    .workspace-sidebar[data-collapsed=true]:hover + .workspace-main { margin-left:248px; }
    .workspace-sidebar[data-collapsed=true]:hover .workspace-brand,
    .workspace-sidebar[data-collapsed=true]:hover .workspace-brand { justify-content:flex-start !important; }
    .workspace-sidebar[data-collapsed=true]:hover .workspace-brand-label,
    .workspace-sidebar[data-collapsed=true]:hover .workspace-brand-label,
    .workspace-sidebar[data-collapsed=true]:hover .workspace-nav-label,
    .workspace-sidebar[data-collapsed=true]:hover .workspace-nav-label,
    .workspace-sidebar[data-collapsed=true]:hover .workspace-profile-copy,
    .workspace-sidebar[data-collapsed=true]:hover > div:last-child,
    .workspace-sidebar[data-collapsed=true]:hover .workspace-profile-copy,
    .workspace-sidebar[data-collapsed=true]:hover .workspace-nav-badge,
    .workspace-sidebar[data-collapsed=true]:hover .workspace-nav-badge { display:inline-block; }
    .workspace-sidebar[data-collapsed=true]:hover .workspace-nav button,
    .workspace-sidebar[data-collapsed=true]:hover .workspace-nav button { width:100%; height:44px; min-height:44px; justify-content:flex-start; padding:0 12px; margin:0; border-radius:14px; }
  }
  .workspace-app[data-role=superadmin] { --app-bg:#fff; --topbar-bg:#fff; --surface:#fff; --surface-muted:#f7f7f4; --line:#e8e6df; --line-soft:#eeede8; --muted:#5d6475; --mint:#b2f1e7; --mint-soft:#d7f7f3; --accent:#171717; --focus:#163b36; --nav-bg:#fff; --nav-text:#181818; --nav-muted:#687065; --nav-active:#f4f5f2; --profile-bg:#f4f5f2; }
  .workspace-app[data-role=superadmin][data-theme=dark] { --app-bg:#101512; --topbar-bg:#141b17; --surface:#18201b; --surface-muted:#202923; --ink:#f0f3ee; --muted:#b2bbb4; --line:#303a33; --line-soft:#28322b; --mint:#8ccdb8; --mint-soft:#244238; --wash:#244238; --wash-ink:#eff8f2; --accent:#9fe1cc; --focus:#b2f1e7; --on-inverse:#101512; --nav-bg:#101512; --nav-text:#f0f3ee; --nav-muted:#94a198; --nav-active:#202923; --profile-bg:#202923; --status-ok-bg:#1c3830; --status-ok-fg:#b7e7d4; --status-info-bg:#243648; --status-info-fg:#c2d9f2; --status-warn-bg:#473a1e; --status-warn-fg:#f7dda0; --status-danger-bg:#492b2b; --status-danger-fg:#ffc0b8; --status-muted-bg:#303832; --status-muted-fg:#d0d8d1; --status-lavender-bg:#382e4a; --status-lavender-fg:#ded0ff; --status-salmon-bg:#49352d; --status-salmon-fg:#ffd2b8; color-scheme:dark; }
  .workspace-app[data-role=superadmin] .workspace-sidebar { width:96px; padding:22px 20px 24px; align-items:center; background:var(--nav-bg); color:var(--nav-text); border-right:0; box-shadow:none; }
  .workspace-app[data-role=superadmin] .workspace-main { margin-left:96px; }
  .workspace-app[data-role=superadmin] .workspace-sidebar .workspace-brand { display:flex; }
  .workspace-app[data-role=superadmin] .workspace-sidebar .workspace-brand { position:fixed; top:22px; left:32px; z-index:15; width:max-content; justify-content:flex-start !important; }
  .workspace-app[data-role=superadmin] .workspace-sidebar .workspace-brand-label { display:inline-block; width:auto; height:auto; color:var(--ink); }
  .workspace-app[data-role=superadmin] .workspace-sidebar > button { display:flex; }
  .workspace-app[data-role=superadmin] .workspace-sidebar > div:last-child { display:flex; }
  .workspace-app[data-role=superadmin] .workspace-sidebar[data-collapsed=true] > div:last-child { display:none !important; }
  .workspace-app[data-role=superadmin] .workspace-nav { width:100%; gap:10px; margin-top:89px; }
  .workspace-app[data-role=superadmin] .workspace-nav button { width:48px; height:48px; min-height:48px; justify-content:center; padding:0; margin:0 auto; border-radius:50%; background:transparent; color:var(--ink); }
  .workspace-app[data-role=superadmin] .workspace-nav button[aria-current=page] { background:#171717; color:var(--mint); }
  .workspace-app[data-role=superadmin][data-theme=dark] .workspace-nav button[aria-current=page] { background:var(--mint); color:#101512; }
  .workspace-app[data-role=superadmin] .workspace-header { min-height:80px; margin-left:-96px; width:calc(100% + 96px); padding:0 38px 0 32px; border-bottom:0; background:var(--topbar-bg); }
  .workspace-app[data-role=superadmin] .workspace-main { padding-left:0; }
  .workspace-app[data-role=superadmin] .workspace-content { width:100%; max-width:1500px; margin:0; padding:24px 40px 70px 16px; }
  .workspace-app[data-role=superadmin] .workspace-header-brand { display:none !important; }
  .workspace-app[data-role=superadmin] .workspace-header > div:first-child > span:not(.workspace-header-brand) { display:none !important; }
  .workspace-app[data-role=superadmin] .workspace-header > div:last-child > label { display:none !important; }
  .workspace-app[data-role=superadmin] .workspace-sidebar[data-collapsed=true]:hover,
  .workspace-app[data-role=superadmin] .workspace-sidebar[data-collapsed=true]:hover { width:260px; padding:22px 16px 24px; align-items:stretch; }
  .workspace-app[data-role=superadmin] .workspace-sidebar[data-collapsed=true]:hover + .workspace-main { margin-left:260px; }
  .workspace-app[data-role=superadmin] .workspace-sidebar[data-collapsed=true]:hover .workspace-brand-label,
  .workspace-app[data-role=superadmin] .workspace-sidebar[data-collapsed=true]:hover .workspace-brand-label,
  .workspace-app[data-role=superadmin] .workspace-sidebar[data-collapsed=true]:hover .workspace-nav-label,
  .workspace-app[data-role=superadmin] .workspace-sidebar[data-collapsed=true]:hover .workspace-nav-label,
  .workspace-app[data-role=superadmin] .workspace-sidebar[data-collapsed=true]:hover .workspace-nav-badge,
  .workspace-app[data-role=superadmin] .workspace-sidebar[data-collapsed=true]:hover .workspace-nav-badge { display:inline-block; }
  .workspace-app[data-role=superadmin] .workspace-sidebar[data-collapsed=true]:hover .workspace-profile-copy,
  .workspace-app[data-role=superadmin] .workspace-sidebar[data-collapsed=true]:hover .workspace-profile-copy { display:block; }
  .workspace-app[data-role=superadmin] .workspace-sidebar[data-collapsed=true]:hover .workspace-nav button,
  .workspace-app[data-role=superadmin] .workspace-sidebar[data-collapsed=true]:hover .workspace-nav button { width:100%; height:48px; min-height:48px; justify-content:flex-start; padding:0 14px; margin:0; border-radius:999px; }
  .workspace-app[data-role=superadmin] .workspace-sidebar[data-collapsed=true]:hover .workspace-nav button > span,
  .workspace-app[data-role=superadmin] .workspace-sidebar[data-collapsed=true]:hover .workspace-nav button > span { display:inline-flex !important; }
  .workspace-app[data-role=superadmin] .workspace-sidebar[data-collapsed=true]:hover > div:last-child,
  .workspace-app[data-role=superadmin] .workspace-sidebar[data-collapsed=true]:hover > div:last-child { align-items:center; justify-content:flex-start !important; padding:12px !important; }
  .workspace-app[data-role=superadmin] .workspace-sidebar[data-collapsed=true]:hover > div:last-child { display:flex !important; }
.workspace-app[data-role=superadmin] .workspace-content > .dashboard-page-header { margin-bottom:20px !important; padding:28px 26px 22px; border-radius:0 0 26px 26px; background:var(--surface); box-shadow:0 14px 34px rgba(28,38,35,.07); }
  .workspace-app[data-role=superadmin] .dashboard-page-title { font-size:32px !important; }
.workspace-app[data-role=superadmin] .dashboard-card { border:0 !important; border-radius:22px !important; box-shadow:0 12px 28px rgba(28,38,35,.075); }
  .workspace-app[data-role=superadmin] .workspace-grid-four > section { padding:14px 16px !important; }
  .workspace-app[data-role=superadmin] .workspace-grid-four > .metric-waiting { background:var(--surface-muted); }
.workspace-app[data-role=superadmin] .workspace-grid-four > section > button { display:grid !important; grid-template-columns:40px minmax(0,1fr) auto; align-items:center !important; column-gap:12px; }
  .workspace-app[data-role=superadmin] .workspace-grid-four > section > button > span:first-child { width:38px !important; height:38px !important; margin:0 !important; border-radius:50% !important; background:var(--mint) !important; }
  .workspace-app[data-role=superadmin] .workspace-grid-four > section > button > span:nth-child(2) { grid-column:2; grid-row:1; min-width:0; white-space:normal; }
  .workspace-app[data-role=superadmin] .workspace-grid-four > section > button > strong { grid-column:3; grid-row:1; margin:0 !important; font-size:25px !important; }
.workspace-app[data-role=superadmin] .workspace-grid-two { grid-template-columns:minmax(0,1fr) !important; }
  .workspace-app[data-role=superadmin] .workspace-grid-two > section.attention-panel { order:2; }
  .workspace-app[data-role=superadmin] .workspace-grid-two > section.access-review-panel { display:none; }
  .workspace-app[data-role=superadmin] .workspace-grid-two > section.setup-panel { order:1; }
  .workspace-app[data-role=superadmin] .workspace-grid-two > section:not(.attention-panel):not(.access-review-panel):not(.setup-panel) { order:3; }
  .workspace-app[data-role=superadmin] .setup-panel { grid-column:1 / -1; }
  .workspace-app[data-role=superadmin] .setup-panel button { transition:background-color .14s ease; }
  .workspace-app[data-role=superadmin] .setup-panel button:hover { background:var(--surface-muted) !important; }
.workspace-page-title { font-family:Sora,sans-serif; }
.workspace-grid-four { grid-template-columns:repeat(4,minmax(0,1fr)) !important; }
.workspace-grid-two { grid-template-columns:minmax(0,1.25fr) minmax(270px,.8fr) !important; }
@media(max-width:900px) { .workspace-sidebar { display:none; } .workspace-main,.workspace-sidebar[data-collapsed=true] + .workspace-main { margin-left:0; } .workspace-header { min-height:64px; padding:0 20px; } .workspace-mobile-brand { display:inline !important; } .workspace-content { padding:24px 20px 106px; } .workspace-grid-two { grid-template-columns:1fr !important; } .workspace-grid-four { grid-template-columns:repeat(2,minmax(0,1fr)) !important; } .workspace-mobile-nav { position:fixed; inset:auto 0 0; z-index:20; display:grid; grid-template-columns:repeat(5,minmax(0,1fr)); gap:2px; padding:7px max(7px,env(safe-area-inset-right)) calc(7px + env(safe-area-inset-bottom)) max(7px,env(safe-area-inset-left)); border-top:1px solid var(--line); background:var(--surface); } .workspace-mobile-nav button { position:relative;min-width:0; display:grid; justify-items:center; align-content:center; gap:4px; min-height:48px; padding:4px 2px; border:0; border-radius:12px; background:transparent; color:var(--muted); font:500 9px Inter,sans-serif; cursor:pointer; } .workspace-mobile-nav button[aria-current=page] { background:var(--mint-soft); color:var(--ink); font-weight:700; } .workspace-app[data-role=superadmin] .workspace-header { width:100%; margin-left:0; min-height:72px; padding:0 22px; } .workspace-app[data-role=superadmin] .workspace-content { padding:22px 22px 106px; } .workspace-app[data-role=superadmin] .workspace-grid-two { grid-template-columns:1fr !important; } }
@media(max-width:560px) { .workspace-content { padding:20px 14px 104px; } .workspace-header { padding:0 14px; } .workspace-hide-small { display:none !important; } .workspace-grid-four { grid-template-columns:repeat(2,minmax(0,1fr)) !important; gap:8px !important; } .workspace-grid-four section { padding:14px !important; } .workspace-grid-two section[style*="grid-column"] { grid-column:auto !important; } .procurement-page-title { flex-direction:column; align-items:stretch !important; } .procurement-page-actions { width:100%; } .procurement-page-actions button { flex:1; } .workspace-app[data-role=superadmin] .workspace-header { min-height:66px; padding:0 14px; } .workspace-app[data-role=superadmin] .workspace-content { padding:18px 14px 102px; } .workspace-app[data-role=superadmin] .workspace-grid-four { grid-template-columns:repeat(2,minmax(0,1fr)) !important; } .workspace-app[data-role=superadmin] .workspace-grid-four > section > button { grid-template-columns:34px minmax(0,1fr) auto; column-gap:6px; } .workspace-app[data-role=superadmin] .workspace-grid-four > section > button > span:first-child { width:34px !important; height:34px !important; } .workspace-app[data-role=superadmin] .workspace-grid-four > section > button > span:nth-child(2) { min-width:0; font-size:9px; line-height:1.2; } .workspace-app[data-role=superadmin] .workspace-grid-four > section > button > strong { font-size:18px !important; } }
@media(max-width:900px) { .workspace-mobile-brand { display:inline-flex !important; } }
@media(max-width:900px) { .workspace-app[data-role=superadmin] .workspace-main { margin-left:0 !important; } .workspace-app[data-role=superadmin] .workspace-header > div:first-child > span.workspace-mobile-brand:not(.workspace-header-brand) { display:inline-flex !important; } }
@media(prefers-reduced-motion:reduce) { *,*::before,*::after { scroll-behavior:auto !important; animation-duration:.01ms !important; transition-duration:.01ms !important; } }
.workspace-app[data-role=employee] .workspace-brand { position:fixed;top:20px;left:22px;z-index:15;width:max-content;justify-content:flex-start!important; }
.workspace-app[data-role=employee] .workspace-brand-label { display:inline-block!important;width:auto!important;height:auto!important;color:var(--ink); }
.workspace-app[data-role=employee][data-theme=dark] .workspace-brand-logo { filter:invert(1); }
.workspace-app[data-role=employee] .workspace-sidebar { width:76px;padding:78px 10px 16px; }
.workspace-app[data-role=employee] .workspace-sidebar[data-collapsed=true] { width:76px;padding:78px 10px 16px; }
.workspace-app[data-role=employee] .workspace-sidebar > div:last-child { display:none!important; }
.workspace-app[data-role=employee] .workspace-sidebar[data-collapsed=true] + .workspace-main { margin-left:76px; }
.workspace-app[data-role=employee] .workspace-nav { margin-top:10px; }
.workspace-app[data-role=employee] .workspace-nav button { justify-content:center;padding:0;border-radius:50%; }
.workspace-app[data-role=employee] .workspace-nav button[aria-current=page] { background:#171717;color:var(--mint); }
.workspace-app[data-role=employee] .workspace-header { min-height:80px;padding:0 28px 0 26px;border:0; }
.workspace-app[data-role=employee] .workspace-header > div:first-child > span:not(.workspace-header-brand) { display:none!important; }
.workspace-app[data-role=employee] .workspace-header-brand { display:none!important; }
.workspace-app[data-role=employee] .workspace-header > div:last-child > label { display:none!important; }
.workspace-app[data-role=employee] .workspace-content { padding:24px 40px 70px 16px; }
.workspace-app[data-role=employee] .dashboard-page-header { margin-bottom:20px!important;padding:28px 26px 22px;border-radius:0 0 26px 26px;background:var(--surface);box-shadow:0 14px 34px rgba(28,38,35,.07); }
.workspace-app[data-role=employee] .dashboard-card { border:0!important;border-radius:22px!important;box-shadow:0 12px 28px rgba(28,38,35,.075); }
.workspace-app[data-role=employee] .workspace-grid-four > section { padding:14px 16px!important; }
.workspace-app[data-role=employee] .employee-request-toolbar { display:flex;align-items:center;gap:10px; }
.workspace-app[data-role=employee] .employee-state-filters,.workspace-app[data-role=employee] .employee-type-filters { display:flex;align-items:center;gap:6px;overflow-x:auto;padding:3px 2px 8px;scrollbar-width:thin; }
.workspace-app[data-role=employee] .employee-type-filters { margin-top:2px; }
.workspace-app:is([data-role=approver],[data-role=compliance]) .workspace-brand { position:fixed;top:20px;left:22px;z-index:15;width:max-content;justify-content:flex-start!important; }
.workspace-app:is([data-role=approver],[data-role=compliance]) .workspace-brand-label { display:inline-block!important;width:auto!important;height:auto!important;color:var(--ink); }
.workspace-app:is([data-role=approver],[data-role=compliance])[data-theme=dark] .workspace-brand-logo { filter:invert(1); }
.workspace-app:is([data-role=approver],[data-role=compliance]) .workspace-sidebar { width:76px;padding:78px 10px 16px; }
.workspace-app:is([data-role=approver],[data-role=compliance]) .workspace-sidebar[data-collapsed=true] { width:76px;padding:78px 10px 16px; }
.workspace-app:is([data-role=approver],[data-role=compliance]) .workspace-sidebar[data-collapsed=true] + .workspace-main { margin-left:76px; }
.workspace-app:is([data-role=approver],[data-role=compliance]) .workspace-sidebar > div:last-child { display:none!important; }
.workspace-app:is([data-role=approver],[data-role=compliance]) .workspace-nav { margin-top:10px; }
.workspace-app:is([data-role=approver],[data-role=compliance]) .workspace-nav button { justify-content:center;padding:0;border-radius:50%; }
.workspace-app:is([data-role=approver],[data-role=compliance]) .workspace-nav button[aria-current=page] { background:#171717;color:var(--mint); }
.workspace-app:is([data-role=approver],[data-role=compliance]) .workspace-header { min-height:80px;padding:0 28px 0 26px;border:0; }
.workspace-app:is([data-role=approver],[data-role=compliance]) .workspace-header > div:first-child > span:not(.workspace-header-brand) { display:none!important; }
.workspace-app:is([data-role=approver],[data-role=compliance]) .workspace-header-brand { display:none!important; }
.workspace-app:is([data-role=approver],[data-role=compliance]) .workspace-header > div:last-child > label { display:none!important; }
.workspace-app:is([data-role=approver],[data-role=compliance]) .workspace-content { width:100%;max-width:1500px;margin:0;padding:24px 40px 70px 16px; }
.workspace-app:is([data-role=approver],[data-role=compliance]) .procurement-page-title { margin-bottom:20px!important;padding:28px 26px 22px;border-radius:0 0 26px 26px;background:var(--surface);box-shadow:0 14px 34px rgba(28,38,35,.07); }
.workspace-app:is([data-role=approver],[data-role=compliance]) .procurement-page-title h1 { font-size:32px!important; }
.workspace-app:is([data-role=approver],[data-role=compliance]) .workspace-grid-four > section { padding:14px 16px!important;border:0!important;border-radius:22px!important;box-shadow:0 12px 28px rgba(28,38,35,.075); }
.workspace-app:is([data-role=approver],[data-role=compliance]) .approver-home-panels > section { border:0!important;border-radius:22px!important;box-shadow:0 12px 28px rgba(28,38,35,.075); }
.workspace-app:is([data-role=employee],[data-role=approver],[data-role=compliance]) .workspace-grid-four > section { display:grid!important;grid-template-columns:40px minmax(0,1fr) auto;align-items:center;column-gap:10px; }
.workspace-app:is([data-role=employee],[data-role=approver],[data-role=compliance]) .workspace-grid-four > section > div:first-child { display:contents!important; }
.workspace-app:is([data-role=employee],[data-role=approver],[data-role=compliance]) .workspace-grid-four > section > div:first-child > span:first-child { grid-column:2;grid-row:1;white-space:normal; }
.workspace-app:is([data-role=employee],[data-role=approver],[data-role=compliance]) .workspace-grid-four > section > div:first-child > span:last-child { grid-column:1;grid-row:1;width:38px!important;height:38px!important;border-radius:50%!important;background:var(--mint)!important; }
.workspace-app:is([data-role=employee],[data-role=approver],[data-role=compliance]) .workspace-grid-four > section > div:nth-child(2) { grid-column:3;grid-row:1;margin:0!important;font-size:25px!important; }
.workspace-app:is([data-role=employee],[data-role=approver],[data-role=compliance]) .workspace-grid-four > section > div:nth-child(3) { display:none; }
.approver-queue-toolbar { display:flex;align-items:center;gap:10px; }
.approver-reason-callout { display:grid;gap:5px;padding:14px;border-radius:16px;background:var(--mint-soft);font-size:12px; }
.approver-reason-callout span { color:var(--muted);font-size:11px;line-height:1.45; }
.approver-requester { display:flex;align-items:center;gap:12px;margin:22px 0; }
.approver-requester>span { width:40px;height:40px;display:grid;place-items:center;border-radius:50%;background:var(--mint-soft);font-size:11px;font-weight:700; }
.approver-requester>div { display:grid;gap:3px;font-size:13px; }
.approver-requester small { color:var(--muted);font-size:11px; }
.approver-details-grid { display:grid;grid-template-columns:1fr 1fr;gap:8px; }
.approver-details-grid>div { display:grid;gap:4px;padding:12px;border:1px solid var(--line);border-radius:14px;background:var(--surface);font-size:12px; }
.approver-details-grid>div>span { color:var(--muted); }
.approver-details-grid .approver-detail-wide { grid-column:1/-1; }
.approver-quote-row { width:100%;display:flex;align-items:center;gap:8px;margin:16px 0;padding:12px;border:1px solid var(--line);border-radius:13px;background:var(--surface);color:var(--ink);text-align:left;font-size:12px;cursor:pointer; }
.approver-quote-row b { margin-left:auto; }
.approver-justification { padding:13px;border:1px solid var(--line);border-radius:15px; }
.approver-justification>span { color:var(--muted);font-size:11px; }
.approver-justification>small { display:block;margin-top:7px;color:var(--muted);font-size:10px;line-height:1.45; }
.approver-justification p { margin:6px 0 0;font-size:12px;line-height:1.5; }
.approver-review-error { margin:10px 0 14px!important; }
.approver-route { margin:24px 0 160px; }
.approver-route h3 { margin:0 0 12px;font-size:13px; }
.approver-route>div { display:flex;align-items:center;gap:10px;min-height:50px; }
.approver-route i { width:23px;height:23px;flex:0 0 auto;display:grid;place-items:center;border:1px solid var(--line);border-radius:50%;background:var(--surface);font-style:normal; }
.approver-route i.is-current { background:#171717;color:var(--mint); }
.approver-route span { display:grid;gap:3px;font-size:12px; }
.approver-route small { color:var(--muted);font-size:10px; }
.approver-file-download { margin-left:auto;padding:7px 12px;border:1px solid var(--line);border-radius:999px;background:var(--surface);color:var(--ink);font:600 11px Inter,sans-serif;cursor:pointer; }
.approver-file-download:hover { background:var(--mint-soft); }
.approver-decision-area { position:sticky;bottom:-28px;margin:0 -26px -28px;padding:14px 26px 20px;background:linear-gradient(180deg,transparent,var(--surface-muted) 15%); }
.employee-drawer-backdrop { position:fixed;inset:0;z-index:40;display:flex;justify-content:flex-end;background:rgba(20,22,20,.42);backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px); }
.employee-request-drawer { width:min(520px,100%);height:100%;overflow-y:auto;padding:24px 26px 28px;background:var(--surface-muted);color:var(--ink);box-shadow:-14px 0 40px rgba(0,0,0,.12); }
.employee-drawer-heading { display:flex;align-items:flex-start;justify-content:space-between;gap:16px;margin-bottom:22px; }
.employee-drawer-heading h2 { margin:0;font:700 19px Sora,sans-serif;letter-spacing:-.03em; }
.employee-drawer-heading p { margin:7px 0 0;color:var(--muted);font-size:12px;line-height:1.5; }
.employee-drawer-close { width:40px;height:40px;flex:0 0 auto;border:0;border-radius:50%;background:var(--surface);color:var(--ink);font-size:24px;cursor:pointer; }
.employee-type-cards { display:grid;gap:10px; }
.employee-type-card { display:grid;gap:8px;width:100%;padding:16px;border:1px solid var(--line);border-radius:18px;background:var(--surface);color:var(--ink);text-align:left;cursor:pointer; }
.employee-type-card>b { font-size:14px; }
.employee-type-card>span:nth-child(2) { color:var(--muted);font-size:12px;line-height:1.45; }
.employee-type-card-meta { display:flex;align-items:center;gap:12px;flex-wrap:wrap;color:var(--muted);font-size:11px; }
.employee-type-card-meta strong,.employee-type-pill { padding:4px 9px;border-radius:999px;background:var(--mint-soft);color:var(--teal);font-size:10px; }
.employee-request-form { display:grid;gap:17px; }
.employee-request-type-row { display:flex;align-items:center;justify-content:space-between; }
.employee-form-pair { display:grid;grid-template-columns:1fr 1fr;gap:12px; }
.employee-route-section h3 { margin:0 0 10px;font-size:13px; }
.employee-approval-route { display:grid;gap:10px;padding:15px;border:1px solid var(--line);border-radius:18px;background:var(--surface); }
.employee-approval-route>div { display:flex;align-items:center;gap:10px; }
.employee-approval-route i { width:26px;height:26px;display:grid;place-items:center;border-radius:50%;background:var(--mint);font-style:normal;font-size:11px; }
.employee-approval-route span { display:grid;gap:2px;font-size:12px; }
.employee-approval-route small { color:var(--muted);font-size:10px; }
.employee-account-note { padding:12px;border-radius:14px;background:var(--mint-soft);color:var(--teal);font-size:11px;line-height:1.45; }
.employee-policy-note,.employee-optional { color:var(--muted);font-size:11px;line-height:1.45; }
.employee-upload-button { position:relative;display:inline-flex;align-items:center;gap:7px;padding:9px 12px;border:1px solid var(--line);border-radius:999px;background:var(--surface);font-size:12px;cursor:pointer; }
.employee-upload-button input { position:absolute;inset:0;width:100%;opacity:0;cursor:pointer; }
.employee-optional { margin-left:9px; }
.employee-submit-button { width:100%; }
.employee-form-error { margin:0;color:var(--error-text);font-size:12px; }
.employee-notification-popover { position:fixed;top:66px;right:86px;z-index:18;width:min(360px,calc(100vw - 24px));padding:16px;border:1px solid var(--line-soft);border-radius:22px;background:var(--surface);color:var(--ink);box-shadow:0 18px 44px rgba(20,20,20,.17); }
.employee-notification-heading { display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px;font-size:13px; }
.employee-notification-heading button { padding:7px 10px;border:0;border-radius:999px;background:transparent;color:var(--muted);font-size:11px;cursor:pointer; }
.employee-notification-item { width:100%;display:flex;align-items:flex-start;gap:10px;padding:10px 0;border:0;border-top:1px solid var(--line);background:transparent;color:var(--ink);text-align:left;cursor:pointer; }
.employee-notification-item>span:first-child { width:32px;height:32px;flex:0 0 auto;display:grid;place-items:center;border-radius:11px;background:var(--mint-soft); }
.employee-notification-item>span:last-child { display:grid;gap:3px;font-size:11px;line-height:1.35; }
.employee-notification-item small { color:var(--muted);font-size:10px; }
.employee-request-success { padding:30px 10px;text-align:center; }
.employee-request-success>span { width:52px;height:52px;display:grid;place-items:center;margin:0 auto 14px;border-radius:50%;background:var(--mint);font-size:24px; }
.employee-request-success h3 { margin:0;font:700 19px Sora,sans-serif; }
.employee-request-success p,.employee-request-placeholder p { color:var(--muted);font-size:13px;line-height:1.55; }
@media(min-width:901px) {
  .workspace-app[data-role=employee] .workspace-sidebar[data-collapsed=true]:hover { width:248px;padding:78px 14px 16px;align-items:stretch;box-shadow:8px 0 28px rgba(20,20,20,.1); }
  .workspace-app[data-role=employee] .workspace-sidebar[data-collapsed=true]:hover + .workspace-main { margin-left:248px; }
  .workspace-app[data-role=employee] .workspace-sidebar[data-collapsed=true]:hover .workspace-brand { left:22px;justify-content:flex-start!important; }
  .workspace-app[data-role=employee] .workspace-sidebar[data-collapsed=true]:hover .workspace-nav-label,
  .workspace-app[data-role=employee] .workspace-sidebar[data-collapsed=true]:hover .workspace-nav-badge { display:inline-block; }
  .workspace-app[data-role=employee] .workspace-sidebar[data-collapsed=true]:hover .workspace-nav button { width:100%;height:48px;min-height:48px;justify-content:flex-start;padding:0 14px;border-radius:999px; }
  .workspace-app:is([data-role=approver],[data-role=compliance]) .workspace-sidebar[data-collapsed=true]:hover { width:248px;padding:78px 14px 16px;align-items:stretch;box-shadow:8px 0 28px rgba(20,20,20,.1); }
  .workspace-app:is([data-role=approver],[data-role=compliance]) .workspace-sidebar[data-collapsed=true]:hover + .workspace-main { margin-left:248px; }
  .workspace-app:is([data-role=approver],[data-role=compliance]) .workspace-sidebar[data-collapsed=true]:hover .workspace-brand { left:22px;justify-content:flex-start!important; }
  .workspace-app:is([data-role=approver],[data-role=compliance]) .workspace-sidebar[data-collapsed=true]:hover .workspace-nav-label,
  .workspace-app:is([data-role=approver],[data-role=compliance]) .workspace-sidebar[data-collapsed=true]:hover .workspace-nav-badge { display:inline-block; }
  .workspace-app:is([data-role=approver],[data-role=compliance]) .workspace-sidebar[data-collapsed=true]:hover .workspace-nav button { width:100%;height:48px;min-height:48px;justify-content:flex-start;padding:0 14px;border-radius:999px; }
}
@media(max-width:900px) {
  .workspace-app[data-role=employee] .workspace-sidebar { display:none; }
  .workspace-app[data-role=employee] .workspace-main { margin-left:0!important; }
  .workspace-app[data-role=employee] .workspace-header { min-height:68px;padding:0 16px; }
  .workspace-app[data-role=employee] .workspace-header > div:first-child > span.workspace-mobile-brand { display:inline-flex!important; }
  .workspace-app[data-role=employee] .workspace-content { padding:18px 16px 100px; }
  .workspace-app:is([data-role=approver],[data-role=compliance]) .workspace-sidebar { display:none; }
  .workspace-app:is([data-role=approver],[data-role=compliance]) .workspace-main { margin-left:0!important; }
  .workspace-app:is([data-role=approver],[data-role=compliance]) .workspace-header { min-height:68px;padding:0 16px; }
  .workspace-app:is([data-role=approver],[data-role=compliance]) .workspace-header > div:first-child > span.workspace-mobile-brand { display:inline-flex!important; }
  .workspace-app:is([data-role=approver],[data-role=compliance]) .workspace-content { padding:18px 16px 100px; }
  .workspace-app:is([data-role=approver],[data-role=compliance]) .a11y-launcher { bottom:78px!important; }
  .workspace-app[data-role=employee] .employee-request-toolbar { align-items:stretch;flex-direction:column; }
  .workspace-app:is([data-role=approver],[data-role=compliance]) .approver-queue-toolbar { align-items:stretch;flex-direction:column; }
  .employee-request-drawer { padding:20px 18px calc(24px + env(safe-area-inset-bottom)); }
  .employee-notification-popover { top:60px;right:12px; }
  .employee-notification-popover { top:60px;right:12px; }
}
@media(max-width:560px) {
  .workspace-app[data-role=employee] .workspace-content { padding:15px 12px 96px; }
  .workspace-app[data-role=employee] .dashboard-page-header { padding:20px 16px 18px;border-radius:0 0 20px 20px; }
  .workspace-app[data-role=employee] .dashboard-page-title { font-size:27px!important; }
  .workspace-app[data-role=employee] .employee-install-banner { display:grid!important;grid-template-columns:40px minmax(0,1fr) auto;gap:10px!important;padding:13px!important; }
  .workspace-app[data-role=employee] .employee-install-banner>span { width:40px!important;height:40px!important; }
  .workspace-app[data-role=employee] .employee-install-banner>div>b { font-size:12px!important; }
  .workspace-app[data-role=employee] .employee-install-banner>div>p { font-size:10px!important;line-height:1.5!important; }
  .workspace-app[data-role=employee] .employee-install-banner>button { min-height:38px!important;padding:0 11px!important;font-size:11px!important; }
  .workspace-app:is([data-role=employee],[data-role=approver],[data-role=compliance]) .workspace-grid-four > section { grid-template-columns:34px minmax(0,1fr) auto;column-gap:6px;padding:12px!important; }
  .workspace-app:is([data-role=employee],[data-role=approver],[data-role=compliance]) .workspace-grid-four > section > div:first-child > span:last-child { width:32px!important;height:32px!important; }
  .workspace-app:is([data-role=employee],[data-role=approver],[data-role=compliance]) .workspace-grid-four > section > div:first-child > span:first-child { font-size:10px!important; }
  .workspace-app:is([data-role=employee],[data-role=approver],[data-role=compliance]) .workspace-grid-four > section > div:nth-child(2) { font-size:20px!important; }
  .workspace-app:is([data-role=approver],[data-role=compliance]) .procurement-page-title { padding:20px 16px 18px; }
  .workspace-app:is([data-role=approver],[data-role=compliance]) .procurement-page-title h1 { font-size:27px!important; }
  .workspace-app:is([data-role=approver],[data-role=compliance]) .employee-install-banner { display:grid!important;grid-template-columns:40px minmax(0,1fr) auto;gap:10px!important;padding:13px!important; }
  .workspace-app:is([data-role=approver],[data-role=compliance]) .employee-install-banner>span { width:40px!important;height:40px!important; }
  .workspace-app:is([data-role=approver],[data-role=compliance]) .employee-install-banner>div>b { font-size:12px!important; }
  .workspace-app:is([data-role=approver],[data-role=compliance]) .employee-install-banner>div>p { font-size:10px!important;line-height:1.5!important; }
  .workspace-app:is([data-role=approver],[data-role=compliance]) .employee-install-banner>button { min-height:38px!important;padding:0 11px!important;font-size:11px!important; }
  .approver-review-drawer { width:100%; }
  .approver-decision-area { bottom:calc(-24px - env(safe-area-inset-bottom));margin:0 -18px calc(-24px - env(safe-area-inset-bottom));padding:12px 18px calc(16px + env(safe-area-inset-bottom)); }
  .employee-form-pair { grid-template-columns:1fr; }
  .employee-request-drawer { width:100%; }
  .workspace-app[data-role=employee] .a11y-launcher { bottom:78px!important; }
}

/* Admin handles team setup and everyday workflow; Super Admin retains system-wide controls. */
.workspace-app[data-role=admin] .workspace-brand { position:fixed;top:20px;left:22px;z-index:15;width:max-content;justify-content:flex-start!important; }
.workspace-app[data-role=admin] .workspace-brand-label { display:inline-block!important;width:auto!important;height:auto!important;color:var(--ink); }
.workspace-app[data-role=admin][data-theme=dark] .workspace-brand-logo { filter:invert(1); }
.workspace-app[data-role=admin] .workspace-sidebar { width:76px;padding:78px 10px 16px; }
.workspace-app[data-role=admin] .workspace-sidebar[data-collapsed=true] { width:76px;padding:78px 10px 16px; }
.workspace-app[data-role=admin] .workspace-sidebar[data-collapsed=true] + .workspace-main { margin-left:76px; }
.workspace-app[data-role=admin] .workspace-sidebar > div:last-child { display:none!important; }
.workspace-app[data-role=admin] .workspace-nav { margin-top:10px; }
.workspace-app[data-role=admin] .workspace-nav button { justify-content:center;padding:0;border-radius:50%; }
.workspace-app[data-role=admin] .workspace-nav button[aria-current=page] { background:#171717;color:var(--mint); }
.workspace-app[data-role=admin][data-theme=dark] .workspace-nav button[aria-current=page] { background:var(--mint);color:#101512; }
.workspace-app[data-role=admin] .workspace-header { min-height:80px;padding:0 28px 0 26px;border:0; }
.workspace-app[data-role=admin] .workspace-header > div:first-child > span:not(.workspace-header-brand) { display:none!important; }
.workspace-app[data-role=admin] .workspace-header-brand { display:none!important; }
.workspace-app[data-role=admin] .workspace-header > div:last-child > label { display:none!important; }
.workspace-app[data-role=admin] .workspace-content { width:100%;max-width:1500px;margin:0;padding:24px 40px 70px 16px; }
@media(min-width:901px) {
  .workspace-app[data-role=admin] .workspace-sidebar[data-collapsed=true]:hover { width:248px;padding:78px 14px 16px;align-items:stretch;box-shadow:8px 0 28px rgba(20,20,20,.1); }
  .workspace-app[data-role=admin] .workspace-sidebar[data-collapsed=true]:hover + .workspace-main { margin-left:248px; }
  .workspace-app[data-role=admin] .workspace-sidebar[data-collapsed=true]:hover .workspace-nav-label,
  .workspace-app[data-role=admin] .workspace-sidebar[data-collapsed=true]:hover .workspace-nav-badge { display:inline-block; }
  .workspace-app[data-role=admin] .workspace-sidebar[data-collapsed=true]:hover .workspace-nav button { width:100%;height:48px;min-height:48px;justify-content:flex-start;padding:0 14px;border-radius:999px; }
}
@media(max-width:900px) {
  .workspace-app[data-role=admin] .workspace-sidebar { display:none; }
  .workspace-app[data-role=admin] .workspace-main { margin-left:0!important; }
  .workspace-app[data-role=admin] .workspace-header { min-height:68px;padding:0 16px; }
  .workspace-app[data-role=admin] .workspace-header > div:first-child > span.workspace-mobile-brand { display:inline-flex!important; }
  .workspace-app[data-role=admin] .workspace-content { padding:18px 16px 100px; }
}
.workspace-app[data-role=admin] .procurement-page-title { margin-bottom:20px!important;padding:28px 26px 22px;border-radius:0 0 26px 26px;background:var(--surface);box-shadow:0 14px 34px rgba(28,38,35,.07); }
.workspace-app[data-role=admin] .procurement-page-title h1 { font-size:32px!important; }
@media(max-width:560px) {
  .workspace-app[data-role=admin] .workspace-content { padding:15px 12px 96px; }
  .workspace-app[data-role=admin] .procurement-page-title { padding:20px 16px 18px; }
  .workspace-app[data-role=admin] .procurement-page-title h1 { font-size:27px!important; }
}
.workspace-app[data-role=admin] .workspace-header button>span { border-radius:50%!important;background:#171717!important;color:var(--mint)!important; }
.workspace-app[data-role=admin] { overflow-x:clip; }
.admin-dashboard-grid { display:grid;grid-template-columns:minmax(0,1.15fr) minmax(300px,.85fr);gap:16px;align-items:start; }
.admin-focus-panel { border:0!important;border-radius:22px!important;box-shadow:0 12px 28px rgba(28,38,35,.075); }
.admin-panel-heading { display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:10px; }
.admin-panel-heading h2,.admin-workflow-panel h2 { margin:0;font:700 18px Sora,sans-serif;letter-spacing:-.03em; }
.admin-panel-heading p,.admin-workflow-panel>p,.admin-boundary-note p { margin:5px 0 0;color:var(--muted);font-size:12px;line-height:1.55; }
.admin-followup-list { display:grid; }
.admin-followup-row { display:flex;align-items:center;gap:10px;min-width:0;padding:12px 2px;border-top:1px solid var(--line-soft); }
.admin-person-avatar { width:36px;height:36px;flex:0 0 auto;display:grid;place-items:center;border-radius:50%;background:var(--mint-soft);color:var(--teal);font-size:10px;font-weight:750; }
.admin-followup-copy { min-width:0;flex:1;display:grid;gap:3px; }
.admin-followup-copy b { overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px; }
.admin-followup-copy small { overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted);font-size:10px; }
.admin-status { flex:0 0 auto;padding:5px 9px;border-radius:999px;background:var(--status-muted-bg);color:var(--status-muted-fg);font-size:10px;font-weight:700; }
.admin-status-invited { background:var(--status-warn-bg);color:var(--status-warn-fg); }
.admin-status-suspended { background:var(--status-danger-bg);color:var(--status-danger-fg); }
.admin-feature-icon,.admin-boundary-mark { width:40px;height:40px;display:grid;place-items:center;margin-bottom:13px;border-radius:50%;background:var(--mint);color:var(--teal); }
.admin-role-chips { display:grid;gap:7px;margin:16px 0; }
.admin-role-chips span { padding:9px 11px;border-radius:12px;background:var(--surface-muted);color:var(--muted);font-size:11px;line-height:1.35; }
.admin-workflow-panel>button { display:flex;align-items:center;justify-content:center;gap:8px;width:100%; }
.admin-boundary-note { grid-column:1/-1;display:flex;align-items:flex-start;gap:12px;padding:16px 18px!important;border:1px solid var(--line-soft)!important;border-radius:18px!important;background:var(--surface-muted)!important; }
.admin-boundary-mark { width:34px;height:34px;flex:0 0 auto;margin:0; }
.admin-boundary-note b { font-size:12px; }
.admin-boundary-note p { margin-top:4px; }
@media(max-width:900px) { .admin-dashboard-grid { grid-template-columns:1fr; } .admin-boundary-note { grid-column:auto; } }
@media(max-width:560px) { .admin-panel-heading { align-items:flex-start;flex-direction:column; } .admin-followup-row { gap:8px; } .admin-status { font-size:9px; } }

/* Finance dashboard layout follows the same hover rail and notification pattern as employee and approver. */
.workspace-app[data-role=finance] .workspace-brand { position:fixed;top:20px;left:22px;z-index:15;width:max-content;justify-content:flex-start!important; }
.workspace-app[data-role=finance] .workspace-brand-label { display:inline-block!important;width:auto!important;height:auto!important;color:var(--ink); }
.workspace-app[data-role=finance][data-theme=dark] .workspace-brand-logo { filter:invert(1); }
.workspace-app[data-role=finance] .workspace-sidebar { width:76px;padding:78px 10px 16px; }
.workspace-app[data-role=finance] .workspace-sidebar[data-collapsed=true] { width:76px;padding:78px 10px 16px; }
.workspace-app[data-role=finance] .workspace-sidebar > div:last-child { display:none!important; }
.workspace-app[data-role=finance] .workspace-sidebar[data-collapsed=true] + .workspace-main { margin-left:76px; }
.workspace-app[data-role=finance] .workspace-nav { margin-top:10px; }
.workspace-app[data-role=finance] .workspace-nav button { justify-content:center;padding:0;border-radius:50%; }
.workspace-app[data-role=finance] .workspace-nav button[aria-current=page] { background:#171717;color:var(--mint); }
.workspace-app[data-role=finance][data-theme=dark] .workspace-nav button[aria-current=page] { background:var(--mint);color:#101512; }
.workspace-app[data-role=finance] .workspace-header { min-height:80px;padding:0 28px 0 26px;border:0; }
.workspace-app[data-role=finance] .workspace-header > div:first-child > span:not(.workspace-header-brand) { display:none!important; }
.workspace-app[data-role=finance] .workspace-header-brand { display:none!important; }
.workspace-app[data-role=finance] .workspace-header > div:last-child > label { display:none!important; }
.workspace-app[data-role=finance] .workspace-content { width:100%;max-width:1500px;margin:0;padding:24px 40px 70px 16px; }
.workspace-app[data-role=finance] .procurement-page-title { margin-bottom:20px!important;padding:28px 26px 22px;border-radius:0 0 26px 26px;background:var(--surface);box-shadow:0 14px 34px rgba(28,38,35,.07); }
.workspace-app[data-role=finance] .procurement-page-title h1 { font-size:32px!important; }
.workspace-app[data-role=finance] .dashboard-card { border:0!important;border-radius:22px!important;box-shadow:0 12px 28px rgba(28,38,35,.075); }
.workspace-app[data-role=finance] .workspace-grid-four > section { padding:14px 16px!important;border:0!important;border-radius:22px!important;box-shadow:0 12px 28px rgba(28,38,35,.075); }
.workspace-app[data-role=finance] .finance-metrics { display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:0 0 18px; }
.workspace-app[data-role=finance] .finance-metrics > section { display:grid!important;grid-template-columns:38px minmax(0,1fr) auto;align-items:center;column-gap:10px;row-gap:2px;padding:14px 16px!important; }
.workspace-app[data-role=finance] .finance-metrics > section > div:first-child { display:contents!important; }
.workspace-app[data-role=finance] .finance-metrics > section > div:first-child > span:first-child { grid-column:2;grid-row:1;white-space:normal;font-size:12px!important; }
.workspace-app[data-role=finance] .finance-metrics > section > div:first-child > span:last-child { grid-column:1;grid-row:1/3;width:38px!important;height:38px!important;border-radius:50%!important;background:var(--mint)!important; }
.workspace-app[data-role=finance] .finance-metrics > section > div:nth-child(2) { grid-column:3;grid-row:1/3;margin:0!important;font-size:25px!important; }
.workspace-app[data-role=finance] .finance-metrics > section > div:nth-child(3) { grid-column:2;grid-row:2;margin:0!important;font-size:10px!important; }
.workspace-app[data-role=finance] .finance-home-panels { display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;align-items:start; }
.workspace-app[data-role=finance] .finance-panel { padding:18px!important;border:0!important;border-radius:22px!important;box-shadow:0 12px 28px rgba(28,38,35,.075); }
.workspace-app[data-role=finance] .finance-own-panel { grid-column:1/-1;padding:18px!important;border:0!important;border-radius:22px!important;box-shadow:0 12px 28px rgba(28,38,35,.075); }
.finance-section-heading { display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:10px; }
.finance-section-heading h2 { margin:0;font:700 18px Sora,sans-serif;letter-spacing:-.03em; }
.finance-list { display:grid;gap:2px; }
.finance-request-row,.finance-payment-row,.finance-own-row,.finance-update-row { width:100%;min-width:0;display:grid;grid-template-columns:38px minmax(0,1fr) 168px 16px;align-items:center;gap:9px;padding:11px 10px;border:0;border-radius:13px;background:var(--mint-soft);color:var(--ink);text-align:left;cursor:pointer;transition:background .15s ease,transform .15s ease; }
.finance-request-row:hover,.finance-payment-row:hover,.finance-own-row:hover,.finance-update-row:hover { background:var(--mint); }
.finance-avatar { width:34px;height:34px;display:grid;place-items:center;border-radius:50%;background:var(--mint);color:var(--teal);font-size:11px;font-weight:700; }
.finance-row-copy { min-width:0;display:grid;gap:4px; }
.finance-row-copy>b { font-size:12px;line-height:1.35; }
.finance-row-copy>span { display:flex;align-items:center;gap:6px;flex-wrap:wrap;color:var(--muted);font-size:10px;line-height:1.35; }
.finance-row-copy i { padding:2px 7px;border-radius:999px;background:#171717;color:var(--mint);font-size:9px;font-style:normal;font-weight:650; }
.finance-row-copy strong { color:var(--ink);font-weight:650; }
.finance-row-status { width:100%;display:grid;justify-items:end;gap:3px; }
.finance-row-status small { max-width:150px;color:var(--muted);font-size:10px;text-align:right; }
.finance-arrow { color:var(--muted);font-size:15px; }
.finance-own-row { grid-template-columns:minmax(0,1fr) 168px 16px;padding:12px 10px;border-radius:12px;border-top:1px solid var(--line);background:transparent; }
.finance-own-row:hover { background:var(--mint-soft); }
.finance-own-row>span:first-child { min-width:0; }
.finance-own-row b,.finance-own-row small { display:block; }
.finance-own-row b { font-size:12px; }
.finance-own-row small { display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:4px;color:var(--muted);font-size:10px; }
.finance-own-row small i { padding:2px 7px;border-radius:999px;background:var(--mint);color:var(--teal);font-size:9px;font-style:normal;font-weight:650; }
.finance-count-card { min-width:0;display:grid;grid-template-columns:38px minmax(0,1fr) auto;align-items:center;gap:10px;padding:14px 16px;border:1px solid transparent;border-radius:21px;background:var(--surface);color:var(--ink);text-align:left;box-shadow:0 12px 28px rgba(28,38,35,.055);cursor:pointer; }
.finance-count-card.is-selected { border-color:var(--ink); }
.finance-count-card>span:nth-child(2) { color:var(--muted);font-size:12px; }
.finance-count-card>b { font:700 25px Sora,sans-serif; }
.finance-count-icon { width:38px;height:38px;display:grid;place-items:center;border-radius:50%;background:var(--mint);color:var(--teal);font-size:17px; }
.finance-list-surface,.finance-breakdown-panel { padding:18px!important;border:0!important;border-radius:22px!important;box-shadow:0 12px 28px rgba(28,38,35,.075); }
.finance-filter-row { display:flex;align-items:center;gap:10px; }
.finance-filter-row>label { width:min(100%,520px);flex:1; }
.finance-chip-scroll { min-width:0;display:flex;align-items:center;gap:6px;overflow-x:auto;padding:3px 2px 8px;scrollbar-width:thin; }
.finance-type-filters { margin:0 0 12px; }
.finance-payment-list { display:grid;gap:1px; }
.finance-payment-row { grid-template-columns:minmax(0,1fr) 168px 16px;padding:13px 10px;border-top:1px solid var(--line);border-radius:12px;background:transparent; }
.finance-payment-row:hover { background:var(--mint-soft); }
.finance-payment-row .finance-row-copy>b { font-size:13px; }
.finance-empty-state { padding:24px;color:var(--muted);text-align:center;font-size:13px; }
.finance-footnote { color:var(--muted);font-size:11px;line-height:1.45; }
.finance-breakdown-metrics .dashboard-card { min-height:122px; }
.finance-breakdown-panel { margin-top:16px; }
.finance-breakdown-tabs { margin-bottom:5px; }
.finance-breakdown-list { display:grid; }
.finance-person-row { display:grid;grid-template-columns:minmax(0,1fr) 150px;align-items:center;gap:12px;padding:14px 0;border-bottom:1px solid var(--line); }
.finance-person-row>.finance-row-copy { gap:3px; }
.finance-person-row>.finance-row-copy>b { font-size:13px; }
.finance-person-row>.finance-row-copy>span { font-size:11px; }
.finance-person-row>strong { width:100%;font-size:13px;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums; }
.finance-bar { display:block;height:4px;margin-top:5px;border-radius:99px;background:var(--line);overflow:hidden; }
.finance-bar>span { display:block;height:100%;border-radius:inherit;background:var(--mint); }
.finance-breakdown-row { display:flex;align-items:center;justify-content:space-between;gap:14px;padding:13px 3px;border-top:1px solid var(--line);font-size:12px; }
.finance-breakdown-row>strong { white-space:nowrap; }
.finance-side-drawer { display:flex;flex-direction:column;gap:0; }
.finance-drawer-topline { display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px;color:var(--muted);font-size:11px; }
.finance-drawer-title { margin:0;font:700 19px/1.3 Sora,sans-serif;letter-spacing:-.025em; }
.finance-status-line { display:flex;align-items:center;gap:12px;margin:12px 0 18px; }
.finance-status-line>b { font-size:12px; }
.finance-status-line h2 { margin:0;font:700 20px Sora,sans-serif; }
.finance-detail-callout { display:grid;gap:5px;padding:14px 15px;border-radius:16px;background:var(--mint-soft);font-size:12px;line-height:1.45; }
.finance-detail-callout>span { color:var(--muted); }
.finance-detail-heading { margin:22px 0 10px;font-size:13px; }
.finance-payee-lock { display:grid;gap:3px;padding:13px;border-radius:15px;background:var(--mint-soft);font-size:11px; }
.finance-payee-lock>span,.finance-payee-lock>small { color:var(--muted); }
.finance-payee-lock>small { margin-top:4px;line-height:1.4; }
.finance-requester { display:flex;align-items:center;gap:11px;margin:20px 0; }
.finance-requester>div { display:grid;gap:3px;font-size:12px; }
.finance-requester small { color:var(--muted);font-size:11px; }
.finance-details-grid { display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px; }
.finance-details-grid>div { display:grid;gap:4px;min-width:0;padding:11px;border:1px solid var(--line);border-radius:13px;font-size:11px; }
.finance-details-grid>div>span,.finance-confirm-summary>div>span { color:var(--muted); }
.finance-details-grid>div>b { font-size:11px;line-height:1.4; }
.finance-details-grid>.finance-detail-wide { grid-column:1/-1; }
.finance-trail { display:grid;gap:0;margin:0;padding:0 0 0 12px;list-style:none;border-left:1px solid var(--line); }
.finance-trail>li { position:relative;display:grid;gap:3px;padding:3px 0 14px 13px;font-size:11px; }
.finance-trail>li:before { position:absolute;top:3px;left:-19px;width:11px;height:11px;border-radius:50%;background:var(--mint);content:""; }
.finance-trail>li.is-current:before { background:var(--ink);box-shadow:0 0 0 3px var(--mint); }
.finance-trail small { color:var(--muted);font-size:10px; }
.finance-sticky-actions { position:sticky;bottom:-28px;display:grid;gap:8px;margin:12px -26px -28px;padding:14px 26px 22px;background:linear-gradient(180deg,transparent,var(--surface-muted) 12%); }
.finance-sticky-actions>button { width:100%; }
.finance-sticky-actions>small { color:var(--muted);font-size:10px;text-align:center; }
.finance-confirm-summary { display:grid;gap:6px;margin:10px 0 18px;padding:0!important;border:0!important;background:transparent!important; }
.finance-confirm-summary>div { display:grid;gap:3px;padding:11px;border:1px solid var(--line);border-radius:13px;background:var(--surface);font-size:11px; }
.finance-confirm-summary>div>b { line-height:1.4; }
.finance-success-dialog { position:relative;width:min(480px,calc(100vw - 30px));padding:28px;border-radius:24px;background:var(--surface-muted);color:var(--ink);box-shadow:0 24px 80px rgba(0,0,0,.2); }
.finance-success-mark { width:52px;height:52px;display:grid;place-items:center;border-radius:50%;background:var(--mint);font-size:24px; }
.finance-success-dialog>p { color:var(--muted);font-size:12px; }
.finance-success-actions { display:flex;gap:9px;flex-wrap:wrap;margin-top:18px; }
.finance-update-row { grid-template-columns:14px minmax(0,1fr) 16px;padding:15px 8px;border-top:1px solid var(--line);border-radius:8px;background:transparent; }
.finance-update-row.is-unread .finance-unread-dot { width:9px;height:9px;border-radius:50%;background:var(--mint); }
.finance-update-row .finance-row-copy>b { font-size:13px; }
.finance-update-row .finance-row-copy>small { color:var(--muted);font-size:11px; }
@media(min-width:901px) {
  .workspace-app[data-role=finance] .workspace-sidebar[data-collapsed=true]:hover { width:248px;padding:78px 14px 16px;align-items:stretch;box-shadow:8px 0 28px rgba(20,20,20,.1); }
  .workspace-app[data-role=finance] .workspace-sidebar[data-collapsed=true]:hover + .workspace-main { margin-left:248px; }
  .workspace-app[data-role=finance] .workspace-sidebar[data-collapsed=true]:hover .workspace-brand { left:22px;justify-content:flex-start!important; }
  .workspace-app[data-role=finance] .workspace-sidebar[data-collapsed=true]:hover .workspace-nav-label,.workspace-app[data-role=finance] .workspace-sidebar[data-collapsed=true]:hover .workspace-nav-badge { display:inline-block; }
  .workspace-app[data-role=finance] .workspace-sidebar[data-collapsed=true]:hover .workspace-nav button { width:100%;height:48px;min-height:48px;justify-content:flex-start;padding:0 14px;border-radius:999px; }
}
@media(max-width:900px) {
  .workspace-app[data-role=finance] .workspace-sidebar { display:none; }
  .workspace-app[data-role=finance] .workspace-main { margin-left:0!important; }
  .workspace-app[data-role=finance] .workspace-header { min-height:68px;padding:0 16px; }
  .workspace-app[data-role=finance] .workspace-header > div:first-child > span.workspace-mobile-brand { display:inline-flex!important; }
  .workspace-app[data-role=finance] .workspace-content { padding:18px 16px 100px; }
  .workspace-app[data-role=finance] .procurement-page-title { padding:22px 20px 19px; }
  .workspace-app[data-role=finance] .finance-home-panels { grid-template-columns:1fr!important; }
  .workspace-app[data-role=finance] .finance-own-panel { grid-column:auto; }
  .workspace-app[data-role=finance] .a11y-launcher { bottom:78px!important; }
  .finance-filter-row { align-items:stretch;flex-direction:column; }
}
@media(max-width:560px) {
  .workspace-app[data-role=finance] .workspace-content { padding:15px 12px 96px; }
  .workspace-app[data-role=finance] .procurement-page-title { padding:20px 16px 18px;border-radius:0 0 20px 20px; }
  .workspace-app[data-role=finance] .procurement-page-title h1 { font-size:27px!important; }
  .workspace-app[data-role=finance] .employee-install-banner { display:grid!important;grid-template-columns:40px minmax(0,1fr) auto;gap:10px!important;padding:13px!important; }
  .workspace-app[data-role=finance] .employee-install-banner>span { width:40px!important;height:40px!important; }
  .workspace-app[data-role=finance] .employee-install-banner>div>b { font-size:12px!important; }
  .workspace-app[data-role=finance] .employee-install-banner>div>p { font-size:10px!important;line-height:1.5!important; }
  .workspace-app[data-role=finance] .employee-install-banner>button { min-height:38px!important;padding:0 11px!important;font-size:11px!important; }
  .workspace-app[data-role=finance] .finance-metrics { grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:8px!important; }
  .finance-count-card { grid-template-columns:32px minmax(0,1fr) auto;gap:6px;padding:12px!important; }
  .finance-count-icon { width:32px;height:32px;font-size:14px; }
  .finance-count-card>span:nth-child(2) { font-size:10px; }
  .finance-count-card>b { font-size:19px; }
  .workspace-app[data-role=finance] .finance-metrics > section { grid-template-columns:32px minmax(0,1fr) auto;column-gap:6px;padding:12px!important; }
  .workspace-app[data-role=finance] .finance-metrics > section > div:first-child > span:first-child { font-size:10px!important; }
  .workspace-app[data-role=finance] .finance-metrics > section > div:first-child > span:last-child { width:32px!important;height:32px!important; }
  .workspace-app[data-role=finance] .finance-metrics > section > div:nth-child(2) { font-size:19px!important; }
  .workspace-app[data-role=finance] .finance-metrics > section > div:nth-child(3) { font-size:9px!important; }
  .finance-request-row { grid-template-columns:32px minmax(0,1fr) 16px;gap:7px;padding:10px 7px; }
  .finance-request-row>.finance-avatar { width:30px;height:30px;font-size:9px; }
  .finance-request-row .finance-row-copy>span { font-size:9px; }
  .finance-request-row .finance-row-status { grid-column:2;grid-row:2;justify-items:start; }
  .finance-request-row .finance-row-status small { display:none; }
  .finance-request-row .finance-arrow { grid-column:3;grid-row:1/3; }
  .finance-own-row { grid-template-columns:minmax(0,1fr) 14px;padding:11px 5px; }
  .finance-own-row .finance-row-status small { display:none; }
  .finance-own-row .finance-row-status { grid-column:1;grid-row:2;justify-items:start; }
  .finance-own-row .finance-arrow { grid-column:2;grid-row:1/span 2; }
  .finance-payment-row { grid-template-columns:minmax(0,1fr) 14px;padding:11px 5px; }
  .finance-payment-row .finance-row-copy>span { font-size:9px; }
  .finance-payment-row .finance-row-status small { display:none; }
  .finance-payment-row .finance-row-status { grid-column:1;grid-row:2;justify-items:start; }
  .finance-payment-row .finance-arrow { grid-column:2;grid-row:1/span 2; }
  .finance-list-surface,.finance-breakdown-panel { padding:14px!important; }
  .finance-person-row { grid-template-columns:minmax(0,1fr) 110px;gap:8px; }
  .finance-person-row>.finance-avatar { width:30px;height:30px; }
  .finance-person-row>.finance-row-copy>span { font-size:9px; }
  .finance-person-row>strong { font-size:11px; }
  .finance-side-drawer { width:100%;padding:20px 18px calc(24px + env(safe-area-inset-bottom)); }
  .finance-sticky-actions { bottom:calc(-24px - env(safe-area-inset-bottom));margin:12px -18px calc(-24px - env(safe-area-inset-bottom));padding:12px 18px calc(16px + env(safe-area-inset-bottom)); }
  .finance-success-dialog { padding:22px; }
  .finance-success-actions { display:grid; }
}
`

function ProcurementLayout( { role, activePage, onNavigate, onOpenAuth, onCurrentUserUpdated, onPasswordChanged, onNotify, currentUser, onSelectRequest, onSelectPayment, children }) {
const collapsed = true
const [theme, setTheme] = useState(() => { try { return window.localStorage.getItem('78requests-theme') || 'light' } catch { return 'light' } })
  const [employeeNotificationsRole, setEmployeeNotificationsRole] = useState('')
  const employeeNotificationsOpen = employeeNotificationsRole === role
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [findingFlaggedCount, setFindingFlaggedCount] = useState(0)
  const [notificationError, setNotificationError] = useState('')
  const [notificationBusy, setNotificationBusy] = useState(false)
  const userPermissions = Array.isArray(currentUser?.permissions) ? currentUser.permissions : []
  const permissionSet = new Set(userPermissions)
  const canOpenApprovals = canAccessDashboardPage(role, 'approvals', userPermissions, currentUser?.canApprove)
  const roleItems = (roleNavigation[role] || roleNavigation.superadmin)
    .filter((item) => {
      if (role !== 'admin') return true
      if (item.id === 'my-requests') return permissionSet.has('view_own_requests')
      if (item.id === 'make-request') return permissionSet.has('submit_request') && !permissionSet.has('view_own_requests')
      if (item.id === 'users') return permissionSet.has('hr_access')
      if (item.id === 'workflow') return permissionSet.has('manage_roles') || permissionSet.has('configure_workflow')
      if (item.id === 'settings') return permissionSet.has('manage_settings')
      return true
    })
    .filter((item) => canAccessDashboardPage(role, item.id, userPermissions, currentUser?.canApprove))
    .map((item) => role === 'superadmin' && item.id === 'flagged' && findingFlaggedCount > 0 ? { ...item, badge: String(findingFlaggedCount) } : item)
  // A person's role selects the home view; permissions add the work areas they can access.
  const additions = [
    ...(canOpenApprovals ? [{ id: 'approvals', label: 'Approvals', icon: 'check' }] : []),
    ...(permissionSet.has('submit_request') && !permissionSet.has('view_own_requests') && role !== 'superadmin' ? [{ id: 'make-request', label: 'Make a request', icon: 'plus' }] : []),
    ...(permissionSet.has('finance_access') && role === 'superadmin' ? [{ id: 'finance', label: 'Finance', icon: 'send' }] : []),
    ...(permissionSet.has('finance_access') && role !== 'finance' && role !== 'superadmin' ? [{ id: 'payments', label: 'Payments', icon: 'send', routeRole: 'finance' }, { id: 'breakdown', label: 'Breakdown', icon: 'audit', routeRole: 'finance' }] : []),
    ...(permissionSet.has('read_all_records') && role !== 'superadmin' ? [{ id: 'all-requests', label: 'All requests', icon: 'list' }] : []),
    ...(permissionSet.has('hr_access') && role !== 'admin' && role !== 'superadmin' ? [{ id: 'users', label: 'People', icon: 'users' }] : []),
    ...((permissionSet.has('manage_roles') || permissionSet.has('configure_workflow')) && role !== 'superadmin' ? [{ id: 'workflow', label: 'Roles & workflow', icon: 'roles' }] : []),
    ...(permissionSet.has('view_audit_logs') && role !== 'compliance' && role !== 'superadmin' ? [{ id: 'audit', label: 'Audit log', icon: 'list' }] : []),
    ...(permissionSet.has('manage_settings') && role !== 'superadmin' ? [{ id: 'settings', label: 'Settings', icon: 'settings' }] : []),
  ]
  const navigation = [...roleItems]
  additions.forEach((item) => { if (!navigation.some((existing) => existing.id === item.id)) navigation.push(item) })
  const accessibleNavigation = navigation.filter((item) => canAccessDashboardPage(item.routeRole || role, item.id, userPermissions, currentUser?.canApprove))
  if (role === 'superadmin') {
    const order = ['overview', 'approvals', 'requests', 'finance', 'flagged', 'users', 'roles', 'audit', 'settings']
    accessibleNavigation.sort((left, right) => order.indexOf(left.id) - order.indexOf(right.id))
  }
  const profile = currentUser?.fullName || currentUser?.name || currentUser?.email || ''
const routeLabels = { 'make-request':'Make a request','request-detail':'Request details',receipt:'Receipt',approvals:'Approvals','review-request':'Review request','my-requests':'My requests','all-requests':'All requests','pay-out':'Pay out','after-payment':'After payment',breakdown:'Payment breakdown','finance-payments':'Payments','finance-breakdown':'Payment breakdown','finance-detail':'Finance details','own-requests':'Own requests',flagged:'Flagged to me',handover:'Super Admin handover','account-security':'Sign-in security','compliance-red-flags':'Red flags','compliance-reviews':'Scheduled reviews','compliance-findings':'Findings','compliance-holds':'Payment holds' }

  useEffect(() => {
try { window.localStorage.setItem('78requests-theme', theme) } catch { /* Keep the selected mode for this session. */ }
    document.body.dataset.theme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#101512' : '#ffffff')
    return () => { delete document.body.dataset.theme }
  }, [theme])
  useEffect(() => {
    if (!isApiConfigured()) { setNotifications([]); setUnreadCount(0); setFindingFlaggedCount(0); return undefined }
    let active = true
    const load = async () => {
      const loadFlaggedCount = async () => {
        const pageSize = 100
        const first = await workflowApi.notifications({ page: 1, pageSize })
        const items = apiItems(first)
        const totalCount = Number(first?.totalCount ?? first?.total ?? first?.pagination?.totalCount)
        const pageCount = Number.isFinite(totalCount) ? Math.ceil(totalCount / pageSize) : 1
        const pages = Array.from({ length: Math.max(0, pageCount - 1) }, (_, index) => index + 2)
        const later = await Promise.all(pages.map((page) => workflowApi.notifications({ page, pageSize })))
        const all = [...items, ...later.flatMap(apiItems)]
        return all.filter((item) => item?.type === 'FindingFlagged' && !item.isRead).length
      }
      const [itemsResult, countResult, findingCountResult] = await Promise.allSettled([
        workflowApi.notifications({ page: 1, pageSize: 5 }),
        workflowApi.unreadCount(),
        role === 'superadmin' ? loadFlaggedCount() : Promise.resolve(0),
      ])
      if (!active) return
      const errors = []
      if (itemsResult.status === 'fulfilled') setNotifications(apiItems(itemsResult.value))
      else errors.push(itemsResult.reason?.message || 'Could not load notifications.')
      if (countResult.status === 'fulfilled') setUnreadCount(Number(countResult.value?.count) || 0)
      else errors.push(countResult.reason?.message || 'Could not load the unread count.')
      if (findingCountResult.status === 'fulfilled') setFindingFlaggedCount(Number(findingCountResult.value) || 0)
      else errors.push(findingCountResult.reason?.message || 'Could not load new escalations.')
      setNotificationError(errors.join(' '))
    }
    load()
    // The API has no push channel. Refresh on navigation/focus and poll while visible.
    const poll = window.setInterval(() => { if (document.visibilityState === 'visible') load() }, 60_000)
    const onFocus = () => load()
    const onVisibility = () => { if (document.visibilityState === 'visible') load() }
    const onNotificationsUpdated = () => load()
    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('78requests:notifications-updated', onNotificationsUpdated)
    return () => {
      active = false
      window.clearInterval(poll)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('78requests:notifications-updated', onNotificationsUpdated)
    }
  }, [role, currentUser?.id, activePage, employeeNotificationsRole])

  const markAllRead = async () => {
    setNotificationBusy(true)
    try {
      await workflowApi.markAllNotificationsRead()
      setNotifications((items) => items.map((item) => ({ ...item, isRead: true })))
      setUnreadCount(0)
      if (role === 'superadmin') setFindingFlaggedCount(0)
      setNotificationError('')
      window.dispatchEvent(new Event('78requests:notifications-updated'))
    } catch (error) { setNotificationError(error.message || 'Could not update notifications.') }
    finally { setNotificationBusy(false) }
  }

  const openNotification = async (item) => {
    if (!item.isRead && item.id) {
      try { await workflowApi.markNotificationRead(item.id); setUnreadCount((count) => Math.max(0, count - 1)); if (role === 'superadmin' && item.type === 'FindingFlagged') setFindingFlaggedCount((count) => Math.max(0, count - 1)); setNotifications((rows) => rows.map((row) => row.id === item.id ? { ...row, isRead: true } : row)); window.dispatchEvent(new Event('78requests:notifications-updated')) }
      catch (error) { setNotificationError(error.message || 'Could not update this notification.') }
    }
    if (item.requestId) {
      onSelectRequest?.({ id: item.requestId, requestId: item.requestId })
      if (role === 'finance') onSelectPayment?.({ id: item.requestId, requestId: item.requestId, referenceNo: item.referenceNo, title: item.requestTitle })
    }
    if (role === 'superadmin' && !item.requestId && item.type !== 'FindingFlagged') {
      setEmployeeNotificationsRole('')
      return
    }
    const page = notificationPage(role, item)
    onNavigate(role, page)
    setEmployeeNotificationsRole('')
  }
function navButton(item, mobile = false) {
    const active = activePage === item.id || (item.id === 'compliance' && ['compliance-red-flags', 'compliance-reviews', 'compliance-findings', 'compliance-holds'].includes(activePage))
    const mobileLabel = item.label === 'My requests' ? 'Requests' : item.label === 'Make a request' ? 'New request' : item.label
return <button key= {item.id} type="button" data-nav-item={item.id} aria-current={active ? 'page' : undefined} aria-label={role === 'superadmin' && item.id === 'flagged' && item.badge ? `${item.label}, ${item.badge} new` : item.label} title={(collapsed || role === 'superadmin') && !mobile ? item.label : undefined} onClick={() => onNavigate(item.routeRole || role, item.id)}>
<Icon name= {item.icon} size={mobile ? 18 : 19} /><span className="workspace-nav-label" style={{ overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap' }}>{mobile ? mobileLabel : item.label}</span>{item.badge && <span className="workspace-nav-badge" style={mobile ? { position:'absolute',top:2,right:'23%',minWidth:15,height:15,display:'grid',placeItems:'center',padding:'0 3px',borderRadius:99,background:'var(--mint)',color:'#163b36',fontSize:8,fontWeight:700 } : { marginLeft:'auto',padding:'3px 8px',borderRadius:99,background:'rgba(178,241,231,.18)',color:tokens.mint,fontSize:10 }}>{item.badge}</span>}
    </button>
  }

  return <div className="workspace-app" data-theme={theme} data-role={role}>
    <style>{css}{responsiveDashboardCss}</style>
<a href="#main-content" style= {{ position:'absolute',left:-9999,top:8,zIndex:100,padding:10,background:'#fff',color:'#141414' }}>Skip to content</a>
    <aside className="workspace-sidebar" data-collapsed={collapsed}>
      <div className="workspace-brand" style={{ justifyContent:collapsed?'center':'flex-start' }}><img className="workspace-brand-logo" src={brandMark} alt="" aria-hidden="true"/><span className="workspace-brand-label">Requests</span></div>
      <nav className="workspace-nav" aria-label={`${roleLabels[role]} navigation`}>{accessibleNavigation.map((item) => navButton(item))}</nav>
<div style= {{ marginTop:'auto',padding:collapsed?7:12,borderRadius:16,background:'rgba(255,255,255,.09)',display:'flex',alignItems:'center',justifyContent:collapsed?'center':'flex-start',gap:10 }}><Avatar name={profile} size={36} color={tokens.mint}/><div className="workspace-profile-copy" style={{minWidth:0}}><b style={{display:'block',fontSize:11,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{profile}</b><span style={{display:'block',fontSize:10,color:'#c5c6c2',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{currentUser?.email || ''}</span></div></div>
    </aside>
    <div className="workspace-main">
      <header className="workspace-header">
<div style= {{display:'flex',alignItems:'center',gap:9,minWidth:0}}><span className="workspace-header-brand" style={{display:'none'}}><img src={brandMark} alt="" aria-hidden="true" style={{width:27,height:30,objectFit:'contain'}}/>Requests</span><span className="workspace-mobile-brand" style={{display:'none',alignItems:'center',gap:7,font:'700 15px Sora,sans-serif',whiteSpace:'nowrap'}}><img className="workspace-brand-logo" src={brandMark} alt="" aria-hidden="true" style={{width:25,height:27,objectFit:'contain'}}/>Requests</span><span className="workspace-hide-small" style={{color:'var(--muted)'}}>›</span><span style={{overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',color:'var(--muted)',fontSize:12}}>{roleLabels[role]} / {navigation.find((item)=>item.id===activePage)?.label||routeLabels[activePage]||activePage}</span></div>
<div style= {{display:'flex',alignItems:'center',gap:8}}>
          {/* Quick-tour control is paused with the tour. Restore it when the guide is ready. */}
<button type="button" aria-label= {`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`} title="Change colour mode" onClick={()=>setTheme(theme==='light'?'dark':'light')} style={{width:38,height:38,display:'grid',placeItems:'center',border:`1px solid var(--line)`,borderRadius:12,background:'var(--surface)',color:'var(--ink)',cursor:'pointer'}}><Icon name={theme==='light'?'moon':'sun'} size={18}/></button>
 <button type="button" aria-label="Notifications" aria-expanded={employeeNotificationsOpen} title="Notifications" onClick={()=>setEmployeeNotificationsRole((current)=>current===role?'':role)} style={{position:'relative',width:40,height:40,display:'grid',placeItems:'center',border:0,borderRadius:'50%',background:'transparent',color:'var(--ink)',cursor:'pointer'}}><Icon name="bell" size={18}/>{unreadCount>0&&<span style={{position:'absolute',top:-1,right:-1,minWidth:18,height:18,padding:'0 4px',display:'grid',placeItems:'center',borderRadius:99,background:'#171717',color:'#fff',fontSize:10,fontWeight:700}}>{unreadCount}</span>}</button>
<AccountProfileMenu currentUser={currentUser} role={role} onNavigate={onNavigate} onLogout={onOpenAuth} onCurrentUserUpdated={onCurrentUserUpdated} onPasswordChanged={onPasswordChanged} onNotify={onNotify} />
        </div>
      </header>
      {employeeNotificationsOpen&&<><FeedbackToast message={notificationError} type="error" onClose={() => setNotificationError('')} /><section className="employee-notification-popover" aria-label="Notifications"><div className="employee-notification-heading"><b>Notifications</b><span style={{ display:'flex', alignItems:'center', gap:4 }}><button type="button" disabled={notificationBusy||unreadCount===0} onClick={markAllRead}>{notificationBusy?'Saving…':'Mark all read'}</button><button type="button" aria-label="Close notifications" title="Close" onClick={()=>setEmployeeNotificationsRole('')} style={{ width:32, height:32, display:'grid', placeItems:'center', border:0, borderRadius:'50%', background:'transparent', color:'var(--ink)', fontSize:20, cursor:'pointer' }}>×</button></span></div>{notifications.slice(0,5).map((item)=><button type="button" key={item.id} className="employee-notification-item" onClick={()=>openNotification(item)}><span aria-hidden="true"><Icon name="bell" size={14}/></span><span><b>{item.title || item.message || 'Notification'}</b><small>{dateTime(item.createdAt)}</small></span></button>)}{!notifications.length&&!notificationError&&<p className="finance-empty-state">No notifications yet.</p>}{role !== 'superadmin'&&<Button variant="secondary" style={{width:'100%',marginTop:8}} onClick={()=>{setEmployeeNotificationsRole('');onNavigate(role,'updates')}}>See all notifications</Button>}</section></>}
<main id="main-content" className="workspace-content">{children}</main>
    </div>
    <AccessibilityPanel theme={theme} setTheme={setTheme} />
<nav className="workspace-mobile-nav" aria-label="Main navigation" style= {{gridTemplateColumns:`repeat(${Math.min(accessibleNavigation.length,5)},minmax(64px,1fr))`,gridAutoFlow:'column',gridAutoColumns:'minmax(64px,1fr)',overflowX:accessibleNavigation.length>5?'auto':'hidden'}}>{accessibleNavigation.map((item)=>navButton(item,true))}</nav>
  </div>
}

export default ProcurementLayout
