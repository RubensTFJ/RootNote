export function authenticatedUserChanged(previousUserId: string | null, nextUserId: string | null) {
  return previousUserId !== nextUserId;
}
