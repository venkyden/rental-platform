"use client";

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { User, Shield, Key, Mail, Camera, Loader2, CheckCircle2, Bell, Settings, LogOut } from 'lucide-react';
import { useAuth } from '@/lib/useAuth';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/api';
import { apiErrorMessage } from '@/lib/apiError';
import { useLanguage } from '@/lib/LanguageContext';
import { joinName, splitName } from '@/lib/names';
import { useToast } from '@/lib/ToastContext';
import PremiumLayout from '@/components/PremiumLayout';
import ProtectedRoute from '@/components/ProtectedRoute';



export default function AccountSettingsPage() {
    return <ProtectedRoute><AccountSettingsContent /></ProtectedRoute>;
}

function AccountSettingsContent() {
    const { user, logout } = useAuth();
    const { t } = useLanguage();
    const router = useRouter();
    const toast = useToast();

    // Tab State for internal account sections
    const [activeTab, setActiveTab] = useState('profile');

    // Profile State
    const [name, setName] = useState(() => splitName(user?.full_name, user?.first_name));
    const [bio, setBio] = useState(user?.bio || '');
    const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
    const [profileMessage, setProfileMessage] = useState({ text: '', type: '' });

    // The user loads after the first render; show and keep its values.
    useEffect(() => {
        setName(splitName(user?.full_name, user?.first_name));
        setBio(user?.bio || '');
    }, [user?.full_name, user?.first_name, user?.bio]);

    // Avatar State
    const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

    // Security State
    const [oldPassword, setOldPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [isChangingPassword, setIsChangingPassword] = useState(false);
    const [passwordMessage, setPasswordMessage] = useState({ text: '', type: '' });

    // Email State
    const [newEmail, setNewEmail] = useState('');
    const [emailPassword, setEmailPassword] = useState('');
    const [isChangingEmail, setIsChangingEmail] = useState(false);
    const [emailMessage, setEmailMessage] = useState({ text: '', type: '' });
    
    // Resend Verification State
    const [isResending, setIsResending] = useState(false);
    const [resendMessage, setResendMessage] = useState('');

    const handleProfileUpdate = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsUpdatingProfile(true);
        setProfileMessage({ text: '', type: '' });

        try {
            // Only a changed name is sent: a checked name cannot be changed here.
            const shown = splitName(user?.full_name, user?.first_name);
            const nameChanged = name.given !== shown.given || name.surname !== shown.surname;
            await apiClient.client.patch('/auth/me', nameChanged ? { full_name: joinName(name.given, name.surname), first_name: name.given, bio } : { bio });
            setProfileMessage({ text: t('settings.account.messages.profileSuccess', undefined, 'Profile updated successfully!'), type: 'success' });
            setTimeout(() => window.location.reload(), 1000);
        } catch (error: any) {
            let errorMsg = error.response?.data?.detail || t('settings.account.messages.profileError', undefined, 'Failed to update profile');
            if (Array.isArray(errorMsg)) errorMsg = errorMsg[0].msg;
            setProfileMessage({ text: errorMsg, type: 'error' });
        } finally {
            setIsUpdatingProfile(false);
        }
    };

    const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsUploadingAvatar(true);
        const formData = new FormData();
        formData.append('file', file);

        try {
            await apiClient.client.post('/auth/me/avatar', formData);
            window.location.reload();
        } catch (error: any) {
            console.error("Avatar upload failed:", error);
            toast.error(apiErrorMessage(error, t, t('settings.account.messages.avatarError')));
        } finally {
            setIsUploadingAvatar(false);
        }
    };

    const handleChangePassword = async (e: React.FormEvent) => {
        e.preventDefault();
        if (newPassword !== confirmPassword) {
            setPasswordMessage({ text: t('settings.account.messages.passwordMatchError', undefined, 'New passwords do not match'), type: 'error' });
            return;
        }

        setIsChangingPassword(true);
        setPasswordMessage({ text: '', type: '' });

        try {
            const res = await apiClient.client.post('/auth/change-password', {
                old_password: oldPassword,
                new_password: newPassword,
            });
            // Changing the password ends every session, this one included.
            if (res.data?.access_token) apiClient.setToken(res.data.access_token);
            setPasswordMessage({ text: t('settings.account.messages.passwordSuccess', undefined, 'Password updated successfully'), type: 'success' });
            setOldPassword('');
            setNewPassword('');
            setConfirmPassword('');
        } catch (error: any) {
            let errorMsg = error.response?.data?.detail || t('settings.account.errors.passwordChange', undefined, 'Failed to change password');
            if (Array.isArray(errorMsg)) errorMsg = errorMsg[0].msg;
            setPasswordMessage({ text: errorMsg, type: 'error' });
        } finally {
            setIsChangingPassword(false);
        }
    };

    const handleRequestEmailChange = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsChangingEmail(true);
        setEmailMessage({ text: '', type: '' });

        try {
            await apiClient.client.post('/auth/request-email-change', {
                new_email: newEmail,
                password: emailPassword,
            });
            setEmailMessage({ text: t('settings.account.messages.emailLinkSent', { email: newEmail }, `Verification link sent to ${newEmail}`), type: 'success' });
            setNewEmail('');
            setEmailPassword('');
        } catch (error: any) {
            let errorMsg = error.response?.data?.detail || t('settings.account.messages.emailError', undefined, 'Failed to request email change');
            if (Array.isArray(errorMsg)) errorMsg = errorMsg[0].msg;
            setEmailMessage({ text: errorMsg, type: 'error' });
        } finally {
            setIsChangingEmail(false);
        }
    };

    const handleResendVerification = async () => {
        setIsResending(true);
        setResendMessage('');
        try {
            await apiClient.client.post('/auth/resend-verification');
            setResendMessage(t('settings.account.messages.emailSent', undefined, 'Verification email sent!'));
        } catch (error: any) {
            let errorMsg = error.response?.data?.detail || t('common.errors.failed', undefined, 'Failed to resend');
            if (Array.isArray(errorMsg)) errorMsg = errorMsg[0].msg;
            setResendMessage(errorMsg);
        } finally {
            setIsResending(false);
        }
    };

    if (!user) return <PremiumLayout><div className="flex justify-center items-center py-20"><Loader2 className="w-8 h-8 animate-spin text-zinc-900" /></div></PremiumLayout>;

    return (
        <PremiumLayout withNavbar={true}>
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
                <div className="flex flex-col md:flex-row gap-16">
                    {/* Sidebar */}
                    <div className="w-full md:w-80 shrink-0">
                        <div className="mb-12">
                            <h1 className="text-4xl font-black tracking-tighter mb-4 bg-clip-text text-transparent bg-gradient-to-r from-zinc-900 to-zinc-500">{t('settings.title', undefined, 'Settings')}</h1>
                            <p className="text-zinc-500 font-medium">{t('settings.subtitle', undefined, 'Manage your digital identity and security preferences.')}</p>
                        </div>

                        <div className="flex flex-row md:flex-col gap-2 p-1.5 bg-zinc-100 rounded-full md:rounded-[2rem] border border-zinc-200/50 backdrop-blur-xl overflow-x-auto no-scrollbar scroll-smooth">
                            {[
                                { id: 'account', icon: User, label: t('settings.tabs.profile', undefined, 'Profile'), path: '/settings/account' },
                                { id: 'notifications', icon: Bell, label: t('settings.tabs.notifications', undefined, 'Notifications'), path: '/settings/notifications' },
                                { id: 'privacy', icon: Shield, label: t('settings.tabs.privacy', undefined, 'Privacy'), path: '/settings/privacy' },
                                { id: 'preferences', icon: Settings, label: t('settings.tabs.preferences', undefined, 'Preferences'), path: '/settings/preferences' }
                            ].map((tab) => (
                                <div key={tab.id} className="flex flex-row md:flex-col shrink-0">
                                    <button
                                        onClick={() => router.push(tab.path)}
                                        className={`flex items-center gap-3 px-5 md:px-6 py-3 md:py-4 rounded-full md:rounded-[1.5rem] text-xs md:text-sm font-black uppercase tracking-widest transition-all duration-500 whitespace-nowrap ${
                                            tab.id === 'account' 
                                            ? 'bg-zinc-900 text-white shadow-xl scale-100' 
                                            : 'text-zinc-400 hover:text-zinc-600'
                                        }`}
                                    >
                                        <tab.icon className={`w-3.5 h-3.5 md:w-4 md:h-4 ${tab.id === 'account' ? 'text-zinc-100' : ''}`} />
                                        {tab.label}
                                    </button>
                                    
                                    {tab.id === 'account' && (
                                        <div className="hidden md:flex px-6 py-4 flex-col gap-4">
                                            <button 
                                                onClick={() => setActiveTab('profile')}
                                                className={`text-xs font-black uppercase tracking-widest text-left transition-all ${activeTab === 'profile' ? 'text-zinc-900' : 'text-zinc-400 hover:text-zinc-500'}`}
                                            >
                                                {t('settings.account.general', undefined, 'General')}
                                            </button>
                                            <button 
                                                onClick={() => setActiveTab('security')}
                                                className={`text-xs font-black uppercase tracking-widest text-left transition-all ${activeTab === 'security' ? 'text-zinc-900' : 'text-zinc-400 hover:text-zinc-500'}`}
                                            >
                                                {t('settings.account.security', undefined, 'Security')}
                                            </button>
                                        </div>
                                    )}
                                </div>
                            ))}

                            <div className="mt-4 md:mt-8 pt-4 md:pt-8 border-t border-zinc-200/50">
                                <button
                                    onClick={logout}
                                    className="flex items-center gap-3 px-5 md:px-6 py-3 md:py-4 rounded-full md:rounded-[1.5rem] text-xs md:text-sm font-black uppercase tracking-widest text-zinc-900 bg-white border border-zinc-200 hover:bg-zinc-50 transition-all duration-300 w-full shadow-sm"
                                >
                                    <LogOut className="w-3.5 h-3.5 md:w-4 md:h-4 text-zinc-400" />
                                    {t('dashboard.logout', undefined, 'Sign Out')}
                                </button>
                            </div>
                        </div>

                    </div>

                    {/* Content */}
                    <div className="flex-1 max-w-2xl">
                        {!user.email_verified && (
                            <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="mb-12 glass-card border-zinc-900 !bg-zinc-900/5 flex flex-col sm:flex-row items-center justify-between gap-6 p-8">
                                <div className="flex items-center gap-4 text-center sm:text-left">
                                    <div className="p-3 bg-zinc-900 rounded-2xl">
                                        <Mail className="w-6 h-6 text-white" />
                                    </div>
                                    <div>
                                        <h3 className="text-sm font-black text-zinc-900 uppercase tracking-widest">{t('settings.account.verifyEmail', undefined, 'Verify Email')}</h3>
                                        <p className="text-xs font-bold text-zinc-500 mt-1">{t('settings.account.verifyEmailDesc', undefined, 'Unlock full platform access by verifying your email.')}</p>
                                    </div>
                                </div>
                                <button onClick={handleResendVerification} disabled={isResending} className="px-6 py-3 bg-zinc-900 text-white rounded-xl text-xs font-black uppercase tracking-widest shadow-xl hover:scale-105 transition-all">
                                    {isResending ? t('settings.account.sending', undefined, 'Sending...') : t('settings.account.resendLink', undefined, 'Resend link')}
                                </button>
                            </motion.div>
                        )}

                        <div className="mb-8 grid grid-cols-2 gap-2 md:hidden">
                            {(['profile', 'security'] as const).map((tab) => (
                                <button
                                    key={tab}
                                    type="button"
                                    aria-pressed={activeTab === tab}
                                    onClick={() => setActiveTab(tab)}
                                    className={`min-h-12 rounded-full border px-4 text-sm font-bold ${activeTab === tab ? 'border-zinc-900 bg-zinc-900 text-white' : 'border-zinc-300 bg-white text-zinc-700'}`}
                                >
                                    {t(tab === 'profile' ? 'settings.account.general' : 'settings.account.security')}
                                </button>
                            ))}
                        </div>

                        <AnimatePresence mode="wait">
                            {activeTab === 'profile' && (
                                <motion.div key="profile" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-12">
                                    <div className="glass-card !p-10">
                                        <h3 className="text-2xl font-black tracking-tight mb-8">{t('settings.account.profileDetails', undefined, 'Profile Details')}</h3>
                                        
                                        <div className="flex flex-col sm:flex-row items-center gap-10 mb-12">
                                            <div className="relative group shrink-0">
                                                <div className="w-32 h-32 rounded-[2.5rem] overflow-hidden border-4 border-white shadow-2xl relative">
                                                    {user.profile_picture_url ? (
                                                        <img src={user.profile_picture_url} alt="Profile" className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" />
                                                    ) : (
                                                        <div className="w-full h-full bg-zinc-100 flex items-center justify-center text-3xl font-black text-zinc-300">
                                                            {user.full_name?.charAt(0) || user.email?.charAt(0).toUpperCase()}
                                                        </div>
                                                    )}
                                                    {isUploadingAvatar && <div className="absolute inset-0 bg-white/60 backdrop-blur-sm flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-zinc-900" /></div>}
                                                </div>
                                                <label className="absolute -bottom-2 -right-2 p-3 bg-zinc-900 text-white rounded-2xl shadow-xl cursor-pointer hover:scale-110 transition-all">
                                                    <Camera className="w-4 h-4" />
                                                    <input type="file" className="hidden" accept="image/*" onChange={handleAvatarUpload} />
                                                </label>
                                            </div>
                                            <div className="flex-1 text-center sm:text-left">
                                                <p className="text-xs font-black text-zinc-400 uppercase tracking-[0.2em] mb-2">{t('settings.account.avatarFormat', undefined, 'Avatar Format')}</p>
                                                <p className="text-xs font-bold text-zinc-500">{t('settings.account.avatarDesc', undefined, 'Allowed: JPG, PNG, WEBP. Max size: 2MB.')}</p>
                                            </div>
                                        </div>

                                        <form onSubmit={handleProfileUpdate} className="space-y-8">
                                            <div className="space-y-2">
                                                <label htmlFor="account_given" className="text-xs font-black text-zinc-400 uppercase tracking-widest ml-1">{t('auth.register.givenNames', undefined, 'Given names')}</label>
                                                <input id="account_given" autoComplete="given-name" maxLength={100} value={name.given} onChange={(e) => setName({ ...name, given: e.target.value })} className="w-full bg-zinc-50 border-none rounded-2xl px-6 py-4 text-sm font-bold text-zinc-900 focus:ring-2 focus:ring-zinc-900/20 transition-all" />
                                                <p className="ml-1 text-xs text-zinc-600">{t('auth.register.nameHint', undefined, 'Exactly as on your passport or ID card.')}</p>
                                            </div>
                                            <div className="space-y-2">
                                                <label htmlFor="account_surname" className="text-xs font-black text-zinc-400 uppercase tracking-widest ml-1">{t('auth.register.surname', undefined, 'Surname')}</label>
                                                <input id="account_surname" autoComplete="family-name" maxLength={100} value={name.surname} onChange={(e) => setName({ ...name, surname: e.target.value })} className="w-full bg-zinc-50 border-none rounded-2xl px-6 py-4 text-sm font-bold text-zinc-900 focus:ring-2 focus:ring-zinc-900/20 transition-all" />
                                                <p className="ml-1 text-xs text-zinc-600">{t('auth.register.surnameHint', undefined, 'Leave this empty only if your ID shows a single name.')}</p>
                                            </div>
                                            <div className="space-y-2">
                                                <label className="text-xs font-black text-zinc-400 uppercase tracking-widest ml-1">{t('settings.account.bio', undefined, 'Bio')}</label>
                                                <textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={4} className="w-full bg-zinc-50 border-none rounded-2xl px-6 py-4 text-sm font-bold text-zinc-900 focus:ring-2 focus:ring-zinc-900/20 transition-all resize-none" />
                                            </div>

                                            {profileMessage.text && <p className={`text-xs font-black uppercase tracking-widest ${profileMessage.type === 'success' ? 'text-zinc-900' : 'text-zinc-400'}`}>{profileMessage.text}</p>}

                                            <button type="submit" disabled={isUpdatingProfile} className="btn-primary !w-full !py-4 !rounded-2xl !text-xs uppercase tracking-[0.2em] shadow-xl shadow-zinc-900/10">
                                                {isUpdatingProfile ? t('settings.account.saving', undefined, 'Saving...') : t('settings.account.saveChanges', undefined, 'Save Changes')}
                                            </button>
                                        </form>
                                    </div>
                                </motion.div>
                            )}

                            {activeTab === 'security' && (
                                <motion.div key="security" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-12">
                                    <div className="glass-card !p-10">
                                        <h3 className="text-2xl font-black tracking-tight mb-8">{t('settings.account.security', undefined, 'Security')}</h3>
                                        
                                        <form onSubmit={handleChangePassword} className="space-y-8 mb-16">
                                            <div className="space-y-6">
                                                <div className="space-y-2">
                                                    <label className="text-xs font-black text-zinc-400 uppercase tracking-widest ml-1">{t('settings.account.currentPassword', undefined, 'Current Password')}</label>
                                                    <input type="password" value={oldPassword} onChange={(e) => setOldPassword(e.target.value)} className="w-full bg-zinc-50 border-none rounded-2xl px-6 py-4 text-sm font-bold text-zinc-900 focus:ring-2 focus:ring-zinc-900/20 transition-all" />
                                                </div>
                                                <div className="grid grid-cols-2 gap-4">
                                                    <div className="space-y-2">
                                                        <label className="text-xs font-black text-zinc-400 uppercase tracking-widest ml-1">{t('settings.account.newPassword', undefined, 'New')}</label>
                                                        <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full bg-zinc-50 border-none rounded-2xl px-6 py-4 text-sm font-bold text-zinc-900 focus:ring-2 focus:ring-zinc-900/20 transition-all" />
                                                    </div>
                                                    <div className="space-y-2">
                                                        <label className="text-xs font-black text-zinc-400 uppercase tracking-widest ml-1">{t('settings.account.confirmPassword', undefined, 'Confirm')}</label>
                                                        <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="w-full bg-zinc-50 border-none rounded-2xl px-6 py-4 text-sm font-bold text-zinc-900 focus:ring-2 focus:ring-zinc-900/20 transition-all" />
                                                    </div>
                                                </div>
                                            </div>
                                            {passwordMessage.text && <p className={`text-xs font-black uppercase tracking-widest ${passwordMessage.type === 'success' ? 'text-zinc-900' : 'text-zinc-400'}`}>{passwordMessage.text}</p>}
                                            <button type="submit" disabled={isChangingPassword} className="btn-primary !w-full !py-4 !rounded-2xl !text-xs uppercase tracking-[0.2em] shadow-xl shadow-zinc-900/10">{t('settings.account.updatePassword', undefined, 'Update Password')}</button>
                                        </form>

                                        <div className="pt-12 border-t border-zinc-100">
                                            <h4 className="text-sm font-black uppercase tracking-widest mb-8">{t('settings.account.emailAddress', undefined, 'Email Address')}</h4>
                                            <form onSubmit={handleRequestEmailChange} className="space-y-8">
                                                <div className="grid grid-cols-2 gap-4">
                                                    <div className="space-y-2">
                                                        <label className="text-xs font-black text-zinc-400 uppercase tracking-widest ml-1">{t('settings.account.newEmail', undefined, 'New Email')}</label>
                                                        <input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} className="w-full bg-zinc-50 border-none rounded-2xl px-6 py-4 text-sm font-bold text-zinc-900 focus:ring-2 focus:ring-zinc-900/20 transition-all" />
                                                    </div>
                                                    <div className="space-y-2">
                                                        <label className="text-xs font-black text-zinc-400 uppercase tracking-widest ml-1">{t('settings.account.confirmPassword', undefined, 'Password')}</label>
                                                        <input type="password" value={emailPassword} onChange={(e) => setEmailPassword(e.target.value)} className="w-full bg-zinc-50 border-none rounded-2xl px-6 py-4 text-sm font-bold text-zinc-900 focus:ring-2 focus:ring-zinc-900/20 transition-all" />
                                                    </div>
                                                </div>
                                                {emailMessage.text && <p className={`text-xs font-black uppercase tracking-widest ${emailMessage.type === 'success' ? 'text-zinc-900' : 'text-zinc-400'}`}>{emailMessage.text}</p>}
                                                <button type="submit" disabled={isChangingEmail} className="py-4 px-8 bg-zinc-100 text-zinc-900 rounded-2xl font-black text-xs uppercase tracking-[0.2em] hover:bg-zinc-200 transition-all w-full">{t('settings.account.requestEmailChange', undefined, 'Request Email Change')}</button>
                                            </form>
                                        </div>
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                </div>
            </div>
        </PremiumLayout>
    );
}
