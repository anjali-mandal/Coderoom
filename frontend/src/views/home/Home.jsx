import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import './home.css'
import apiClient from '../../services/apiClient'

const Home = () => {

    const navigate = useNavigate()
    const { logout, updateUser, user } = useAuth()
    const [projects, setProjects] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [profileMenuOpen, setProfileMenuOpen] = useState(false)
    const [profileDialogOpen, setProfileDialogOpen] = useState(false)
    const [profileName, setProfileName] = useState('')
    const [profileEmail, setProfileEmail] = useState('')
    const [profileError, setProfileError] = useState('')
    const [savingProfile, setSavingProfile] = useState(false)
    const [memberEmails, setMemberEmails] = useState({})
    const [memberMessages, setMemberMessages] = useState({})
    const [invitingProject, setInvitingProject] = useState(null)
    const [deletingProject, setDeletingProject] = useState(null)
    const profileMenuRef = useRef(null)

    function navigateToProject(projectId) {
        navigate(`/project/${projectId}`)
    }

    function handleLogout() {
        logout()
        navigate('/login')
    }

    function openProfileEditor() {
        setProfileName(user?.name || '')
        setProfileEmail(user?.email || '')
        setProfileError('')
        setProfileMenuOpen(false)
        setProfileDialogOpen(true)
    }

    async function saveProfile(event) {
        event.preventDefault()
        setSavingProfile(true)
        setProfileError('')

        try {
            const response = await apiClient.put('/auth/me', {
                name: profileName.trim(),
                email: profileEmail.trim(),
            })
            updateUser(response.data)
            setProfileDialogOpen(false)
        } catch (requestError) {
            const detail = requestError.response?.data?.detail
            const message = Array.isArray(detail)
                ? detail.map((item) => item.msg).join(', ')
                : detail || requestError.message
            setProfileError(message || 'Unable to update your profile.')
        } finally {
            setSavingProfile(false)
        }
    }

    useEffect(() => {
        if (!profileMenuOpen && !profileDialogOpen) return undefined

        function handlePointerDown(event) {
            if (!profileMenuRef.current?.contains(event.target)) {
                setProfileMenuOpen(false)
            }
        }

        function handleKeyDown(event) {
            if (event.key === 'Escape') {
                setProfileMenuOpen(false)
                setProfileDialogOpen(false)
            }
        }

        document.addEventListener('mousedown', handlePointerDown)
        document.addEventListener('keydown', handleKeyDown)
        return () => {
            document.removeEventListener('mousedown', handlePointerDown)
            document.removeEventListener('keydown', handleKeyDown)
        }
    }, [profileMenuOpen, profileDialogOpen])

    function updateMemberEmail(projectId, email) {
        setMemberEmails((current) => ({ ...current, [projectId]: email }))
    }

    async function inviteMember(event, projectId) {
        event.preventDefault()
        event.stopPropagation()

        const email = (memberEmails[projectId] || '').trim()
        if (!email) {
            setMemberMessages((current) => ({ ...current, [projectId]: 'Enter the member email first.' }))
            return
        }

        setInvitingProject(projectId)
        setMemberMessages((current) => ({ ...current, [projectId]: '' }))
        try {
            const response = await apiClient.post(`/projects/${projectId}/members`, { email })
            setMemberEmails((current) => ({ ...current, [projectId]: '' }))
            setMemberMessages((current) => ({
                ...current,
                [projectId]: `${response.data.data.name} added to this project.`,
            }))
        } catch (requestError) {
            const detail = requestError.response?.data?.detail
            const message = Array.isArray(detail)
                ? detail.map((item) => item.msg).join(', ')
                : detail || requestError.message
            setMemberMessages((current) => ({
                ...current,
                [projectId]: message || 'Unable to add this member.',
            }))
        } finally {
            setInvitingProject(null)
        }
    }

    async function deleteProject(event, project) {
        event.preventDefault()
        event.stopPropagation()

        setError('')
        setDeletingProject(project._id)
        try {
            await apiClient.delete(`/projects/${project._id}`)
            setProjects((current) => current.filter((item) => item._id !== project._id))
        } catch (requestError) {
            const detail = requestError.response?.data?.detail
            setMemberMessages((current) => ({
                ...current,
                [project._id]: detail || requestError.message || 'Unable to delete this project.',
            }))
        } finally {
            setDeletingProject(null)
        }
    }

    useEffect(() => {
        apiClient.get('/projects/get-all')
            .then(response => {
                setProjects(response.data.data)
            })
            .catch((error) => {
                console.error('Error fetching projects:', error)
                setError('Unable to load projects. Please try again.')
            })
            .finally(() => {
                setLoading(false)
            })
    }, [])

    return (
        <main className='home'>
            <section className='home-section'>
                <header className="home-header">
                    <div className="brand-lockup">
                        <span className="brand-mark">/</span>
                        <span>CodeRoom</span>
                    </div>
                    <div className="profile-menu-wrap" ref={profileMenuRef}>
                        <button
                            type="button"
                            className="profile-trigger"
                            onClick={() => setProfileMenuOpen((open) => !open)}
                            aria-expanded={profileMenuOpen}
                            aria-haspopup="true"
                            aria-label="Open profile menu"
                        >
                            <span className="profile-avatar">{user?.name?.charAt(0).toUpperCase() || 'U'}</span>
                        </button>
                        {profileMenuOpen && (
                            <div className="profile-menu">
                                <div className="profile-menu-summary">
                                    <strong>{user?.name || 'Your profile'}</strong>
                                    <span>{user?.email || ''}</span>
                                </div>
                                <button type="button" onClick={openProfileEditor}>Edit profile</button>
                                <button type="button" className="profile-logout" onClick={handleLogout}>Logout</button>
                            </div>
                        )}
                    </div>
                </header>

                {profileDialogOpen && (
                    <div
                        className="profile-dialog-backdrop"
                        onMouseDown={(event) => {
                            if (event.target === event.currentTarget) setProfileDialogOpen(false)
                        }}
                    >
                        <section
                            className="profile-dialog"
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="profile-dialog-title"
                        >
                            <div className="profile-dialog-heading">
                                <div>
                                    <p className="eyebrow">YOUR ACCOUNT</p>
                                    <h2 id="profile-dialog-title">Edit profile</h2>
                                </div>
                                <button
                                    type="button"
                                    className="profile-dialog-close"
                                    onClick={() => setProfileDialogOpen(false)}
                                    aria-label="Close profile editor"
                                >
                                    ×
                                </button>
                            </div>
                            <form className="profile-form" onSubmit={saveProfile}>
                                <label>
                                    Name
                                    <input
                                        type="text"
                                        value={profileName}
                                        onChange={(event) => setProfileName(event.target.value)}
                                        maxLength={120}
                                        required
                                    />
                                </label>
                                <label>
                                    Email
                                    <input
                                        type="email"
                                        value={profileEmail}
                                        onChange={(event) => setProfileEmail(event.target.value)}
                                        required
                                    />
                                </label>
                                {profileError && <p className="profile-form-error" role="alert">{profileError}</p>}
                                <div className="profile-form-actions">
                                    <button
                                        type="button"
                                        className="profile-cancel-btn"
                                        onClick={() => setProfileDialogOpen(false)}
                                        disabled={savingProfile}
                                    >
                                        Cancel
                                    </button>
                                    <button type="submit" className="profile-save-btn" disabled={savingProfile}>
                                        {savingProfile ? 'Updating...' : 'Update profile'}
                                    </button>
                                </div>
                            </form>
                        </section>
                    </div>
                )}

                <div className="home-intro">
                    <h1>Good to see you, {user?.name || 'there'}.</h1>
                </div>

                <div className="projects-heading">
                    <h2>Your projects</h2>
                    <button className="new-project-btn" onClick={() => navigate('/create-project')}>
                        <span>+</span> New project
                    </button>
                </div>

                {loading ? (
                    <div className="projects-state"><p>Loading your workspace...</p></div>
                ) : error ? (
                    <div className="projects-state projects-error"><p>{error}</p></div>
                ) : projects.length === 0 ? (
                    <div className="projects-state empty-state">
                        <span className="empty-icon">+</span>
                        <h3>Your first project starts here.</h3>
                        <p>Create a workspace to start writing code and invite collaborators.</p>
                        <button className="new-project-btn" onClick={() => navigate('/create-project')}>Create project</button>
                    </div>
                ) : (
                    <div className="projects">
                        {projects.map((project) => {
                            return (
                                <div className="project-item" key={project._id}>
                                    <div
                                        onClick={() => {
                                            navigateToProject(project._id)
                                        }}
                                        className="project"
                                    >
                                        <div className="project-icon">{project.name.charAt(0).toUpperCase()}</div>
                                        <div className="project-copy">
                                            <strong>{project.name}</strong>
                                            <span>Open workspace <b>↗</b></span>
                                        </div>
                                    </div>
                                    <form
                                        className="home-member-invite"
                                        onSubmit={(event) => inviteMember(event, project._id)}
                                    >
                                        <input
                                            type="email"
                                            value={memberEmails[project._id] || ''}
                                            onChange={(event) => updateMemberEmail(project._id, event.target.value)}
                                            onClick={(event) => event.stopPropagation()}
                                            placeholder="Invite by email"
                                            aria-label={`Invite a member to ${project.name}`}
                                            required
                                        />
                                        <button type="submit" disabled={invitingProject === project._id}>
                                            {invitingProject === project._id ? 'Adding...' : 'Add member'}
                                        </button>
                                        {memberMessages[project._id] && (
                                            <small role="status">{memberMessages[project._id]}</small>
                                        )}
                                    </form>
                                    <button
                                        type="button"
                                        className="delete-project-btn"
                                        onClick={(event) => deleteProject(event, project)}
                                        disabled={deletingProject === project._id}
                                    >
                                        {deletingProject === project._id ? 'Deleting...' : 'Delete project'}
                                    </button>
                                </div>
                            )
                        })}
                    </div>
                )}
            </section>
        </main>
    )
}

export default Home
