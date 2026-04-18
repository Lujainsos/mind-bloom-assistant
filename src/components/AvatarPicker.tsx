import { AVATARS, AvatarKey } from "@/lib/avatars";
import { Check } from "lucide-react";

type Props = {
  value: string | null;
  onChange: (key: AvatarKey) => void;
  size?: "sm" | "md";
};

const AvatarPicker = ({ value, onChange, size = "md" }: Props) => {
  const dim = size === "sm" ? "h-12 w-12" : "h-16 w-16";
  return (
    <div className="grid grid-cols-4 gap-3">
      {AVATARS.map((a) => {
        const selected = value === a.key;
        return (
          <button
            key={a.key}
            type="button"
            onClick={() => onChange(a.key)}
            className={`relative ${dim} rounded-full overflow-hidden border-2 transition-all ${
              selected
                ? "border-primary ring-2 ring-primary/40 scale-105"
                : "border-border hover:border-primary/50"
            }`}
            title={a.label}
            aria-label={`Choose ${a.label} avatar`}
          >
            <img src={a.src} alt={a.label} className="h-full w-full object-cover" />
            {selected && (
              <span className="absolute inset-0 bg-primary/20 flex items-center justify-center">
                <Check className="h-5 w-5 text-primary-foreground drop-shadow" />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};

export default AvatarPicker;
