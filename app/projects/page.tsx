"use client";

import { useState, useEffect, useCallback, Suspense, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import {
  ExternalLink,
  Code,
  Heart,
  MessageSquare,
  Share2,
  Send,
  Check,
  X,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Maximize2,
} from "lucide-react";
import { useUser } from "@clerk/nextjs";
import { supabase } from "@/lib/supabaseClient";
import AppShowcaseEditorModal, {
  ProjectItem,
} from "@/components/editor/AppShowcaseEditorModal";
import ProjectSkeleton from "@/components/Loading/ProjectSkeleton";
import { engage } from "@/lib/apiClient";

export const dynamic = "force-dynamic";

interface Comment {
  id: string;
  author: string;
  text: string;
  timestamp: string;
}

function ProjectsContent() {
  const { user, isSignedIn } = useUser();
  const searchParams = useSearchParams();

  const viewUserId = searchParams.get("viewUser");
  const targetUserId = viewUserId || user?.id;
  const isOwner = Boolean(isSignedIn && user && targetUserId === user.id);

  const [isLoading, setIsLoading] = useState(true);
  const [isEditorOpen, setIsEditorOpen] = useState(false);

  // Total Likes stored in database
  const [likesMap, setLikesMap] = useState<Record<string, number>>({});
  // Session-only like tracker (resets on page reload)
  const [sessionLikedMap, setSessionLikedMap] = useState<
    Record<string, boolean>
  >({});

  const [commentsMap, setCommentsMap] = useState<Record<string, Comment[]>>({});
  const [activeImageIndexMap, setActiveImageIndexMap] = useState<
    Record<string, number>
  >({});

  // Floating Notification Toast State
  const [floatingNotification, setFloatingNotification] = useState<
    string | null
  >(null);

  // Like Modal for Visitor Name Prompt
  const [pendingLikeProjectId, setPendingLikeProjectId] = useState<
    string | null
  >(null);
  const [visitorNameInput, setVisitorNameInput] = useState("");

  const [lightboxState, setLightboxState] = useState<{
    isOpen: boolean;
    projectId: string | null;
    imageIndex: number;
  }>({
    isOpen: false,
    projectId: null,
    imageIndex: 0,
  });

  const [activeCommentProjectId, setActiveCommentProjectId] = useState<
    string | null
  >(null);
  const [commentInput, setCommentInput] = useState("");
  const [authorNameInput, setAuthorNameInput] = useState("");
  const [copiedShareId, setCopiedShareId] = useState<string | null>(null);

  const defaultProjects: ProjectItem[] = [
    {
      id: "1",
      name: "Personal Performance Tracker",
      description:
        "Habit tracking and data visualization app analyzing daily routines and productivity trends.",
      appUrl: "https://tracker-pro.example.com",
      techStack: ["Next.js", "Node.js", "Prisma", "PostgreSQL"],
      images: [
        "https://images.unsplash.com/photo-1551288049-bebda4e38f71?q=80&w=1000&auto=format&fit=crop",
      ],
    },
  ];

  const [projects, setProjects] = useState<ProjectItem[]>(defaultProjects);

  const sortedProjects = useMemo(() => {
    return [...projects];
  }, [projects]);

  const loadProjectsData = useCallback(async () => {
    if (!targetUserId) {
      setIsLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("projects, project_likes_map, project_comments_map")
        .eq("user_id", targetUserId)
        .single();

      if (data && !error) {
        if (
          data.projects &&
          Array.isArray(data.projects) &&
          data.projects.length > 0
        ) {
          setProjects(data.projects);
        }
        if (data.project_likes_map) setLikesMap(data.project_likes_map);
        if (data.project_comments_map)
          setCommentsMap(data.project_comments_map);
      }
    } catch (e) {
      console.error("Failed to load project data from Supabase", e);
    } finally {
      setIsLoading(false);
    }
  }, [targetUserId]);

  useEffect(() => {
    loadProjectsData();

    const handleOpenEditor = () => setIsEditorOpen(true);
    window.addEventListener("open-projects-editor", handleOpenEditor);
    window.addEventListener("projects-updated", loadProjectsData);

    return () => {
      window.removeEventListener("open-projects-editor", handleOpenEditor);
      window.removeEventListener("projects-updated", loadProjectsData);
    };
  }, [loadProjectsData]);

  const triggerFloatingToast = (message: string) => {
    setFloatingNotification(message);
    setTimeout(() => {
      setFloatingNotification(null);
    }, 4000);
  };

  const handleInitiateLike = (projectId: string) => {
    const isCurrentlyLiked = !!sessionLikedMap[projectId];
    if (isCurrentlyLiked) {
      executeLike(projectId, "");
    } else {
      setPendingLikeProjectId(projectId);
    }
  };

  const executeLike = (projectId: string, visitorName: string) => {
    const isCurrentlyLiked = !!sessionLikedMap[projectId];
    const currentLikes = likesMap[projectId] || 0;

    const nextLikes = isCurrentlyLiked
      ? Math.max(0, currentLikes - 1)
      : currentLikes + 1;

    const updatedLikesMap = { ...likesMap, [projectId]: nextLikes };
    const updatedSessionMap = {
      ...sessionLikedMap,
      [projectId]: !isCurrentlyLiked,
    };

    setLikesMap(updatedLikesMap);
    setSessionLikedMap(updatedSessionMap);

    engage({
      userId: targetUserId,
      action: "like",
      collection: "project",
      itemId: projectId,
      delta: isCurrentlyLiked ? -1 : 1,
    }).then((r) => {
      if (r?.likes) setLikesMap(r.likes);
    });

    if (!isCurrentlyLiked) {
      const displayName = visitorName.trim() || "Someone";
      triggerFloatingToast(`${displayName} liked your project!`);
    }

    setPendingLikeProjectId(null);
    setVisitorNameInput("");
  };

  const handleAddComment = (projectId: string, e: React.FormEvent) => {
    e.preventDefault();
    if (!commentInput.trim()) return;

    const authorName = authorNameInput.trim() || "Visitor";
    const newComment: Comment = {
      id: Date.now().toString(),
      author: authorName,
      text: commentInput.trim(),
      timestamp: "Just now",
    };

    const projectComments = commentsMap[projectId] || [];
    const updatedComments = [newComment, ...projectComments];
    const updatedCommentsMap = { ...commentsMap, [projectId]: updatedComments };

    setCommentsMap(updatedCommentsMap);
    engage({
      userId: targetUserId,
      action: "comment",
      collection: "project",
      itemId: projectId,
      author: authorName,
      text: newComment.text,
    }).then((r) => {
      if (r?.comments) setCommentsMap(r.comments);
    });
    setCommentInput("");

    triggerFloatingToast(`${authorName} commented on your project!`);
  };

  const handleDeleteComment = (projectId: string, commentId: string) => {
    if (!isOwner) return;

    const projectComments = commentsMap[projectId] || [];
    const filteredComments = projectComments.filter((c) => c.id !== commentId);
    const updatedCommentsMap = {
      ...commentsMap,
      [projectId]: filteredComments,
    };

    setCommentsMap(updatedCommentsMap);
    engage({
      userId: targetUserId,
      action: "delete_comment",
      collection: "project",
      itemId: projectId,
      commentId,
    }).then((r) => {
      if (r?.comments) setCommentsMap(r.comments);
    });
  };

  const handleSelectImage = (projectId: string, index: number) => {
    setActiveImageIndexMap((prev) => ({
      ...prev,
      [projectId]: index,
    }));
  };

  const handleShare = async (project: ProjectItem) => {
    const shareUrl = project.appUrl?.startsWith("http")
      ? project.appUrl
      : typeof window !== "undefined"
        ? window.location.href
        : "";

    const shareData = {
      title: project.name,
      text: `Check out ${project.name}: ${project.description}`,
      url: shareUrl,
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (err) {
        console.log("Share cancelled or failed", err);
      }
    } else {
      navigator.clipboard.writeText(shareUrl);
      setCopiedShareId(project.id);
      setTimeout(() => setCopiedShareId(null), 2500);
    }
  };

  const activeLightboxProject = projects.find(
    (p) => p.id === lightboxState.projectId,
  );
  const activeLightboxImages = activeLightboxProject?.images || [];

  if (isLoading) {
    return <ProjectSkeleton />;
  }

  return (
    <>
      <main className="min-h-[calc(100vh-5rem)] pt-24 pb-12 flex flex-col items-center justify-center text-slate-900 dark:text-slate-100 transition-colors relative">
        {/* FLOATING NOTIFICATION TOAST */}
        {floatingNotification && (
          <div className="fixed top-20 left-4 right-4 sm:left-auto sm:right-6 z-[9999] flex items-center gap-3 px-4 sm:px-5 py-3 rounded-2xl bg-indigo-600 text-white shadow-2xl border border-indigo-400 animate-in slide-in-from-top-5 fade-in duration-300 pointer-events-none">
            <Heart size={18} className="fill-white animate-bounce" />
            <span className="text-xs sm:text-sm font-bold">
              {floatingNotification}
            </span>
          </div>
        )}

        {/* VISITOR NAME PROMPT MODAL ON LIKE */}
        {pendingLikeProjectId && (
          <div className="fixed inset-0 z-[300] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-slate-900 border border-slate-800 p-6 rounded-3xl w-full max-w-sm space-y-4 shadow-2xl text-white">
              <h3 className="text-lg font-bold">Leave Your Name (Optional)</h3>
              <p className="text-xs text-slate-400">
                Enter your name so the profile owner knows who liked their
                project!
              </p>
              <input
                type="text"
                placeholder="e.g. John Doe"
                value={visitorNameInput}
                onChange={(e) => setVisitorNameInput(e.target.value)}
                className="w-full p-3 border rounded-xl text-sm bg-slate-800 border-slate-700 text-white focus:outline-indigo-500"
                autoFocus
              />
              <div className="flex gap-2 pt-2">
                <button
                  onClick={() =>
                    executeLike(pendingLikeProjectId, visitorNameInput)
                  }
                  className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl transition cursor-pointer"
                >
                  Submit &amp; Like
                </button>
                <button
                  onClick={() => executeLike(pendingLikeProjectId, "Someone")}
                  className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs rounded-xl transition cursor-pointer"
                >
                  Skip
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="w-full max-w-6xl mx-auto space-y-10 flex flex-col items-center px-4 sm:px-0">
          <div className="w-full flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100">
                Featured Projects
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                Newest to oldest showcase
              </p>
            </div>
            <span className="shrink-0 whitespace-nowrap text-xs font-semibold px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              {sortedProjects.length} Projects
            </span>
          </div>

          <div className="w-full space-y-12 flex flex-col items-center">
            {sortedProjects.map((project) => {
              const projectLikes = likesMap[project.id] || 0;
              const isLiked = !!sessionLikedMap[project.id];
              const projectComments = commentsMap[project.id] || [];
              const isCommentBoxOpen = activeCommentProjectId === project.id;

              const images =
                project.images && project.images.length > 0
                  ? project.images
                  : [
                      "https://images.unsplash.com/photo-1551288049-bebda4e38f71?q=80&w=1000&auto=format&fit=crop",
                    ];

              const savedIdx = activeImageIndexMap[project.id] || 0;
              const activeImgIdx = savedIdx >= images.length ? 0 : savedIdx;
              const currentImg = images[activeImgIdx] || images[0];

              return (
                <div
                  key={project.id}
                  className="w-full max-w-6xl bg-sky-100/60 dark:bg-slate-900/60 border border-sky-200/60 dark:border-slate-800 rounded-3xl p-4 sm:p-8 md:p-10 shadow-2xl transition-colors space-y-6 flex flex-col justify-between sm:min-h-[520px] min-w-0"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <h2 className="text-2xl sm:text-4xl md:text-5xl font-extrabold text-slate-900 dark:text-white tracking-tight break-words min-w-0">
                      {project.name}
                    </h2>

                    <div>
                      {project.appUrl && (
                        <a
                          href={
                            project.appUrl.startsWith("http")
                              ? project.appUrl
                              : `https://${project.appUrl}`
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-white dark:bg-slate-100 hover:bg-slate-100 dark:hover:bg-white text-slate-900 font-bold text-xs transition shadow-md border border-slate-200 dark:border-slate-100"
                        >
                          <span>Visit Live</span>
                          <ExternalLink size={15} />
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div
                      onClick={() =>
                        setLightboxState({
                          isOpen: true,
                          projectId: project.id,
                          imageIndex: activeImgIdx,
                        })
                      }
                      className="relative w-full h-56 sm:h-80 md:h-96 rounded-2xl overflow-hidden bg-slate-950 border border-slate-200/50 dark:border-slate-800 shadow-inner group cursor-pointer"
                    >
                      <img
                        src={currentImg}
                        alt={project.name}
                        className="w-full h-full object-cover object-top hover:scale-102 transition duration-500"
                      />

                      <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition duration-300 flex items-center justify-center gap-2 text-white font-medium text-xs backdrop-blur-[2px]">
                        <Maximize2 size={18} />
                        <span>Click to view original size</span>
                      </div>
                    </div>

                    {images.length > 1 && (
                      <div className="flex items-center gap-3 overflow-x-auto pb-1 pt-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Images ({images.length}):
                        </span>
                        {images.map((img, idx) => (
                          <button
                            key={idx}
                            onClick={() => handleSelectImage(project.id, idx)}
                            className={`relative w-16 h-12 rounded-lg overflow-hidden border-2 transition cursor-pointer shrink-0 ${
                              activeImgIdx === idx
                                ? "border-sky-500 scale-105 shadow-md"
                                : "border-slate-300 dark:border-slate-700 opacity-60 hover:opacity-100"
                            }`}
                          >
                            <img
                              src={img}
                              alt={`Preview ${idx + 1}`}
                              className="w-full h-full object-cover"
                            />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-6 pt-2">
                    <div className="space-y-1">
                      <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">
                        ABOUT PROJECT
                      </h3>
                      <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed font-medium">
                        {project.description}
                      </p>
                    </div>

                    {project.techStack && project.techStack.length > 0 && (
                      <div className="space-y-2">
                        <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500 flex items-center gap-1.5">
                          <Code size={13} /> TECH STACK
                        </h3>
                        <div className="flex flex-wrap gap-2">
                          {project.techStack.map((tech, index) => (
                            <span
                              key={index}
                              className="px-4 py-1.5 rounded-xl bg-white/80 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 shadow-xs"
                            >
                              {tech}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Actions Bar */}
                    <div className="pt-4 border-t border-slate-300/40 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2 sm:gap-4">
                        <button
                          onClick={() => handleInitiateLike(project.id)}
                          className={`flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-xl transition shadow-xs cursor-pointer border text-xs font-bold ${
                            isLiked
                              ? "bg-rose-500 text-white border-rose-500"
                              : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-rose-500 hover:bg-rose-50 dark:hover:bg-slate-700"
                          }`}
                        >
                          <Heart
                            size={16}
                            className={isLiked ? "fill-white" : "fill-rose-500"}
                          />
                          <span>{projectLikes} Likes</span>
                        </button>

                        <button
                          onClick={() =>
                            setActiveCommentProjectId(
                              isCommentBoxOpen ? null : project.id,
                            )
                          }
                          className="flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-slate-700 text-xs font-bold transition cursor-pointer shadow-xs"
                        >
                          <MessageSquare size={16} />
                          <span>{projectComments.length} Comments</span>
                        </button>
                      </div>

                      <button
                        onClick={() => handleShare(project)}
                        className="flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-bold transition cursor-pointer shadow-md"
                      >
                        {copiedShareId === project.id ? (
                          <>
                            <Check
                              size={15}
                              className="text-emerald-400 dark:text-emerald-600"
                            />
                            <span>Link Copied!</span>
                          </>
                        ) : (
                          <>
                            <Share2 size={15} />
                            <span>Share</span>
                          </>
                        )}
                      </button>
                    </div>

                    {isCommentBoxOpen && (
                      <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4 animate-in fade-in duration-200">
                        <div className="flex justify-between items-center">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Viewer Comments ({projectComments.length})
                          </h4>
                          <button
                            onClick={() => setActiveCommentProjectId(null)}
                            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                          >
                            <X size={16} />
                          </button>
                        </div>

                        <form
                          onSubmit={(e) => handleAddComment(project.id, e)}
                          className="space-y-2 bg-white/70 dark:bg-slate-800/50 p-4 rounded-2xl border border-slate-200 dark:border-slate-700/60"
                        >
                          <input
                            type="text"
                            placeholder="Your Name (optional)"
                            value={authorNameInput}
                            onChange={(e) => setAuthorNameInput(e.target.value)}
                            className="w-full p-2 border rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border-slate-300 dark:border-slate-700 focus:outline-indigo-600"
                          />
                          <div className="flex gap-2">
                            <input
                              type="text"
                              placeholder="Write a comment..."
                              value={commentInput}
                              onChange={(e) => setCommentInput(e.target.value)}
                              className="flex-1 min-w-0 p-2.5 border rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border-slate-300 dark:border-slate-700 focus:outline-indigo-600"
                            />
                            <button
                              type="submit"
                              className="flex items-center gap-1.5 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs rounded-xl transition cursor-pointer"
                            >
                              <Send size={13} />
                              <span>Post</span>
                            </button>
                          </div>
                        </form>

                        <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                          {projectComments.length > 0 ? (
                            projectComments.map((comment) => (
                              <div
                                key={comment.id}
                                className="p-3 bg-white/80 dark:bg-slate-800/80 rounded-xl border border-slate-200/60 dark:border-slate-700/60 text-xs space-y-1 relative group"
                              >
                                <div className="flex justify-between items-center pr-6">
                                  <span className="font-bold text-indigo-600 dark:text-indigo-400">
                                    {comment.author}
                                  </span>
                                  <span className="text-[10px] text-slate-400">
                                    {comment.timestamp}
                                  </span>
                                </div>
                                <p className="text-slate-700 dark:text-slate-300">
                                  {comment.text}
                                </p>

                                {isOwner && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleDeleteComment(
                                        project.id,
                                        comment.id,
                                      )
                                    }
                                    className="absolute top-3 right-3 text-slate-400 hover:text-rose-500 transition cursor-pointer"
                                    title="Delete Comment"
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                )}
                              </div>
                            ))
                          ) : (
                            <p className="text-xs text-slate-400 italic text-center py-2">
                              No comments yet. Be the first to share your
                              thoughts!
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* LIGHTBOX */}
        {lightboxState.isOpen && activeLightboxProject && (
          <div
            onClick={() =>
              setLightboxState({
                isOpen: false,
                projectId: null,
                imageIndex: 0,
              })
            }
            className="fixed inset-0 z-[200] bg-black/95 backdrop-blur-md flex flex-col justify-between p-4 sm:p-6 animate-in fade-in duration-200 select-none overflow-hidden"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full flex justify-between items-center bg-slate-900/90 border border-slate-800 px-5 py-3 rounded-2xl text-white max-w-6xl mx-auto shadow-2xl shrink-0"
            >
              <div>
                <h3 className="text-sm sm:text-base font-bold leading-tight">
                  {activeLightboxProject.name}
                </h3>
                <p className="text-[11px] text-slate-400">
                  Original Size View ({lightboxState.imageIndex + 1} of{" "}
                  {activeLightboxImages.length})
                </p>
              </div>
              <button
                onClick={() =>
                  setLightboxState({
                    isOpen: false,
                    projectId: null,
                    imageIndex: 0,
                  })
                }
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <div
              onClick={(e) => e.stopPropagation()}
              className="relative flex-1 w-full max-w-6xl mx-auto my-3 flex items-center justify-center overflow-hidden"
            >
              {activeLightboxImages.length > 1 && (
                <button
                  onClick={() =>
                    setLightboxState((prev) => ({
                      ...prev,
                      imageIndex:
                        (prev.imageIndex - 1 + activeLightboxImages.length) %
                        activeLightboxImages.length,
                    }))
                  }
                  className="absolute left-2 sm:left-4 z-30 p-3 rounded-full bg-black/70 hover:bg-black text-white border border-white/20 transition cursor-pointer shadow-xl"
                >
                  <ChevronLeft size={24} />
                </button>
              )}

              <img
                src={activeLightboxImages[lightboxState.imageIndex]}
                alt={activeLightboxProject.name}
                className="max-w-full max-h-full object-contain rounded-xl shadow-2xl border border-slate-800"
              />

              {activeLightboxImages.length > 1 && (
                <button
                  onClick={() =>
                    setLightboxState((prev) => ({
                      ...prev,
                      imageIndex:
                        (prev.imageIndex + 1) % activeLightboxImages.length,
                    }))
                  }
                  className="absolute right-2 sm:right-4 z-30 p-3 rounded-full bg-black/70 hover:bg-black text-white border border-white/20 transition cursor-pointer shadow-xl"
                >
                  <ChevronRight size={24} />
                </button>
              )}
            </div>

            {activeLightboxImages.length > 1 && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full flex justify-center shrink-0"
              >
                <div className="flex items-center gap-2.5 p-2 bg-slate-900/90 border border-slate-800 rounded-2xl shadow-2xl max-w-full overflow-x-auto">
                  {activeLightboxImages.map((img, idx) => (
                    <button
                      key={idx}
                      onClick={() =>
                        setLightboxState((prev) => ({
                          ...prev,
                          imageIndex: idx,
                        }))
                      }
                      className={`w-14 h-10 rounded-xl overflow-hidden border-2 transition cursor-pointer shrink-0 ${
                        lightboxState.imageIndex === idx
                          ? "border-sky-400 scale-105 shadow-md"
                          : "border-transparent opacity-40 hover:opacity-100"
                      }`}
                    >
                      <img
                        src={img}
                        alt="Thumb"
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <AppShowcaseEditorModal
          isOpen={isEditorOpen}
          onClose={() => setIsEditorOpen(false)}
          projects={projects}
          setProjects={setProjects}
        />
      </main>
    </>
  );
}

export default function ProjectsPage() {
  return (
    <Suspense fallback={<ProjectSkeleton />}>
      <ProjectsContent />
    </Suspense>
  );
}
