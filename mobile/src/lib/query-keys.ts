/** Query keys include the user id so cached data never leaks between accounts. */
export const queryKeys = {
  myRooms: (userId: string) => ["myRooms", userId] as const,
  history: (userId: string) => ["history", userId] as const,
};
