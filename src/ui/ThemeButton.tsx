import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "../lib/theme";

const LABEL = { system: "System theme", light: "Light theme", dark: "Dark theme" };

export default function ThemeButton() {
  const { preference, cycle } = useTheme();
  const Icon = preference === "light" ? Sun : preference === "dark" ? Moon : Monitor;
  return (
    <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={cycle} aria-label={`${LABEL[preference]}. Change theme`} title={LABEL[preference]}>
      <Icon className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}
