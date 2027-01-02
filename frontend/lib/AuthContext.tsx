'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { apiClient, SESSION_ENDED_EVENT } from './api';
import { safeRedirectPath } from './safeRedirect';
import { useLanguageSync } from './useLanguageSync';
import { useSessionWatch } from './useSessionWatch';

interface User {
    id: string;
    email: string;
    full_name: string;
    first_name?: string | null;
    role: string;
    email_verified: boolean;
    identity_verified: boolean;
    employment_verified: boolean;
    ownership_verified: boolean;
    kbis_verified?: boolean;
    carte_g_verified?: boolean;
    trust_score: number;
    onboarding_completed?: boolean;
    terms_accepted?: boolean;
    available_roles?: string[];
    onboarding_status?: Record<string, boolean>;
    preferences?: Record<string, any>;
    contact_preferences?: Record<string, unknown> | null;
    bio?: string;
    profile_picture_url?: string;
}

interface AuthContextType {
    user: User | null;
    loading: boolean;
    login: (email: string, password: string) => Promise<void>;
    register: (data: any) => Promise<void>;
    /** Where to land afterwards; the home page unless a path is given. */
    logout: (to?: unknown) => Promise<void>;
    checkAuth: () => Promise<void>;
    switchRole: (targetRole: string, options?: SwitchRoleOptions) => Promise<any>;
    isAuthenticated: boolean;
}

interface SwitchRoleOptions {
    /** Follow the server's redirect_path after switching (default true). */
    navigate?: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);
    const router = useRouter();
    useLanguageSync(user);

    const checkAuth = async () => {
        if (!apiClient.getToken()) {
            // No token in memory — try to rehydrate from the httpOnly refresh cookie.
            // This covers hard reloads and new tabs where the cookie survives but
            // the in-memory token is gone.
            try {
                const newToken = await apiClient.refreshAccessToken();
                if (!newToken) {
                    setUser(null);
                    setLoading(false);
                    return;
                }
            } catch {
                setUser(null);
                setLoading(false);
                return;
            }
        }

        try {
            const userData = await apiClient.getMe();
            setUser(userData);
        } catch {
            setUser(null);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        checkAuth();
    }, []);

    useEffect(() => {
        const ended = () => setUser(null);
        window.addEventListener(SESSION_ENDED_EVENT, ended);
        return () => window.removeEventListener(SESSION_ENDED_EVENT, ended);
    }, []);

    useSessionWatch(user?.id, async () => {
        const returnUrl = window.location.pathname + window.location.search;
        await apiClient.logout(true);
        setUser(null);
        router.replace(`/auth/login?idle=1&returnUrl=${encodeURIComponent(returnUrl)}`);
    }, () => { if (user) window.location.reload(); else void checkAuth(); });

    const login = async (email: string, password: string) => {
        setLoading(true);
        try {
            const response = await apiClient.login(email, password);
            await checkAuth();
            router.push(safeRedirectPath(response.redirect_path));
        } finally {
            setLoading(false);
        }
    };

    const register = async (data: any) => {
        setLoading(true);
        try {
            await apiClient.register(data);
            const response = await apiClient.login(data.email, data.password);
            await checkAuth();
            router.push(safeRedirectPath(response.redirect_path));
        } finally {
            setLoading(false);
        }
    };

    // Revoke the session on the server, forget the user here, then land on the
    // landing page. replace() so Back does not return to a signed-in screen.
    const logout = async (to?: unknown) => {
        try {
            await apiClient.logout();
        } finally {
            setUser(null);
            router.replace(typeof to === 'string' ? to : '/');
        }
    };

    const switchRole = async (targetRole: string, { navigate = true }: SwitchRoleOptions = {}) => {
        setLoading(true);
        try {
            const data = await apiClient.switchRole(targetRole);

            // Refresh user data to get new role and available roles
            await checkAuth();

            if (navigate && data.redirect_path) {
                router.push(safeRedirectPath(data.redirect_path));
            }
            return data;
        } finally {
            setLoading(false);
        }
    };


    return (
        <AuthContext.Provider value={{
            user,
            loading,
            login,
            register,
            logout,
            checkAuth,
            switchRole,
            isAuthenticated: !!user
        }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuthContext() {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuthContext must be used within an AuthProvider');
    }
    return context;
}
