import { User } from "lucide-react";
import { getAvatarSrc } from "@/lib/avatars";
import { cn } from "@/lib/utils";

type Props = {
  avatarKey?: string | null;
  className?: string;
  iconClassName?: string;
};

const UserAvatar = ({ avatarKey, className, iconClassName }: Props) => {
  const src = getAvatarSrc(avatarKey);
  if (src) {
    return (
      <span className={cn("inline-block rounded-full overflow-hidden bg-muted", className)}>
        <img src={src} alt="Your avatar" className="h-full w-full object-cover" />
      </span>
    );
  }
  return (
    <span className={cn("inline-flex items-center justify-center rounded-full bg-primary/10", className)}>
      <User className={cn("text-primary", iconClassName)} />
    </span>
  );
};

export default UserAvatar;
