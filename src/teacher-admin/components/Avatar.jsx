import { useState } from "react";
import { UserRound } from "lucide-react";

/**
 * Google profile picture with a safe fallback (first letter, or a generic icon)
 * when there is no picture or it fails to load.
 * Put it inside a container that is already round (.profile-avatar,
 * .large-avatar, .ta-avatar). Use key={src} so a new picture is tried again.
 */
export default function Avatar({ src, name, iconSize = 20 }) {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return <img src={src} alt="" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
  }
  const initial = String(name || "").trim().charAt(0).toUpperCase();
  return initial ? <strong>{initial}</strong> : <UserRound size={iconSize} />;
}
