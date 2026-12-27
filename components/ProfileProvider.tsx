"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import CommandCenter from "@/components/CommandCenter";
import CinematicIntro from "@/components/CinematicIntro";
import { useUser } from "@clerk/nextjs";
import { supabase } from "@/lib/supabaseClient";

const DEFAULT_AVATAR =
  "https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=1000&auto=format&fit=crop";

export interface ProfileContextType {
  name: string;
  setName: (val: string) => void;
  role: string;
  setRole: (val: string) => void;
  bio: string;
  setBio: (val: string) => void;
  profileImg: string;
  setProfileImg: (val: string) => void;
  signature: string;
  setSignature: (val: string) => void;
}

const defaultProfile: ProfileContextType = {
  name: "Portfolio Owner",
  setName: () => {},
  role: "Designer & Developer",
  setRole: () => {},
  bio: "Designer & Developer crafting modern digital experiences.",
  setBio: () => {},
  profileImg: DEFAULT_AVATAR,
  setProfileImg: () => {},
  signature: "Signature",
  setSignature: () => {},
};

const ProfileContext = createContext<ProfileContextType>(defaultProfile);

export function useProfile() {
  return useContext(ProfileContext);
}

// Internal component to safely consume Clerk hook *after* provider mounts
function ProfileSync({
  setName,
  setRole,
  setBio,
  setProfileImg,
  setSignature,
}: {
  setName: (val: string) => void;
  setRole: (val: string) => void;
  setBio: (val: string) => void;
  setProfileImg: (val: string) => void;
  setSignature: (val: string) => void;
}) {
  const { user, isSignedIn } = useUser();
  const userId = user?.id;

  const loadProfileFromSupabase = useCallback(async () => {
    if (!isSignedIn || !userId) return;

    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("name, role, bio, profile_img, signature")
        .eq("user_id", userId)
        .single();

      if (data && !error) {
        if (data.name) setName(data.name);
        else if (user?.fullName) setName(user.fullName);

        if (data.role) setRole(data.role);
        if (data.bio) setBio(data.bio);

        if (data.profile_img) setProfileImg(data.profile_img);
        else if (user?.imageUrl) setProfileImg(user.imageUrl);

        if (data.signature) setSignature(data.signature);
        else if (user?.firstName) setSignature(user.firstName);
      } else {
        if (user?.fullName) setName(user.fullName);
        if (user?.firstName) setSignature(user.firstName);
        if (user?.imageUrl) setProfileImg(user.imageUrl);
      }
    } catch (e) {
      console.error("Failed to fetch layout profile context from Supabase", e);
    }
  }, [
    isSignedIn,
    userId,
    user?.fullName,
    user?.firstName,
    user?.imageUrl,
    setName,
    setRole,
    setBio,
    setProfileImg,
    setSignature,
  ]);

  useEffect(() => {
    loadProfileFromSupabase();

    window.addEventListener("profile-updated", loadProfileFromSupabase);
    return () =>
      window.removeEventListener("profile-updated", loadProfileFromSupabase);
  }, [loadProfileFromSupabase]);

  return null;
}

export default function ProfileProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [name, setName] = useState("Portfolio Owner");
  const [role, setRole] = useState("Designer & Developer");
  const [bio, setBio] = useState(
    "I'm a passionate designer and developer creating modern digital experiences.",
  );
  const [profileImg, setProfileImg] = useState(DEFAULT_AVATAR);
  const [signature, setSignature] = useState("Signature");

  return (
    <ProfileContext.Provider
      value={{
        name,
        setName,
        role,
        setRole,
        bio,
        setBio,
        profileImg,
        setProfileImg,
        signature,
        setSignature,
      }}
    >
      <ProfileSync
        setName={setName}
        setRole={setRole}
        setBio={setBio}
        setProfileImg={setProfileImg}
        setSignature={setSignature}
      />
      <Navbar />
      <div className="max-w-7xl mx-auto px-6 flex-1 w-full">{children}</div>
      <Footer />
      <CommandCenter />
      <CinematicIntro />
    </ProfileContext.Provider>
  );
}
