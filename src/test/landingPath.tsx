import { useLocation } from "react-router-dom";

export function Path() {
  const { pathname } = useLocation();
  return <output aria-label="current path">{pathname}</output>;
}
