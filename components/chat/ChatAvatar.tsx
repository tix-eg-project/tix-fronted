"use client";
import type { ChatPerson } from "@/utils/Types/chat";

/** A customer's photo, or the first letter of their name on a grey disc. */
export default function ChatAvatar({ person, size = 40 }: { person: ChatPerson | null; size?: number }) {
  const letter = (person?.name || person?.username || "?").trim().charAt(0).toUpperCase();
  const style = { width: size, height: size, fontSize: Math.round(size * 0.42) };

  if (person?.image_url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={person.image_url}
        alt={person.name}
        style={style}
        className="rounded-full object-cover shrink-0 bg-gray-100"
      />
    );
  }

  return (
    <span
      style={style}
      className="rounded-full shrink-0 bg-gray-200 text-gray-700 font-bold flex items-center justify-center"
      aria-hidden
    >
      {letter}
    </span>
  );
}
