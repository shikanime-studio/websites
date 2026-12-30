import avatarHappy from "../../assets/avatar-happy.webp";
import avatar from "../../assets/avatar.webp";
import { useWords } from "../../i18n/messages";

/** It smiles when it is pressed, also before the page's scripts have run. */
export function Face() {
  const words = useWords();
  return (
    <label className="relative shrink-0 cursor-pointer border border-(--studio-hairline) outline-offset-2 outline-(--studio-signal-ink) has-focus-visible:outline-2">
      <input
        aria-label={words.smile}
        className="peer sr-only"
        type="checkbox"
      />
      <img alt="" height="112" src={avatar} width="112" />
      <img
        alt=""
        className="absolute inset-0 opacity-0 transition-opacity duration-(--studio-motion-change) ease-(--studio-motion-ease) peer-checked:opacity-100"
        height="112"
        src={avatarHappy}
        width="112"
      />
    </label>
  );
}
