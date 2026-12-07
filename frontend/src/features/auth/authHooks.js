import { useAppDispatch, useAppSelector } from "@/app/hooks";
import { registerUser, loginUser, logout, clearAuthError, fetchCurrentUser } from "./authSlice";
import { selectCurrentUser, selectAuthToken, selectAuthLoading, selectAuthError, selectAuthInitialized } from "./authSelectors";

export function useAuth() {
    const dispatch = useAppDispatch();
    const user = useAppSelector(selectCurrentUser);
    const token = useAppSelector(selectAuthToken);
    const loading = useAppSelector(selectAuthLoading);
    const error = useAppSelector(selectAuthError);
    const authInitialized = useAppSelector(selectAuthInitialized);


    return {
        user,
        token,
        loading,
        error,
        authInitialized,
        register: (userData) => dispatch(registerUser(userData)).unwrap(),
        login: (credential) => dispatch(loginUser(credential)).unwrap(),
        logout: () => dispatch(logout()),
        fetchCurrentUser: () => dispatch(fetchCurrentUser()).unwrap(),
        clearError: () => dispatch(clearAuthError()),
    };

}
