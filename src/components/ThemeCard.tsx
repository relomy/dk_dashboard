import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { useTheme } from "../hooks/useTheme";
import { THEMES, isThemeId } from "../lib/theme";

/** The Settings card for choosing the app's theme from the registry. */
export function ThemeCard() {
  const { themeId, selectTheme } = useTheme();

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>
          <h2>Appearance</h2>
        </CardTitle>
        <CardDescription className="text-xs">
          Saved in this browser.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-1.5">
        <Label htmlFor="theme">Theme</Label>
        <NativeSelect
          id="theme"
          value={themeId}
          onChange={(event) => {
            if (isThemeId(event.target.value)) selectTheme(event.target.value);
          }}
        >
          {THEMES.map((theme) => (
            <option key={theme.id} value={theme.id}>
              {theme.label}
            </option>
          ))}
        </NativeSelect>
      </CardContent>
    </Card>
  );
}
