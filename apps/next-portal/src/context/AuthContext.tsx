'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import axios from 'axios';

export interface User {
    id: number;
    email: string;
    name: string;
    role: string;
    level: number;
    status: string;
    birth_date?: string | null;
    birth_time?: string | null;
    gender?: string | null;
    is_solar?: boolean;
}

interface AuthContextType {
    user: User | null;
    isLoading: boolean;
    login: (userData: User) => void;
    logout: () => void;
    updateUser: (userData: Partial<User>) => Promise<boolean>;
    refreshAuth: () => Promise<User | null>;
    clearSession: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const VISIBILITY_REFRESH_THROTTLE_MS = 60 * 1000;

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [user, setUser] = useState<User | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const lastAuthCheckAtRef = useRef<number>(0);

    const clearSession = useCallback(() => {
        if (typeof window !== 'undefined') {
            localStorage.removeItem('auth_token');
            localStorage.removeItem('user_id');
            localStorage.removeItem('user_email');
            localStorage.removeItem('user_role');
            localStorage.removeItem('user_level');
        }
        setUser(null);
    }, []);

    const refreshAuth = useCallback(async (): Promise<User | null> => {
        lastAuthCheckAtRef.current = Date.now();
        try {
            const { data } = await axios.get('/api/auth/check', {
                withCredentials: true
            });
            if (data.success && data.user) {
                const fetchedUser: User = data.user;

                try {
                    const token = btoa(fetchedUser.id + ':faith');
                    localStorage.setItem('auth_token', token);
                    localStorage.setItem('user_id', String(fetchedUser.id));
                    localStorage.setItem('user_email', fetchedUser.email);
                    localStorage.setItem('user_role', fetchedUser.role || 'user');
                    localStorage.setItem('user_level', String(fetchedUser.level || 1));
                } catch (_) {}

                if (fetchedUser.birth_date) {
                    localStorage.setItem('user_birth_date', fetchedUser.birth_date);
                    localStorage.setItem('faith_saju_birth_date', fetchedUser.birth_date);
                } else {
                    const localBirth = localStorage.getItem('user_birth_date') || localStorage.getItem('faith_saju_birth_date');
                    if (localBirth && localBirth.trim()) {
                        try {
                            const profileRes = await axios.put('/api/auth/profile', {
                                birth_date: localBirth.trim(),
                                birthDate: localBirth.trim()
                            }, { withCredentials: true });
                            if (profileRes.data?.success && profileRes.data?.user) {
                                fetchedUser.birth_date = profileRes.data.user.birth_date;
                            }
                        } catch (syncErr) {
                            console.warn('Auto-sync birthdate failed:', syncErr);
                        }
                    }
                }

                setUser(fetchedUser);
                return fetchedUser;
            }

            clearSession();
            return null;
        } catch (error) {
            if (axios.isAxiosError(error) && error.response?.status === 401) {
                clearSession();
            }
            return null;
        }
    }, [clearSession]);

    useEffect(() => {
        let mounted = true;
        refreshAuth().finally(() => {
            if (mounted) {
                setIsLoading(false);
            }
        });

        const handleVisibilityChange = () => {
            if (document.visibilityState !== 'visible') return;
            if (Date.now() - lastAuthCheckAtRef.current < VISIBILITY_REFRESH_THROTTLE_MS) return;
            void refreshAuth();
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);
        return () => {
            mounted = false;
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    }, [refreshAuth]);

    const login = (userData: User) => {
        setUser(userData);
        if (typeof window !== 'undefined') {
            try {
                const token = btoa(userData.id + ':faith');
                localStorage.setItem('auth_token', token);
                localStorage.setItem('user_id', String(userData.id));
                localStorage.setItem('user_email', userData.email);
                localStorage.setItem('user_role', userData.role || 'user');
                localStorage.setItem('user_level', String(userData.level || 1));
            } catch (_) {}
            if (userData.birth_date) {
                localStorage.setItem('user_birth_date', userData.birth_date);
                localStorage.setItem('faith_saju_birth_date', userData.birth_date);
            }
        }
    };

    const logout = async () => {
        try {
            await axios.post('/api/auth/logout', {}, { withCredentials: true });
        } catch (error) {
            console.error("Logout failed:", error);
        }
        clearSession();
    };

    const updateUser = async (userData: Partial<User>): Promise<boolean> => {
        try {
            const { data } = await axios.put('/api/auth/profile', userData, {
                withCredentials: true
            });
            if (data.success && data.user) {
                setUser(data.user);
                if (data.user.birth_date) {
                    localStorage.setItem('user_birth_date', data.user.birth_date);
                    localStorage.setItem('faith_saju_birth_date', data.user.birth_date);
                }
                return true;
            }
            return false;
        } catch (error) {
            console.error("Profile update failed:", error);
            return false;
        }
    };

    return (
        <AuthContext.Provider value={{ user, isLoading, login, logout, updateUser, refreshAuth, clearSession }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
