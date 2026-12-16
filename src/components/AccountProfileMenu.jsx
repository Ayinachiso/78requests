import { createPortal } from 'react-dom'
import { useEffect, useMemo, useRef, useState } from 'react'
import { roleLabels } from '../data/productNavigation.js'
import { changeCurrentPassword } from '../services/authApi.js'
import { profilePictureApi } from '../services/profilePictureApi.js'
import { managementApi } from '../services/managementApi.js'
import { userFacingErrorMessage } from '../services/apiClient.js'
import '../styles/account-profile-menu.css'

const passwordRules = [
  ['12 to 128 characters', (value) => value.length >= 12 && value.length <= 128],
  ['An uppercase letter', (value) => /[A-Z]/.test(value)],
  ['A lowercase letter', (value) => /[a-z]/.test(value)],
  ['A number', (value) => /\d/.test(value)],
  ['A symbol', (value) => /[^A-Za-z0-9]/.test(value)],
]

function initialsFor(name, email, role) {
  const source = name || email?.split('@')[0] || roleLabels[role] || 'You'
  const parts = source.trim().split(/[\s._-]+/).filter(Boolean)
  return (parts.length > 1 ? `${parts[0][0]}${parts.at(-1)[0]}` : parts[0]?.slice(0, 2) || 'U').toUpperCase()
}

function ProfileAvatar({ name, email, role, src, size = 48, onAddPicture }) {
  return <span className="account-avatar" style={{ '--account-avatar-size': `${size}px` }} aria-hidden={!onAddPicture ? 'true' : undefined}>
    {src ? <img src={src} alt="" /> : <span>{initialsFor(name, email, role)}</span>}
    {onAddPicture && <button type="button" className="account-avatar-add" aria-label="Add or change profile picture" title="Add or change profile picture" onClick={(event) => { event.stopPropagation(); onAddPicture() }}>+</button>}
  </span>
}

function AccountProfileMenu({ currentUser, role, onNavigate, onLogout, onCurrentUserUpdated, onPasswordChanged, onNotify }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [photoOpen, setPhotoOpen] = useState(false)
  const [passwordOpen, setPasswordOpen] = useState(false)
  const [portalRoot, setPortalRoot] = useState(null)
  const [pictureUrl, setPictureUrl] = useState(currentUser?.profilePictureUrl || '')
  const [pictureSrc, setPictureSrc] = useState('')
  const [photoRules, setPhotoRules] = useState(null)
  const [photoRulesLoading, setPhotoRulesLoading] = useState(false)
  const [selectedFile, setSelectedFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [photoBusy, setPhotoBusy] = useState(false)
  const [photoError, setPhotoError] = useState('')
  const [passwordBusy, setPasswordBusy] = useState(false)
  const [passwordError, setPasswordError] = useState('')
  const [passwordServerRules, setPasswordServerRules] = useState([])
  const [availability, setAvailability] = useState(null)
  const [availabilityBusy, setAvailabilityBusy] = useState(false)
  const [availabilityError, setAvailabilityError] = useState('')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const profileName = currentUser?.fullName || currentUser?.name || roleLabels[role] || 'Your account'
  const email = currentUser?.email || ''
  const allowedTypes = useMemo(() => photoRules?.formats?.map((format) => format.contentType).filter(Boolean) || [], [photoRules])
  const anchorRef = useRef(null)
  const menuRef = useRef(null)
  const profileTriggerRef = useRef(null)
  const dialogRef = useRef(null)
  const previewObjectUrlRef = useRef('')

  useEffect(() => {
    return () => {
      if (previewObjectUrlRef.current) URL.revokeObjectURL(previewObjectUrlRef.current)
    }
  }, [])

  useEffect(() => {
    if (!pictureUrl) return undefined
    let active = true
    let objectUrl = ''
    profilePictureApi.getPicture(pictureUrl).then((blob) => {
      if (!active) return
      objectUrl = URL.createObjectURL(blob)
      setPictureSrc(objectUrl)
    }).catch(() => {
      if (active) setPictureSrc('')
    })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [pictureUrl])

  useEffect(() => {
    if (!menuOpen) return undefined
    const closeOnOutside = (event) => {
      if (!anchorRef.current?.contains(event.target)) setMenuOpen(false)
    }
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        profileTriggerRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', closeOnOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [menuOpen])

  useEffect(() => {
    if (!menuOpen) return undefined
    let active = true
    managementApi.getMyAvailability().then((result) => {
      if (active) { setAvailability(result || {}); setAvailabilityError('') }
    }).catch((error) => {
      if (active) setAvailabilityError(userFacingErrorMessage(error, 'Availability could not be loaded.'))
    })
    return () => { active = false }
  }, [menuOpen])

  useEffect(() => {
    if (menuOpen) {
      const frame = window.requestAnimationFrame(() => menuRef.current?.querySelector('button')?.focus())
      return () => window.cancelAnimationFrame(frame)
    }
    return undefined
  }, [menuOpen])

  useEffect(() => {
    if (!photoOpen && !passwordOpen) return undefined
    const panel = dialogRef.current
    const previousFocus = profileTriggerRef.current
    const frame = window.requestAnimationFrame(() => panel?.querySelector('button, input')?.focus())
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setPhotoOpen(false)
        setPasswordOpen(false)
        previousFocus?.focus()
      }
      if (event.key !== 'Tab' || !panel) return
      const focusable = [...panel.querySelectorAll('button:not(:disabled), input:not(:disabled), [href], [tabindex]:not([tabindex="-1"])')]
      if (!focusable.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      window.cancelAnimationFrame(frame)
      document.removeEventListener('keydown', onKeyDown)
      previousFocus?.focus({ preventScroll: true })
    }
  }, [photoOpen, passwordOpen])

  useEffect(() => {
    if (!photoOpen) return undefined
    let active = true
    profilePictureApi.rules().then((rules) => {
      if (active) setPhotoRules(rules)
    }).catch((requestError) => {
      if (active) setPhotoError(userFacingErrorMessage(requestError, 'Could not load the picture requirements.'))
    }).finally(() => {
      if (active) setPhotoRulesLoading(false)
    })
    return () => { active = false }
  }, [photoOpen])

  const openPhotoDialog = () => {
    setMenuOpen(false)
    setPortalRoot(anchorRef.current?.closest('.workspace-app') || document.body)
    setPhotoError('')
    setPhotoRulesLoading(true)
    clearPhotoPreview()
    setPhotoOpen(true)
  }

  const openPasswordDialog = () => {
    setMenuOpen(false)
    setPortalRoot(anchorRef.current?.closest('.workspace-app') || document.body)
    setPasswordError('')
    setPasswordServerRules([])
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    setPasswordOpen(true)
  }

  function handleFileChange(event) {
    const file = event.target.files?.[0] || null
    if (previewObjectUrlRef.current) URL.revokeObjectURL(previewObjectUrlRef.current)
    previewObjectUrlRef.current = file ? URL.createObjectURL(file) : ''
    setPreviewUrl(previewObjectUrlRef.current)
    setSelectedFile(file)
    setPhotoError('')
  }

  function clearPhotoPreview() {
    if (previewObjectUrlRef.current) URL.revokeObjectURL(previewObjectUrlRef.current)
    previewObjectUrlRef.current = ''
    setPreviewUrl('')
    setSelectedFile(null)
  }

  async function uploadPicture(event) {
    event.preventDefault()
    if (!selectedFile || !photoRules) return
    if (photoRules.maxSizeBytes && selectedFile.size > photoRules.maxSizeBytes) {
      setPhotoError(`Choose a picture smaller than ${photoRules.maxSize}.`)
      return
    }
    if (selectedFile.type && allowedTypes.length && !allowedTypes.includes(selectedFile.type)) {
      setPhotoError(`Choose ${photoRules.formats.map((format) => format.name).join(' or ')}.`)
      return
    }
    setPhotoBusy(true)
    setPhotoError('')
    try {
      const result = await profilePictureApi.upload(selectedFile)
      const updatedUser = { ...currentUser, profilePictureUrl: result?.profilePictureUrl || '' }
      setPictureUrl(updatedUser.profilePictureUrl)
      onCurrentUserUpdated?.(updatedUser)
      clearPhotoPreview()
      setPhotoOpen(false)
      onNotify?.('Profile picture updated.')
    } catch (requestError) {
      setPhotoError(userFacingErrorMessage(requestError, 'Could not update your profile picture.'))
    } finally {
      setPhotoBusy(false)
    }
  }

  async function removePicture() {
    setPhotoBusy(true)
    setPhotoError('')
    try {
      await profilePictureApi.remove()
      const updatedUser = { ...currentUser, profilePictureUrl: '' }
      setPictureUrl('')
      setPictureSrc('')
      onCurrentUserUpdated?.(updatedUser)
      setPhotoOpen(false)
      onNotify?.('Profile picture removed.')
    } catch (requestError) {
      setPhotoError(userFacingErrorMessage(requestError, 'Could not remove your profile picture.'))
    } finally {
      setPhotoBusy(false)
    }
  }

  async function submitPasswordChange(event) {
    event.preventDefault()
    setPasswordError('')
    setPasswordServerRules([])
    if (newPassword !== confirmPassword) {
      setPasswordError('The new passwords do not match.')
      return
    }
    if (newPassword === currentPassword) {
      setPasswordError('Choose a password different from your current one.')
      return
    }
    if (!passwordRules.every(([, check]) => check(newPassword))) {
      setPasswordError('Meet each password requirement before saving.')
      return
    }
    setPasswordBusy(true)
    try {
      await changeCurrentPassword({ currentPassword, newPassword })
      setPasswordOpen(false)
      onPasswordChanged?.()
    } catch (requestError) {
      const serverRules = requestError?.details?.errors
      setPasswordServerRules(Array.isArray(serverRules) ? serverRules.filter((item) => typeof item === 'string') : [])
      setPasswordError(userFacingErrorMessage(requestError, 'Could not change your password.'))
    } finally {
      setPasswordBusy(false)
    }
  }

  const outOfOffice = Boolean(availability?.isOutOfOffice || availability?.isUnavailable || availability?.availability === 'Unavailable' || availability?.status === 'Unavailable' || availability?.isAvailable === false)
  async function toggleOutOfOffice() {
    if (availabilityBusy) return
    setAvailabilityBusy(true)
    setAvailabilityError('')
    try {
      const updated = outOfOffice
        ? await managementApi.clearMyAvailability()
        : await managementApi.updateMyAvailability({ isAvailable: false })
      const next = updated || (outOfOffice ? { isAvailable: true, availability: 'Available' } : { isAvailable: false, availability: 'Unavailable' })
      setAvailability(next)
      onCurrentUserUpdated?.({ ...currentUser, ...next })
    } catch (error) {
      setAvailabilityError(userFacingErrorMessage(error, 'Your availability could not be updated.'))
    } finally { setAvailabilityBusy(false) }
  }

  const dialogOpen = photoOpen || passwordOpen
  const accept = allowedTypes.join(',') || 'image/*'
  const requirements = passwordRules.map(([label, check]) => ({ label, met: check(newPassword) }))

  const profileMenu = <div className="account-profile-anchor" ref={anchorRef}>
    <button
      ref={profileTriggerRef}
      type="button"
      className="account-profile-trigger"
      aria-label="Open profile menu"
      aria-haspopup="dialog"
      aria-expanded={menuOpen}
      aria-controls="account-profile-menu"
      onClick={() => setMenuOpen((open) => !open)}
    >
      <ProfileAvatar name={profileName} email={email} role={role} src={pictureSrc} />
    </button>

    {menuOpen && <section id="account-profile-menu" className="account-profile-menu" role="dialog" aria-label="Profile menu" ref={menuRef}>
      <div className="account-profile-identity">
        <ProfileAvatar name={profileName} email={email} role={role} src={pictureSrc} size={96} onAddPicture={openPhotoDialog} />
        <h2>{profileName}</h2>
        {email && <p>{email}</p>}
      </div>
      <nav className="account-profile-actions" aria-label="Account actions">
        <button type="button" className="account-availability-control" aria-pressed={outOfOffice} onClick={toggleOutOfOffice} disabled={!availability || availabilityBusy}><span><b>Out of office</b><small>{availabilityBusy ? 'Saving…' : outOfOffice ? 'On · delegated cover can apply' : 'Off · mark yourself away'}</small></span><i aria-hidden="true" className={outOfOffice ? 'is-on' : ''} /></button>
        {availabilityError && <p className="account-availability-error" role="status">{availabilityError}</p>}
        <button type="button" onClick={openPhotoDialog}>Profile picture</button>
        <button type="button" onClick={openPasswordDialog}>Change password</button>
        <button type="button" onClick={() => { setMenuOpen(false); onNavigate?.(role, 'account-security') }}>Sign-in security</button>
        <button type="button" onClick={() => { setMenuOpen(false); onLogout?.() }}>Log out</button>
      </nav>
    </section>}

  </div>

  return <>
    {profileMenu}
    {dialogOpen && portalRoot && createPortal(<div className="account-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) { setPhotoOpen(false); setPasswordOpen(false) } }}>
      {photoOpen && <section className="account-dialog" role="dialog" aria-modal="true" aria-labelledby="account-photo-title" ref={dialogRef}>
        <header className="account-dialog-header"><div><h2 id="account-photo-title">Profile picture</h2><p>Choose a photo to use across your workspace.</p></div><button type="button" className="account-dialog-close" aria-label="Close profile picture settings" onClick={() => setPhotoOpen(false)}>×</button></header>
        <form className="account-photo-form" onSubmit={uploadPicture}>
          <ProfileAvatar name={profileName} email={email} role={role} src={previewUrl || pictureSrc} size={112} />
          <p className="account-photo-hint">{photoRulesLoading ? 'Checking picture requirements…' : photoRules ? `${photoRules.formats?.map((format) => format.name).join(' or ') || 'Image'} · up to ${photoRules.maxSize}` : 'Picture requirements are unavailable.'}</p>
          {photoError && <p className="account-form-error" role="alert">{photoError}</p>}
          <div className="account-photo-actions">
            <label className="account-file-choice">Choose a photo<input type="file" accept={accept} onChange={handleFileChange} disabled={photoRulesLoading || photoBusy} /></label>
            {pictureUrl && <button type="button" className="account-quiet-button" onClick={removePicture} disabled={photoBusy}>{photoBusy ? 'Saving…' : 'Remove photo'}</button>}
          </div>
          {selectedFile && <p className="account-selected-file">{selectedFile.name}</p>}
          <button className="account-primary-button" type="submit" disabled={!selectedFile || !photoRules || photoBusy}>{photoBusy ? 'Saving photo…' : 'Save picture'}</button>
        </form>
      </section>}

      {passwordOpen && <section className="account-dialog account-password-dialog" role="dialog" aria-modal="true" aria-labelledby="account-password-title" ref={dialogRef}>
        <header className="account-dialog-header"><div><h2 id="account-password-title">Change password</h2><p>Choose a new password for your account.</p></div><button type="button" className="account-dialog-close" aria-label="Close password form" onClick={() => setPasswordOpen(false)}>×</button></header>
        <form className="account-password-form" onSubmit={submitPasswordChange}>
          <label className="account-field">Current password<input type="password" autoComplete="current-password" required value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} /></label>
          <label className="account-field">New password<input type="password" autoComplete="new-password" required maxLength={128} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /></label>
          <ul className="account-password-rules">{requirements.map((rule) => <li key={rule.label} className={rule.met ? 'is-met' : ''}><span aria-hidden="true">{rule.met ? '✓' : '·'}</span>{rule.label}</li>)}</ul>
          <label className="account-field">Confirm new password<input type="password" autoComplete="new-password" required maxLength={128} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} /></label>
          {passwordServerRules.length > 0 && <ul className="account-server-rules">{passwordServerRules.map((rule) => <li key={rule}>{rule}</li>)}</ul>}
          {passwordError && <p className="account-form-error" role="alert">{passwordError}</p>}
          <p className="account-password-note">You’ll need to sign in again after changing your password.</p>
          <button className="account-primary-button" type="submit" disabled={passwordBusy || !currentPassword || !passwordRules.every(([, check]) => check(newPassword)) || newPassword !== confirmPassword}>{passwordBusy ? 'Changing password…' : 'Change password'}</button>
        </form>
      </section>}
    </div>, portalRoot)}
  </>
}

export default AccountProfileMenu
