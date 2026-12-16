const paths = {
  home: <><path d="m3 10 9-7 9 7"/><path d="M5 9v11h14V9M9 20v-6h6v6"/></>,
  send: <><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></>,
  overview: <><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></>,
  users: <><path d="M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2"/><circle cx="9.5" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
  roles: <><path d="M12 3 4 7v5c0 5 3.4 8 8 9 4.6-1 8-4 8-9V7z"/><path d="m9 12 2 2 4-4"/></>,
  flag: <><path d="M5 21V5"/><path d="M5 5c5-4 9 4 14 0v10c-5 4-9-4-14 0"/></>,
  audit: <><path d="M4 4v6h6M5.6 15a7 7 0 1 0 .1-6.5L4 10"/><path d="M12 7v5l3 2"/></>,
  list: <><circle cx="5" cy="6" r="1"/><circle cx="5" cy="12" r="1"/><circle cx="5" cy="18" r="1"/><path d="M10 6h11M10 12h11M10 18h11"/></>,
  settings: <><path d="M12.22 2h-.44a2 2 0 0 0-2 1.72l-.12.9a2 2 0 0 1-1.12 1.47l-.83.42a2 2 0 0 1-1.83-.02l-.78-.41a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.78.45a2 2 0 0 1 1 1.72v.84a2 2 0 0 1-1 1.72l-.78.45a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.78-.41a2 2 0 0 1 1.83-.02l.83.42a2 2 0 0 1 1.12 1.47l.12.9a2 2 0 0 0 2 1.72h.44a2 2 0 0 0 2-1.72l.12-.9a2 2 0 0 1 1.12-1.47l.83-.42a2 2 0 0 1 1.83.02l.78.41a2 2 0 0 0 2.73-.73l.22-.38a2 2 0 0 0-.73-2.73l-.78-.45a2 2 0 0 1-1-1.72v-.84a2 2 0 0 1 1-1.72l.78-.45a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.78.41a2 2 0 0 1-1.83.02l-.83-.42a2 2 0 0 1-1.12-1.47l-.12-.9A2 2 0 0 0 12.22 2z"/><circle cx="12" cy="12" r="3"/></>,
  requests: <><path d="M7 3h8l4 4v14H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M15 3v5h5M9 13h6M9 17h6"/></>,
  bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></>,
  accessibility: <><circle cx="12" cy="4.5" r="2"/><path d="m4 9 8 2 8-2M12 11l-2 6-4 4m6-10 2 6 4 4m-8-6h4"/></>,
  search: <><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.5 4.5"/></>,
  filter: <><path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2"/><circle cx="15" cy="17" r="2"/></>,
  upload: <><path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M4 16v4h16v-4"/></>,
  plus: <><path d="M12 5v14M5 12h14"/></>,
  arrow: <><path d="M5 12h14M13 6l6 6-6 6"/></>,
  chevron: <><path d="m9 18 6-6-6-6"/></>,
  dots: <><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></>,
  check: <path d="m5 12 4 4L19 6"/>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  lock: <><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></>,
  activity: <><path d="M3 12h4l3-8 4 16 3-8h4"/></>,
  sun: <><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></>,
  moon: <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5 8.5 8.5 0 1 0 20.5 14.5Z"/>,
  help: <><circle cx="12" cy="12" r="9"/><path d="M9.6 9a2.5 2.5 0 1 1 4.1 1.9c-.9.7-1.7 1.1-1.7 2.6M12 17h.01"/></>,
  panel: <><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/></>,
  type: <><path d="M4 7V4h16v3M12 4v16M8 20h8"/></>,
  eye: <><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.5"/></>,
  reset: <><path d="M3 12a9 9 0 1 0 2.64-6.36L3 8"/><path d="M3 3v5h5"/></>,
  close: <><path d="m18 6-12 12M6 6l12 12"/></>,
  trash: <><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/></>,
  cursor: <><path d="m5 3 14 10-7 1-3 7L5 3Z"/><path d="m12 14 5 6"/></>,
  speaker: <><rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="11" r="3"/><path d="M9 17h6"/></>,
  mic: <><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11v1a7 7 0 0 0 14 0v-1M12 19v3m-4 0h8"/></>,
  translate: <><path d="M4 5h12M10 3v2m4 0c0 5-4 9-9 10m1-7c1 3 4 5 7 6m2 5 3-8 3 8m-5-2h4"/></>,
  wheelchair: <><circle cx="8" cy="18" r="4"/><circle cx="14" cy="4" r="2"/><path d="m13 8 3 4h4m-8-5-2 6h7l2 5m-10-5 4 5h5"/></>,
}

function Icon({ name, size = 20, color = 'currentColor', strokeWidth = 1.8 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: '0 0 auto' }}>
      {paths[name] || paths.overview}
    </svg>
  )
}

export default Icon
