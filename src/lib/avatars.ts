import avocado from "@/assets/avatar-avocado.jpg";
import strawberry from "@/assets/avatar-strawberry.jpg";
import peach from "@/assets/avatar-peach.jpg";
import lemon from "@/assets/avatar-lemon.jpg";
import dog from "@/assets/avatar-dog.jpg";
import cat from "@/assets/avatar-cat.png";
import woman from "@/assets/avatar-woman.png";
import man from "@/assets/avatar-man.png";

export type AvatarKey =
  | "avocado" | "strawberry" | "peach" | "lemon"
  | "dog" | "cat" | "woman" | "man";

export const AVATARS: { key: AvatarKey; label: string; src: string }[] = [
  { key: "woman", label: "Woman", src: woman },
  { key: "man", label: "Man", src: man },
  { key: "cat", label: "Calm Cat", src: cat },
  { key: "dog", label: "Friendly Dog", src: dog },
  { key: "avocado", label: "Avocado", src: avocado },
  { key: "strawberry", label: "Strawberry", src: strawberry },
  { key: "peach", label: "Peach", src: peach },
  { key: "lemon", label: "Lemon", src: lemon },
];

export const getAvatarSrc = (key: string | null | undefined): string | null => {
  if (!key) return null;
  return AVATARS.find((a) => a.key === key)?.src ?? null;
};
