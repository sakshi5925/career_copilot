export const selectCurrentUser=(state)=>state.auth.user;
export const selectAuthToken=(state)=>state.auth.token;
export const selectAuthLoading=(state)=>state.auth.loading;
export const selectAuthError=(state)=>state.auth.error;
export const selectAuthInitialized = (state) => state.auth.authInitialized;