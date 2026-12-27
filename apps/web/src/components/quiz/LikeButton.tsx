import { useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/auth-fetch";
import { publicCount } from "@/lib/public-count";
import Icon from "@/components/ui/Icon";
import { number, say, to } from "@/lib/say";

interface LikeButtonProps {
  quizId: string;
  initialLikes: number;
  initialLiked?: boolean;
}

export default function LikeButton({ quizId, initialLikes, initialLiked = false }: LikeButtonProps) {
  const [liked, setLiked] = useState(initialLiked);
  const [likes, setLikes] = useState(initialLikes);
  const [loading, setLoading] = useState(false);
  // Whether this person already liked the quiz. It can take as long as Clerk does.
  const saved = useRef(Promise.resolve(initialLiked));

  useEffect(() => {
    let cancelled = false;

    // Signed-out visitors skip the request entirely (auth: "required"): the
    // count still renders and there is no like state to read.
    saved.current = apiFetch<{ liked: boolean }>(`/quizzes/${quizId}/like`, { auth: "required" }).then((res) => {
      const alreadyLiked = res.data?.liked ?? initialLiked;
      if (!cancelled) setLiked(alreadyLiked);
      return alreadyLiked;
    });

    return () => {
      cancelled = true;
    };
  }, [quizId, initialLiked]);

  async function toggleLike() {
    if (loading) return;
    setLoading(true);

    // They pressed an empty heart before their like had loaded: it is there now, and pressing again removes it.
    if ((await saved.current) !== liked) {
      setLoading(false);
      return;
    }

    const res = await apiFetch(`/quizzes/${quizId}/like`, { method: liked ? "DELETE" : "POST", auth: "required" });

    if (res.unauthenticated) {
      const currentPath = window.location.pathname + window.location.search + window.location.hash;
      window.location.href = to(`/login?redirect=${encodeURIComponent(currentPath)}`);
      return;
    }

    if (!res.error) {
      saved.current = Promise.resolve(!liked);
      setLiked(!liked);
      setLikes((prev) => (liked ? prev - 1 : prev + 1));
    }

    setLoading(false);
  }

  // Below the public threshold the count is hidden, and the word stands in its place.
  const count = publicCount(likes);

  return (
    <button
      type="button"
      onClick={toggleLike}
      disabled={loading}
      aria-pressed={liked}
      aria-label={liked ? say("Remover curtida") : say("Curtir")}
      className={`act ${liked ? "text-[var(--color-like)]" : ""}`}
    >
      <Icon name="heart" filled={liked} className={`h-6 w-6 ${liked ? "like-pop" : ""} ${loading ? "opacity-50" : ""}`} />
      {count !== null ? number(count) : liked ? say("Curtido") : say("Curtir")}
    </button>
  );
}
