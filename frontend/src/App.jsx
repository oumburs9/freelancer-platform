import React, { useMemo, useState, useEffect, useRef } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { cn } from "./lib/utils";
import { ROLE, STATUS, calcProjectProgress } from "./lib/helpers";
import { Button } from "./components/ui/Button";
import { Badge } from "./components/ui/Badge";
import { ProgressBar } from "./components/ui/ProgressBar";
import { Modal } from "./components/ui/Modal";
import { ProjectCard } from "./components/ProjectCard";
import { ClipRow } from "./components/ClipRow";
import { Header } from "./components/Header";
import { Footer } from "./components/Footer";
import * as api from "./lib/api";

// Pages
import Login from "./pages/Login";
import Signup from "./pages/Signup";

// --- Layout Component ---
function DashboardLayout({ children, role, user, onLogout }) {
  return (
    <div className="min-h-screen bg-zinc-50 flex flex-col font-sans text-zinc-900">
      <Header role={role} user={user} onLogout={onLogout} />
      <main className="mx-auto max-w-7xl w-full px-4 py-8 flex-1">
        {children}
      </main>
      <Footer />
    </div>
  );
}

function ClipApprovalDashboard({ user, onLogout }) {
  const role = user?.role;
  const [projects, setProjects] = useState([]);
  const [activeProjectId, setActiveProjectId] = useState(null);
  const [loading, setLoading] = useState(true);

  // Modals state
  const [changesModalOpen, setChangesModalOpen] = useState(false);
  const [changesText, setChangesText] = useState("");
  const [targetClipRequestId, setTargetClipRequestId] = useState(null);
  const [targetSubmissionId, setTargetSubmissionId] = useState(null);

  const [newProjectModalOpen, setNewProjectModalOpen] = useState(false);
  const [newProjectData, setNewProjectData] = useState({ name: '', due_date: '', script_text: '' });

  const [addSentenceModalOpen, setAddSentenceModalOpen] = useState(false);
  const [addSentenceText, setAddSentenceText] = useState("");

  // New features state
  const [contactAdminModalOpen, setContactAdminModalOpen] = useState(false);
  const [viewMessagesModalOpen, setViewMessagesModalOpen] = useState(false);
  const [messageText, setMessageText] = useState("");


  const [submitClipModalOpen, setSubmitClipModalOpen] = useState(false);
  const [submitClipData, setSubmitClipData] = useState({ file: null, note: "", clipRequestId: null, isSubmitting: false });

  // Ref to track active project for polling updates without resetting selection
  const activeProjectRef = useRef(activeProjectId);
  useEffect(() => {
    activeProjectRef.current = activeProjectId;
  }, [activeProjectId]);


  // Polling for live updates
  useEffect(() => {
    if (user) {
      fetchProjects();

      const intervalId = setInterval(() => {
        // Silent fetch for live updates
        fetchProjects(true);
      }, 3000); // Poll every 3 seconds for live-like feel

      return () => clearInterval(intervalId);
    }
  }, [user]);

  async function fetchProjects(isPolling = false) {
    try {
      if (!isPolling) setLoading(true);
      // If Freelancer, pass ID to filter
      const freelancerId = role === ROLE.FREELANCER ? user.id : null;
      const data = await api.getProjects(freelancerId);

      setProjects((prevProjects) => {
        // Prepare new state
        return data;
      });

      // Preserve active selection or default to first
      // We do this logic here to ensure if a new project appears we handle it smoothly
      // But mainly we want to keep the user on their current project if it still exists
      if (!activeProjectRef.current && data.length > 0) {
        setActiveProjectId(data[0].id);
      }
    } catch (error) {
      console.error("Failed to load projects", error);
    } finally {
      if (!isPolling) setLoading(false);
    }
  }

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId),
    [projects, activeProjectId]
  );

  const progress = useMemo(() => activeProject ? calcProjectProgress(activeProject) : { total: 0, approved: 0, pct: 0 }, [activeProject]);

  async function adminApprove(clipRequestId, submissionId) {
    if (!activeProject) return;
    try {
      await api.reviewClip(activeProject.id, clipRequestId, submissionId, STATUS.APPROVED, "Approved.");
      fetchProjects(); // Refresh data
    } catch (error) {
      alert("Failed to approve clip");
    }
  }

  function openRequestChanges(clipRequestId, submissionId) {
    setTargetClipRequestId(clipRequestId);
    setTargetSubmissionId(submissionId);
    setChangesText("");
    setChangesModalOpen(true);
  }

  async function submitRequestChanges() {
    const clipRequestId = targetClipRequestId;
    const submissionId = targetSubmissionId;
    if (!clipRequestId || !submissionId || !activeProject) return;

    try {
      await api.reviewClip(activeProject.id, clipRequestId, submissionId, STATUS.CHANGES_REQUESTED, changesText);
      fetchProjects(); // Refresh
      setChangesModalOpen(false);
      setTargetClipRequestId(null);
      setTargetSubmissionId(null);
      setChangesText("");
    } catch (error) {
      alert("Failed to request changes");
    }
  }

  function openSubmitClipModal(clipRequestId) {
    setSubmitClipData({ file: null, note: "", clipRequestId, isSubmitting: false });
    setSubmitClipModalOpen(true);
  }

  async function handleConfirmSubmit() {
    if (!submitClipData.file || !submitClipData.clipRequestId || !activeProject) return;

    // Client-side validation for duration
    const videoElement = document.createElement('video');
    videoElement.preload = 'metadata';

    videoElement.onloadedmetadata = async function () {
      window.URL.revokeObjectURL(videoElement.src);
      const duration = videoElement.duration;

      if (duration < 3 || duration > 20) {
        alert("Please Make Sure Clips Are Minimum 3 seconds and maximum 20 seconds");
        return;
      }

      // Proceed with upload
      try {
        setSubmitClipData(prev => ({ ...prev, isSubmitting: true }));

        await api.uploadClip(
          activeProject.id,
          submitClipData.clipRequestId,
          submitClipData.file,
          user.id,
          user.name,
          submitClipData.note
        );
        setSubmitClipModalOpen(false);
        fetchProjects();
      } catch (error) {
        alert("Failed to upload clip: " + (error.message || "Unknown error"));
      } finally {
        setSubmitClipData(prev => ({ ...prev, isSubmitting: false }));
      }
    }

    videoElement.onerror = function () {
      alert("Failed to load video metadata. Please try a different file.");
    }

    videoElement.src = URL.createObjectURL(submitClipData.file);
  }

  // Modified to open modal
  function freelancerUpload(clipRequestId) {
    openSubmitClipModal(clipRequestId);
  }

  async function handleDeleteSubmission(submissionId) {
    // Only confirm for non-admins (Freelancers)
    if (role !== ROLE.ADMIN) {
      if (!confirm("Are you sure you want to delete this clip?")) return;
    }
    try {
      // If Admin, pass null for freelancerId to bypass ownership check
      const fId = role === ROLE.ADMIN ? null : user.id;
      await api.deleteSubmission(submissionId, fId);
      fetchProjects();
    } catch (error) {
      alert("Failed to delete clip");
    }
  }

  async function handleCreateProject() {
    if (!newProjectData.name || !newProjectData.script_text) return;
    try {
      await api.createProject(newProjectData);
      setNewProjectData({ name: '', due_date: '', script_text: '' });
      setNewProjectModalOpen(false);
      fetchProjects();
    } catch (error) {
      alert("Failed to create project");
    }
  }

  async function handleAddSentences() {
    if (!activeProject || !addSentenceText) return;
    try {
      await api.addSentences(activeProject.id, addSentenceText);
      setAddSentenceText("");
      setAddSentenceModalOpen(false);
      fetchProjects();
    } catch (error) {
      alert("Failed to add sentences");
    }
  }

  // New Handlers
  async function handleDeleteProject() {
    if (!activeProject) return;
    if (!confirm("Are you sure you want to delete this project? This action cannot be undone.")) return;
    try {
      await api.deleteProject(activeProject.id);
      setActiveProjectId(null);
      await fetchProjects();
      setActiveProjectId(null);
    } catch (e) {
      alert("Delete failed");
    }
  }

  async function handleSendMessage() {
    if (!activeProject || !messageText.trim()) return;
    try {
      await api.sendMessage(activeProject.id, user.name || "Freelancer", messageText);
      setContactAdminModalOpen(false);
      setMessageText("");
      alert("Message sent successfully!");
      fetchProjects();
    } catch (e) {
      alert("Failed to send message");
    }
  }



  function getDownloadUrl(clipRequest) {
    // Find latest approved submission
    const sub = clipRequest.submissions?.find(s => s.adminDecision === STATUS.APPROVED);
    if (sub) {
      return `/api/download/${sub.id}`;
    }
    return null;
  }

  if (loading && projects.length === 0) {
    return <div className="p-10 text-center text-zinc-500">Loading projects...</div>;
  }

  return (
    <DashboardLayout role={role} user={user} onLogout={onLogout}>
      <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-8">
        <aside className={cn(
          "rounded-3xl p-6 space-y-4 shadow-xl",
          role === ROLE.ADMIN ? "bg-indigo-50 border border-indigo-100" : "bg-white border border-zinc-100"
        )}>
          <div className="flex items-start justify-between gap-3 mb-6">
            <div>
              <div className="font-bold text-lg text-zinc-900">Projects</div>
              <div className="text-xs mt-1 text-zinc-500">
                {role === ROLE.ADMIN
                  ? "Manage your ad campaigns"
                  : "Your assigned tasks"}
              </div>
            </div>
            {role === ROLE.ADMIN && (
              <Button variant="gradient-primary" size="sm" className="shrink-0" onClick={() => setNewProjectModalOpen(true)}>
                + New
              </Button>
            )}
          </div>

          <div className="space-y-3">
            {projects.length === 0 ? (
              <div className="text-center p-4 text-sm opacity-60">No projects yet.</div>
            ) : (
              projects.map((p) => (
                <ProjectCard
                  key={p.id}
                  project={p}
                  isActive={p.id === activeProjectId}
                  onClick={() => setActiveProjectId(p.id)}
                  darkMode={role === ROLE.ADMIN}
                />
              ))
            )}
          </div>
        </aside>

        <section className="space-y-6">
          {activeProject ? (
            <>
              <div className="rounded-3xl border border-zinc-100 bg-white p-6 shadow-sm">
                <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                  <div className="min-w-0">
                    <h2 className="text-2xl font-bold text-zinc-900 tracking-tight">{activeProject.name}</h2>
                    <div className="mt-2 text-sm text-zinc-500 flex items-center gap-4">
                      <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-500"></span> Open Pool</span>
                      <span>Due: <span className="font-medium text-zinc-700">{activeProject.dueDate}</span></span>
                    </div>

                    <div className="mt-6 flex items-center gap-4">
                      <div className="w-48">
                        <ProgressBar value={progress.pct} />
                      </div>
                      <div className="text-sm font-medium text-zinc-600">
                        {progress.approved} / {progress.total} approved <span className="opacity-40 mx-1">|</span> {progress.pct}%
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-nowrap items-center gap-2">
                    {role === ROLE.ADMIN ? (
                      <>
                        <Button variant="gradient-secondary" size="sm" onClick={() => setAddSentenceModalOpen(true)}>+ Add sentences</Button>
                        <a href={api.getExportUrl(activeProject.id)} download>
                          <Button variant="gradient-secondary" size="sm">Export approved</Button>
                        </a>
                        <Button
                          className="bg-blue-600 text-white text-sm"
                          size="sm"
                          onClick={() => setViewMessagesModalOpen(true)}
                        >
                          Messages {activeProject.messages?.length > 0 && `(${activeProject.messages.length})`}
                        </Button>
                        <Button
                          className="bg-red-600 hover:bg-red-700 text-white text-sm"
                          size="sm"
                          onClick={handleDeleteProject}
                        >
                          Delete Project
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button variant="secondary" onClick={() => setContactAdminModalOpen(true)}>Contact Admin</Button>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                {activeProject.clipRequests.map((cr) => (
                  <div key={cr.id} className="relative group">
                    <ClipRow
                      cr={cr}
                      role={role}
                      user={user}
                      onApprove={adminApprove}
                      onRequestChanges={openRequestChanges}
                      onUpload={openSubmitClipModal}
                      onDelete={handleDeleteSubmission}
                    />
                    {/* Download Button for Admin if Approved */}
                    {role === ROLE.ADMIN && cr.status === STATUS.APPROVED && (
                      <div className="absolute top-4 right-4">
                        <a
                          href={getDownloadUrl(cr)}
                          className="text-xs font-semibold text-indigo-600 hover:underline bg-indigo-50 px-2 py-1 rounded-md"
                          download // Attribute to hint download
                        >
                          Download Clip
                        </a>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="flex items-center justify-center h-96 rounded-3xl border-2 border-dashed border-zinc-200 bg-zinc-50 text-zinc-400">
              Select a project to view details
            </div>
          )}
        </section>
      </div>

      {/* Submit Clip Modal */}
      <Modal open={submitClipModalOpen} title="Submit Clip" onClose={() => !submitClipData.isSubmitting && setSubmitClipModalOpen(false)}>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">Select Video</label>
            <div className="border border-dashed border-zinc-300 rounded-xl p-6 text-center hover:bg-zinc-50 transition cursor-pointer relative">
              <input
                type="file"
                accept="video/*"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                disabled={submitClipData.isSubmitting}
                onChange={(e) => {
                  const file = e.target.files[0];
                  if (file) {
                    setSubmitClipData(prev => ({ ...prev, file }));
                  }
                }}
              />
              {submitClipData.file ? (
                <div className="text-sm font-medium text-indigo-600 flex items-center justify-center gap-2">
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></svg>
                  {submitClipData.file.name}
                </div>
              ) : (
                <div className="text-sm text-zinc-500">
                  <span className="text-indigo-600 font-semibold">Click to upload</span> or drag and drop
                </div>
              )}
            </div>
            <p className="text-xs text-zinc-400 mt-1">Video must be between 3 and 20 seconds long.</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">Notes (Optional)</label>
            <textarea
              className="w-full rounded-xl border border-zinc-200 p-3 text-sm outline-none focus:ring-2 focus:ring-indigo-500/20"
              placeholder="Any comments for the admin..."
              value={submitClipData.note}
              disabled={submitClipData.isSubmitting}
              onChange={(e) => setSubmitClipData({ ...submitClipData, note: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setSubmitClipModalOpen(false)} disabled={submitClipData.isSubmitting}>Cancel</Button>
            <Button variant="gradient-primary" onClick={handleConfirmSubmit} disabled={!submitClipData.file || submitClipData.isSubmitting}>
              {submitClipData.isSubmitting ? (
                <>
                  <span className="animate-spin mr-2">⟳</span> Submitting...
                </>
              ) : (
                "Submit Clip"
              )}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Changes Modal */}
      <Modal open={changesModalOpen} title="Request changes" onClose={() => setChangesModalOpen(false)}>
        <div className="space-y-3">
          <div className="text-sm text-zinc-700">
            Tell the freelancer exactly what to fix (angle, subject, framing, length, no watermarks, etc.)
          </div>
          <textarea
            className="w-full min-h-[140px] rounded-xl border border-zinc-200 p-3 text-sm outline-none focus:ring-2 focus:ring-zinc-900/20"
            placeholder="Example: Need close-up of belt moving up across the belly. No text overlay. 3–5s clip."
            value={changesText}
            onChange={(e) => setChangesText(e.target.value)}
          />
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setChangesModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="warning" onClick={submitRequestChanges} disabled={!changesText.trim()}>
              Send changes request
            </Button>
          </div>
        </div>
      </Modal>

      {/* New Project Modal */}
      <Modal open={newProjectModalOpen} title="Create New Project" onClose={() => setNewProjectModalOpen(false)}>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">Project Name</label>
            <input
              type="text"
              className="w-full rounded-xl border border-zinc-200 px-3 py-2 outline-none focus:ring-2 focus:ring-zinc-900/20"
              value={newProjectData.name}
              onChange={(e) => setNewProjectData({ ...newProjectData, name: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-700 mb-1">Due Date</label>
            <input
              type="date"
              className="w-full rounded-xl border border-zinc-200 px-3 py-2 outline-none focus:ring-2 focus:ring-zinc-900/20"
              value={newProjectData.due_date}
              onChange={(e) => setNewProjectData({ ...newProjectData, due_date: e.target.value })}
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-sm font-medium text-zinc-700">Script (Sentences)</label>
              <label className="text-xs text-blue-600 hover:text-blue-700 cursor-pointer font-medium">
                Upload .txt file
                <input
                  type="file"
                  accept=".txt"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = (ev) => setNewProjectData(prev => ({ ...prev, script_text: ev.target.result }));
                    reader.readAsText(file);
                  }}
                />
              </label>
            </div>
            <div className="text-xs text-zinc-500 mb-2">Each line will become a separate clip request. Quotes will be auto-removed.</div>
            <textarea
              className="w-full min-h-[150px] rounded-xl border border-zinc-200 p-3 text-sm outline-none focus:ring-2 focus:ring-zinc-900/20 font-mono"
              placeholder="Sentence 1&#10;Sentence 2"
              value={newProjectData.script_text}
              onChange={(e) => setNewProjectData({ ...newProjectData, script_text: e.target.value })}
            />
          </div>
          <div className="flex items-center justify-end gap-2 mt-4">
            <Button variant="secondary" onClick={() => setNewProjectModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleCreateProject} disabled={!newProjectData.name || !newProjectData.script_text}>
              Create Project
            </Button>
          </div>
        </div>
      </Modal>

      {/* Add Sentences Modal */}
      <Modal open={addSentenceModalOpen} title="Add Sentences" onClose={() => setAddSentenceModalOpen(false)}>
        <div className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-sm font-medium text-zinc-700">Script (Sentences)</label>
              <label className="text-xs text-blue-600 hover:text-blue-700 cursor-pointer font-medium">
                Upload .txt file
                <input
                  type="file"
                  accept=".txt"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = (ev) => setAddSentenceText(ev.target.result);
                    reader.readAsText(file);
                  }}
                />
              </label>
            </div>
            <div className="text-xs text-zinc-500 mb-2">Each line will become a new clip request. Quotes will be auto-removed.</div>
            <textarea
              className="w-full min-h-[150px] rounded-xl border border-zinc-200 p-3 text-sm outline-none focus:ring-2 focus:ring-zinc-900/20 font-mono"
              placeholder="New Sentence 1&#10;New Sentence 2"
              value={addSentenceText}
              onChange={(e) => setAddSentenceText(e.target.value)}
            />
          </div>
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setAddSentenceModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="gradient-primary" onClick={handleAddSentences} disabled={!addSentenceText.trim()}>
              Add Sentences
            </Button>
          </div>
        </div>
      </Modal>

      {/* Contact Admin Modal */}
      <Modal open={contactAdminModalOpen} title="Contact Admin" onClose={() => setContactAdminModalOpen(false)}>
        <div className="space-y-4">
          <textarea
            className="w-full min-h-[120px] rounded-xl border border-zinc-200 p-3 text-sm outline-none focus:ring-2 focus:ring-indigo-500/20"
            placeholder="Type your message to the admin..."
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setContactAdminModalOpen(false)}>Cancel</Button>
            <Button onClick={handleSendMessage} disabled={!messageText.trim()}>Send Message</Button>
          </div>
        </div>
      </Modal>

      {/* View Messages Modal */}
      <Modal open={viewMessagesModalOpen} title="Project Messages" onClose={() => setViewMessagesModalOpen(false)}>
        <div className="max-h-[400px] overflow-y-auto space-y-4 pr-1">
          {activeProject?.messages && activeProject.messages.length > 0 ? (
            activeProject.messages.map((msg, i) => (
              <div key={i} className="bg-zinc-50 p-4 rounded-xl border border-zinc-100">
                <div className="flex justify-between items-center mb-2">
                  <span className="font-semibold text-sm text-indigo-900 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100/50">
                    {msg.sender}
                  </span>
                  <span className="text-xs text-zinc-400">{msg.createdAt}</span>
                </div>
                <p className="text-sm text-zinc-700 whitespace-pre-wrap">{msg.message}</p>
              </div>
            ))
          ) : (
            <div className="text-center py-8 text-zinc-400 italic">No messages yet.</div>
          )}
        </div>
        <div className="flex justify-end mt-4">
          <Button variant="secondary" onClick={() => setViewMessagesModalOpen(false)}>Close</Button>
        </div>
      </Modal>

    </DashboardLayout>
  );
}

export default function App() {
  const [user, setUser] = useState(null); // { role, id, name, email }

  // Restores session from localStorage on mount
  useEffect(() => {
    const savedUser = localStorage.getItem("freelancer_platform_user");
    if (savedUser) {
      try {
        const parsed = JSON.parse(savedUser);
        setUser(parsed);
      } catch (e) {
        console.error("Failed to parse saved user", e);
        localStorage.removeItem("freelancer_platform_user");
      }
    }
  }, []);

  const handleLogin = (role, userData) => {
    setUser(userData);
    localStorage.setItem("freelancer_platform_user", JSON.stringify(userData));
  };

  const handleLogout = () => {
    setUser(null);
    localStorage.removeItem("freelancer_platform_user");
  };

  // Protected Route Wrapper
  const ProtectedRoute = ({ children }) => {
    if (!user) {
      // If we are still checking (e.g. initial render before useEffect), we might flash login
      // But for simple apps, this is okay. 
      // Ideally we'd have an 'isCheckingAuth' state. 
      // However, since useEffect runs after render, the first render has user=null.
      // We can rely on the fact that if a user is in localStorage, they will be set quickly.
      // But 'Navigate' causes immediate redirect. 

      // Let's check localStorage strictly here to avoid flash if possible, 
      // OR better, just return null if we haven't checked yet?
      // For this simple case, checking local storage synchronously:
      const saved = localStorage.getItem("freelancer_platform_user");
      if (saved) return null; // Wait for effect to set state (or we could set it here but that's anti-pattern)

      return <Navigate to="/login" replace />;
    }
    return (
      // Pass user object to dashboard
      React.cloneElement(children, { user, onLogout: handleLogout })
    );
  };

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login onLogin={handleLogin} />} />
        <Route path="/signup" element={<Signup onLogin={handleLogin} />} />

        {/* Protected Dashboard Route */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <ClipApprovalDashboard />
            </ProtectedRoute>
          }
        />

        {/* Default Redirect */}
        <Route path="*" element={<Navigate to={user ? "/dashboard" : "/login"} replace />} />
      </Routes>
    </BrowserRouter>
  );
}
