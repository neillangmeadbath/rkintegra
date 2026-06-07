import { useGetMe } from "@workspace/api-client-react";

export function useCurrentUser() {
  const { data: user, isLoading, error } = useGetMe();
  return { user, isLoading, error, role: user?.role ?? "traveler" };
}
