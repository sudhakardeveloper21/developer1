export function workspaceBase() {
  return window.location.pathname.startsWith("/employee") ? "/employee" : "/admin";
}
