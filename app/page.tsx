"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useUser } from "@clerk/nextjs";
import {
  Heart,
  UserPlus,
  UserCheck,
  Users,
  HeartHandshake,
  Check,
  Share2,
  GraduationCap,
  Sparkles,
} from "lucide-react";
import { Great_Vibes } from "next/font/google";
import { useProfile } from "@/components/ProfileProvider";
import { supabase } from "@/lib/supabaseClient";
import HomeSkeleton from "@/components/Loading/HomeSkeleton";

export const dynamic = "force-dynamic";

const signatureFont = Great_Vibes({
  weight: "400",
  subsets: ["latin"],
  display: "swap",
});

const DEFAULT_AVATAR =
  "https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=1000&auto=format&fit=crop";

function HomeContent() {
  const profileContext = useProfile();
  const { user } = useUser();
  const searchParams = useSearchParams();

  const searchedUserFromUrl = searchParams.get("user");
  const viewUserId = searchParams.get("viewUser");
  const targetUserId = viewUserId || user?.id;

  const [isLoading, setIsLoading] = useState(true);

  // Engagement & Link States
  const [copiedLink, setCopiedLink] = useState(false);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followerCount, setFollowerCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [likeCount, setLikeCount] = useState(0);
  const [hasLiked, setHasLiked] = useState(false);

  // Floating Notification Toast State
  const [floatingNotification, setFloatingNotification] = useState<
    string | null
  >(null);

  // Visitor Name Prompt Modals
  const [isFollowModalOpen, setIsFollowModalOpen] = useState(false);
  const [isLikeModalOpen, setIsLikeModalOpen] = useState(false);
  const [visitorNameInput, setVisitorNameInput] = useState("");

  // CGPA State & Animation
  const [totalCgpa, setTotalCgpa] = useState("8.85");
  const [semesters, setSemesters] = useState<
    Array<{ label: string; score: string }>
  >([
    { label: "Sem 1", score: "8.60" },
    { label: "Sem 2", score: "8.80" },
    { label: "Sem 3", score: "9.10" },
  ]);
  const [currentSemIndex, setCurrentSemIndex] = useState(0);

  // 2.5s interval is the natural reading pace for animated metrics
  useEffect(() => {
    if (semesters.length <= 1) return;

    const interval = setInterval(() => {
      setCurrentSemIndex((prev) => (prev + 1) % semesters.length);
    }, 2500);

    return () => clearInterval(interval);
  }, [semesters]);

  // Fetch Profile & Stats from Supabase cleanly
  const fetchPageProfile = useCallback(async () => {
    if (!targetUserId) {
      setIsLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from("profiles")
        .select(
          "name, role, bio, signature, profile_img, follower_count, following_count, like_count, total_cgpa, semester_grades",
        )
        .eq("user_id", targetUserId)
        .single();

      if (data && !error) {
        if (data.name && profileContext?.setName)
          profileContext.setName(data.name);
        if (data.role && profileContext?.setRole)
          profileContext.setRole(data.role);
        if (data.bio && profileContext?.setBio) profileContext.setBio(data.bio);
        if (data.signature && profileContext?.setSignature)
          profileContext.setSignature(data.signature);
        if (data.profile_img && profileContext?.setProfileImg)
          profileContext.setProfileImg(data.profile_img);

        if (typeof data.follower_count === "number")
          setFollowerCount(data.follower_count);
        if (typeof data.following_count === "number")
          setFollowingCount(data.following_count);
        if (typeof data.like_count === "number") setLikeCount(data.like_count);

        if (data.total_cgpa) setTotalCgpa(data.total_cgpa);
        if (
          data.semester_grades &&
          Array.isArray(data.semester_grades) &&
          data.semester_grades.length > 0
        ) {
          setSemesters(data.semester_grades);
          setCurrentSemIndex(0);
        }
      }
    } catch (e) {
      console.error("Failed to load profile from database", e);
    } finally {
      setIsLoading(false);
    }
  }, [targetUserId, profileContext]);

  useEffect(() => {
    fetchPageProfile();

    const handleProfileUpdate = () => {
      fetchPageProfile();
    };

    window.addEventListener("profile-updated", handleProfileUpdate);
    return () =>
      window.removeEventListener("profile-updated", handleProfileUpdate);
  }, [fetchPageProfile]);

  const triggerFloatingToast = (message: string) => {
    setFloatingNotification(message);
    setTimeout(() => {
      setFloatingNotification(null);
    }, 4000);
  };

  const handleInitiateFollow = () => {
    if (isFollowing) {
      executeFollow("");
    } else {
      setIsFollowModalOpen(true);
    }
  };

  const executeFollow = async (visitorName: string) => {
    if (!targetUserId) return;

    const nextIsFollowing = !isFollowing;
    const nextFollowerCount = nextIsFollowing
      ? followerCount + 1
      : Math.max(0, followerCount - 1);

    setIsFollowing(nextIsFollowing);
    setFollowerCount(nextFollowerCount);
    setIsFollowModalOpen(false);
    setVisitorNameInput("");

    if (nextIsFollowing) {
      const displayName = visitorName.trim() || "Someone";
      triggerFloatingToast(`${displayName} followed your profile!`);
    }

    try {
      await supabase
        .from("profiles")
        .update({
          follower_count: nextFollowerCount,
          updated_at: new Date().toISOString(),
        })
        .eq("user_id", targetUserId);
    } catch (err) {
      console.error("Follow sync error:", err);
    }
  };

  const handleInitiateLike = () => {
    if (hasLiked) {
      executeLike("");
    } else {
      setIsLikeModalOpen(true);
    }
  };

  const executeLike = async (visitorName: string) => {
    if (!targetUserId) return;

    const nextHasLiked = !hasLiked;
    const nextLikeCount = nextHasLiked
      ? likeCount + 1
      : Math.max(0, likeCount - 1);

    setHasLiked(nextHasLiked);
    setLikeCount(nextLikeCount);
    setIsLikeModalOpen(false);
    setVisitorNameInput("");

    if (nextHasLiked) {
      const displayName = visitorName.trim() || "Someone";
      triggerFloatingToast(`${displayName} liked your profile!`);
    }

    try {
      await supabase
        .from("profiles")
        .update({
          like_count: nextLikeCount,
          updated_at: new Date().toISOString(),
        })
        .eq("user_id", targetUserId);
    } catch (err) {
      console.error("Profile like sync error:", err);
    }
  };

  const handleCopyShareLink = () => {
    if (typeof window !== "undefined") {
      const currentHost = window.location.origin;
      const targetId = user?.id || viewUserId;
      const shareableLink = targetId
        ? `${currentHost}/?viewUser=${targetId}`
        : currentHost;

      navigator.clipboard.writeText(shareableLink);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const activeUserQuery = searchedUserFromUrl;
  const fallbackName = user?.fullName || "Portfolio Owner";
  const fallbackSignature = user?.firstName || "Signature";
  const fallbackImage = user?.imageUrl || DEFAULT_AVATAR;

  const activeName = activeUserQuery
    ? activeUserQuery
    : profileContext?.name || fallbackName;

  const activeSignature = activeUserQuery
    ? activeUserQuery
    : profileContext?.signature || fallbackSignature;

  const activeProfileImg = profileContext?.profileImg || fallbackImage;

  const isViewingGuest = Boolean(
    activeUserQuery || (viewUserId && viewUserId !== user?.id),
  );

  return (
    <>
      {isLoading && <HomeSkeleton />}

      {/* FLOATING NOTIFICATION TOAST */}
      {floatingNotification && (
        <div className="fixed top-20 left-4 right-4 sm:left-auto sm:right-6 z-[9999] flex items-center gap-3 px-4 sm:px-5 py-3 rounded-2xl bg-indigo-600 text-white shadow-2xl border border-indigo-400 animate-in slide-in-from-top-5 fade-in duration-300 pointer-events-none">
          <Heart size={18} className="fill-white animate-bounce" />
          <span className="text-xs sm:text-sm font-bold">
            {floatingNotification}
          </span>
        </div>
      )}

      {/* FOLLOW VISITOR NAME PROMPT MODAL */}
      {isFollowModalOpen && (
        <div className="fixed inset-0 z-[300] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 p-6 rounded-3xl w-full max-w-sm space-y-4 shadow-2xl text-white">
            <h3 className="text-lg font-bold">Leave Your Name (Optional)</h3>
            <p className="text-xs text-slate-400">
              Enter your name so the profile owner knows who followed them!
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
                onClick={() => executeFollow(visitorNameInput)}
                className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl transition cursor-pointer"
              >
                Submit &amp; Follow
              </button>
              <button
                onClick={() => executeFollow("Someone")}
                className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs rounded-xl transition cursor-pointer"
              >
                Skip
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LIKE VISITOR NAME PROMPT MODAL */}
      {isLikeModalOpen && (
        <div className="fixed inset-0 z-[300] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 p-6 rounded-3xl w-full max-w-sm space-y-4 shadow-2xl text-white">
            <h3 className="text-lg font-bold">Leave Your Name (Optional)</h3>
            <p className="text-xs text-slate-400">
              Enter your name so the profile owner knows who liked their
              profile!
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
                onClick={() => executeLike(visitorNameInput)}
                className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl transition cursor-pointer"
              >
                Submit &amp; Like
              </button>
              <button
                onClick={() => executeLike("Someone")}
                className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs rounded-xl transition cursor-pointer"
              >
                Skip
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="min-h-[calc(100vh-5rem)] pt-24 pb-12 flex items-center justify-center text-slate-900 dark:text-slate-100 transition-colors px-3 sm:px-4">
        <div className="w-full max-w-6xl mx-auto bg-sky-100/60 dark:bg-slate-900/60 border border-sky-200/60 dark:border-slate-800 rounded-3xl overflow-hidden shadow-2xl transition-colors">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch min-h-[520px]">
            {/* LEFT COLUMN */}
            <div className="lg:col-span-7 p-5 sm:p-8 md:p-12 flex flex-col justify-between space-y-8 min-w-0">
              <div className="space-y-6">
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <p className="text-xl sm:text-2xl font-medium text-slate-600 dark:text-slate-400">
                      Hi, I&apos;m
                    </p>

                    {!isViewingGuest && (
                      <button
                        onClick={handleCopyShareLink}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer shadow-xs"
                        title="Copy Direct Link"
                      >
                        {copiedLink ? (
                          <>
                            <Check size={14} className="text-emerald-500" />
                            <span className="text-emerald-500">
                              Link Copied!
                            </span>
                          </>
                        ) : (
                          <>
                            <Share2 size={14} />
                            <span>Share Link</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  <h1 className="text-4xl min-[400px]:text-5xl sm:text-6xl md:text-7xl font-extrabold capitalize text-slate-900 dark:text-white tracking-tight break-words">
                    {activeName}
                  </h1>

                  {/* DOMAIN / ROLE */}
                  <h2 className="text-xl sm:text-3xl font-light text-slate-600 dark:text-slate-300 pt-2 break-words">
                    {profileContext?.role ||
                      "Developer & Designer crafting modern digital experiences."}
                  </h2>

                  {/* SOLID HORIZONTAL DIVIDER BAR BELOW DOMAIN */}
                  <div className="w-full h-[2.5px] bg-slate-400/40 dark:bg-slate-700 my-4 rounded-full" />

                  {/* CGPA METRICS ROW */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-white/80 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 shadow-sm backdrop-blur-xs">
                    {/* Left: Overall Total CGPA */}
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="p-2 rounded-xl shrink-0 bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-200/40 dark:border-sky-500/20">
                        <GraduationCap size={20} />
                      </div>
                      <div>
                        <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400 dark:text-slate-500 block leading-tight">
                          Cumulative CGPA
                        </span>
                        <div className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-baseline gap-1">
                          <span>{totalCgpa}</span>
                          <span className="text-xs font-semibold text-slate-400">
                            / 10.0
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Right: Semester Animated Carousel */}
                    {semesters.length > 0 && (
                      <div className="flex flex-wrap items-center justify-between sm:flex-col sm:flex-nowrap sm:items-end gap-x-3 gap-y-1 sm:gap-0 w-full sm:w-auto pt-3 sm:pt-0 border-t border-slate-200/70 dark:border-slate-700/70 sm:border-0">
                        <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400 dark:text-slate-500 flex items-center gap-1 leading-tight whitespace-nowrap">
                          <Sparkles
                            size={11}
                            className="text-amber-500 animate-pulse"
                          />
                          Academic Track
                        </span>

                        <div className="h-7 overflow-hidden flex items-center sm:mt-0.5">
                          <div
                            key={currentSemIndex}
                            className="flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 duration-500 fill-mode-both"
                          >
                            <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200/50 dark:border-indigo-800/50">
                              {semesters[currentSemIndex]?.label}
                            </span>
                            <span className="text-base font-black text-indigo-600 dark:text-indigo-400">
                              {semesters[currentSemIndex]?.score}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-300/40 dark:border-slate-800 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">
                    About Myself
                  </h3>
                  <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed max-w-xl">
                    {profileContext?.bio ||
                      "Welcome to my personal portfolio space. Explore my work, skills, and experience!"}
                  </p>
                </div>
              </div>

              {/* STATS & ENGAGEMENT */}
              <div className="pt-6 border-t border-slate-300/40 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-3 sm:gap-6">
                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-xl bg-white/80 dark:bg-slate-800 text-sky-600 dark:text-sky-400">
                      <Users size={18} />
                    </div>
                    <div>
                      <span className="text-base font-extrabold block leading-none">
                        {followerCount}
                      </span>
                      <span className="text-[10px] text-slate-500 uppercase tracking-wider">
                        Followers
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-xl bg-white/80 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400">
                      <HeartHandshake size={18} />
                    </div>
                    <div>
                      <span className="text-base font-extrabold block leading-none">
                        {followingCount}
                      </span>
                      <span className="text-[10px] text-slate-500 uppercase tracking-wider">
                        Following
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-xl bg-white/80 dark:bg-slate-800 text-rose-500">
                      <Heart
                        size={18}
                        className={hasLiked ? "fill-rose-500" : ""}
                      />
                    </div>
                    <div>
                      <span className="text-base font-extrabold block leading-none">
                        {likeCount}
                      </span>
                      <span className="text-[10px] text-slate-500 uppercase tracking-wider">
                        Likes
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={handleInitiateFollow}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition shadow-md cursor-pointer ${
                      isFollowing
                        ? "bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                        : "bg-sky-600 hover:bg-sky-500 text-white"
                    }`}
                  >
                    {isFollowing ? (
                      <UserCheck size={14} />
                    ) : (
                      <UserPlus size={14} />
                    )}
                    <span>{isFollowing ? "Following" : "Follow"}</span>
                  </button>

                  <button
                    onClick={handleInitiateLike}
                    className={`p-2 rounded-xl transition shadow-md border cursor-pointer ${
                      hasLiked
                        ? "bg-rose-500 text-white border-rose-500"
                        : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-rose-500"
                    }`}
                  >
                    <Heart
                      size={16}
                      className={hasLiked ? "fill-white" : "fill-rose-500"}
                    />
                  </button>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN */}
            <div className="lg:col-span-5 relative bg-sky-200/50 dark:bg-slate-800/50 flex items-center justify-center min-h-[380px] lg:min-h-full overflow-hidden">
              <img
                src={activeProfileImg}
                alt={activeName}
                className="w-full h-full object-cover object-center max-h-[550px] lg:max-h-full transition duration-500"
              />
              <div className="absolute bottom-4 right-4 bg-black/40 backdrop-blur-md px-5 py-2 rounded-2xl border border-white/20 text-right text-white shadow-xl pointer-events-none">
                <span className="text-[9px] uppercase tracking-widest text-slate-300 block leading-tight">
                  Verified Signature
                </span>
                <p
                  className={`text-3xl font-normal drop-shadow-md select-none capitalize ${signatureFont.className}`}
                >
                  {activeSignature}
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <HomeContent />
    </Suspense>
  );
}
