'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, CheckCircle2, AlertCircle, Shield, RefreshCcw, ArrowRight, Loader2 } from 'lucide-react';
import { apiClient } from '@/lib/api';
import { useLanguage } from '@/lib/LanguageContext';
import { StuckHelp } from '@/components/verification/RefusalNote';

type Step = 'loading' | 'select_doc' | 'guide' | 'preview' | 'uploading' | 'success' | 'error';
type CaptureSide = 'front' | 'back' | 'selfie';

const DOCUMENT_TYPES = [
    { value: 'passport', labelEn: 'Passport', labelFr: 'Passeport', descEn: 'The page with your photo', descFr: 'La page avec votre photo', icon: '🌍', hasBack: false },
    { value: 'id_card', labelEn: 'National ID Card', labelFr: "Carte nationale d'identité", descEn: 'Front & back', descFr: 'Recto et verso', icon: '🆔', hasBack: true },
    { value: 'drivers_license', labelEn: "Driver's License", labelFr: 'Permis de conduire', descEn: 'Front & back', descFr: 'Recto et verso', icon: '🚗', hasBack: true },
    { value: 'residence_permit', labelEn: 'Residence Permit', labelFr: 'Titre de séjour', descEn: 'Front & back', descFr: 'Recto et verso', icon: '🏠', hasBack: true },
];

// Human-readable reasons for each failed backend check (VERIFICATION_FAILED.failed_checks)
const CHECK_MESSAGES: Record<string, { en: string; fr: string }> = {
    live_face_present: {
        en: "We couldn't see your face clearly in the selfie. Retake it in good lighting.",
        fr: "Votre visage n'est pas clairement visible sur le selfie. Reprenez-le dans un endroit bien éclairé.",
    },
    id_document_visible: {
        en: "We couldn't read your document. Retake the photo without glare, with all four corners visible.",
        fr: "Le document n'est pas lisible. Reprenez la photo sans reflets, avec les quatre coins visibles.",
    },
    id_has_face_photo: {
        en: "The photo on your document isn't visible. Make sure you photograph the side with your picture.",
        fr: "La photo de votre document n'est pas visible. Photographiez bien la face qui porte votre photo.",
    },
    same_person: {
        en: "Your selfie doesn't match the photo on the document. Try again with better lighting, without glasses or a hat.",
        fr: "Le selfie ne correspond pas à la photo du document. Réessayez avec un meilleur éclairage, sans lunettes ni chapeau.",
    },
    image_quality: {
        en: 'The photos are too blurry. Retake them with more light and a steady hand.',
        fr: 'Les photos sont trop floues. Reprenez-les avec plus de lumière, sans bouger.',
    },
    document_type_match: {
        en: "This doesn't look like the document type you selected. Check your selection and try again.",
        fr: 'Le document ne correspond pas au type sélectionné. Vérifiez votre choix et réessayez.',
    },
    name_match: {
        en: "The name on the document doesn't match the name on your account. In your account settings, write it exactly as on the document, then try again.",
        fr: 'Le nom sur le document ne correspond pas à celui de votre compte. Dans les paramètres du compte, écrivez-le exactement comme sur le document, puis réessayez.',
    },
    not_expired: {
        en: 'This document has expired. Please use a document that is still valid.',
        fr: 'Ce document est expiré. Utilisez une pièce en cours de validité.',
    },
};

export default function VerifyCapturePage() {
    const params = useParams();
    const { language, setLanguage } = useLanguage();
    const code = params?.code as string;
    const fr = language === 'fr';

    const [step, setStep] = useState<Step>('loading');
    const [documentType, setDocumentType] = useState('id_card');
    const [currentSide, setCurrentSide] = useState<CaptureSide>('front');
    const [images, setImages] = useState<{ front: Blob | null, back: Blob | null, selfie: Blob | null }>({ front: null, back: null, selfie: null });
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [errorMessage, setErrorMessage] = useState('');
    const [failures, setFailures] = useState(0);
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (!code) {
            setErrorMessage(fr ? 'Lien invalide. Utilisez le lien envoyé sur votre appareil.' : 'No verification code provided. Please use the link sent to your device.');
            setStep('error');
            return;
        }
        validateSession();
    }, [code]);

    useEffect(() => {
        return () => { if (previewUrl) URL.revokeObjectURL(previewUrl); };
    }, [previewUrl]);

    const validateSession = async () => {
        setStep('loading');
        setErrorMessage('');
        setImages({ front: null, back: null, selfie: null });
        setPreviewUrl(null);
        setCurrentSide('front');
        try {
            const res = await apiClient.client.get(`/verification/identity/session/${code}`);
            setStep(res.data.completed ? 'success' : 'select_doc');
        } catch {
            setErrorMessage(fr ? 'Lien invalide ou expiré. Générez-en un nouveau.' : 'Invalid or expired verification link. Please generate a new one.');
            setStep('error');
        }
    };

    const compressImage = async (f: File): Promise<Blob> =>
        new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.readAsDataURL(f);
            reader.onload = ev => {
                const img = new Image();
                img.src = ev.target?.result as string;
                img.onload = () => {
                    const MAX = 1800;
                    let w = img.width, h = img.height;
                    if (w > MAX || h > MAX) {
                        if (w > h) { h = Math.round(h * MAX / w); w = MAX; }
                        else       { w = Math.round(w * MAX / h); h = MAX; }
                    }
                    const canvas = document.createElement('canvas');
                    canvas.width = w; canvas.height = h;
                    canvas.getContext('2d', { willReadFrequently: true })?.drawImage(img, 0, 0, w, h);
                    canvas.toBlob(b => b ? resolve(b) : reject(new Error('Compression failed')), 'image/jpeg', 0.88);
                };
            };
            reader.onerror = reject;
        });

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const raw = e.target.files?.[0];
        if (!raw) return;
        const isHeic = /\.heic|\.heif$/i.test(raw.name);
        setStep('loading');
        try {
            const processed = isHeic ? raw : await compressImage(raw);
            setImages(prev => ({ ...prev, [currentSide]: processed }));
            setPreviewUrl(URL.createObjectURL(processed));
            setStep('preview');
        } catch {
            setErrorMessage(fr ? 'Impossible de traiter l\'image. Réessayez.' : 'Failed to process image. Please try again.');
            setStep('guide');
        }
        if (e.target) e.target.value = '';
    };

    const handleNextCapture = () => {
        setErrorMessage('');
        const doc = DOCUMENT_TYPES.find(d => d.value === documentType);

        if (currentSide === 'front') {
            setPreviewUrl(null);
            if (doc?.hasBack) {
                setCurrentSide('back');
                setStep('guide');
            } else {
                setCurrentSide('selfie');
                setStep('guide');
            }
        } else if (currentSide === 'back') {
            setPreviewUrl(null);
            setCurrentSide('selfie');
            setStep('guide');
        } else if (currentSide === 'selfie') {
            // Keep the selfie preview mounted: upload failures return to the
            // preview step to show the error, which renders nothing without it.
            handleFinalUpload();
        }
    };

    const handleFinalUpload = async () => {
        if (!images.front || !images.selfie) return;
        setStep('uploading');
        setUploadProgress(0);
        try {
            const formData = new FormData();
            formData.append('document_type', documentType);
            formData.append('verification_code', code);
            formData.append('front', images.front, 'front.jpg');
            if (images.back) formData.append('back', images.back, 'back.jpg');
            formData.append('selfie', images.selfie, 'selfie.jpg');

            await apiClient.client.post('/verification/identity/upload-multi-mobile', formData, {
                onUploadProgress: ev => setUploadProgress(Math.round((ev.loaded * 100) / (ev.total || 1))),
            });
            setStep('success');
        } catch (err: any) {
            setFailures((n) => n + 1);
            const detail = err.response?.data?.detail;
            if (detail?.code === 'BIOMETRIC_CONSENT_REQUIRED') {
                setErrorMessage(fr
                    ? 'Il manque votre consentement au traitement biométrique. Donnez-le depuis votre ordinateur, puis réessayez ici.'
                    : 'We still need your consent for biometric processing. Please give it on your computer, then try again here.');
                setStep('preview');
            } else if (detail?.code === 'VERIFICATION_FAILED') {
                const reasons = (detail.failed_checks || [])
                    .map((name: string) => CHECK_MESSAGES[name]?.[fr ? 'fr' : 'en'])
                    .filter(Boolean);
                setErrorMessage(reasons.length > 0
                    ? reasons.join(' ')
                    : (fr
                        ? "Nous n'avons pas pu vérifier votre identité avec ces photos. Réessayez avec des photos nettes et bien éclairées."
                        : "We couldn't verify your identity with these photos. Please try again with clear, well-lit photos."));
                setStep('error');
            } else if (detail?.code === 'VERIFICATION_UNAVAILABLE') {
                setErrorMessage(fr
                    ? 'La vérification est momentanément indisponible. Réessayez dans quelques minutes.'
                    : 'Verification is temporarily unavailable. Please try again in a few minutes.');
                setStep('preview');
            } else {
                setErrorMessage(typeof detail === 'string' && detail
                    ? detail
                    : (fr ? "L'envoi a échoué. Vérifiez votre connexion et réessayez." : 'Upload failed. Check your connection and try again.'));
                setStep('preview');
            }
        }
    };

    const getGuideContent = () => {
        if (currentSide === 'selfie') {
            return {
                title: fr ? 'Prenez un selfie' : 'Take a selfie',
                desc: fr ? 'Nous comparons votre visage à la photo de votre document.' : 'We compare your face with the photo on your document.',
                tips: fr
                    ? ['Retirez lunettes, casquette et masque', 'Mettez-vous face à la lumière, pas dos à la fenêtre', 'Tenez le téléphone à hauteur des yeux, le visage entier dans le cadre', "Personne d'autre sur la photo"]
                    : ['Take off glasses, cap and mask', 'Face the light, not with your back to a window', 'Hold the phone at eye level, with your whole face in the frame', 'Nobody else in the photo'],
            };
        }
        const tips = fr
            ? ['Posez le document à plat, sur une surface unie et sombre', 'Les quatre coins doivent être visibles', 'Coupez le flash pour éviter les reflets', 'Chaque ligne doit se lire sans effort, et aucun doigt ne doit la cacher']
            : ['Lay the document flat on a plain, dark surface', 'All four corners must be visible', 'Turn the flash off to avoid glare', 'Every line must be easy to read, with no finger over it'];
        if (documentType === 'passport') {
            return {
                title: fr ? 'La page avec votre photo' : 'The page with your photo',
                desc: fr ? 'Ouvrez votre passeport à la page qui porte votre photo. Les deux lignes de lettres et de chevrons (<<<), en bas, doivent être visibles.' : 'Open your passport at the page with your photo. The two lines of letters and arrows (<<<) at the bottom must be visible.',
                tips,
            };
        }
        return currentSide === 'front'
            ? { title: fr ? 'Le recto' : 'The front', desc: fr ? 'Photographiez la face qui porte votre photo.' : 'Photograph the side with your photo.', tips }
            : { title: fr ? 'Le verso' : 'The back', desc: fr ? 'Retournez le document et photographiez-le de la même façon.' : 'Turn the document over and photograph it the same way.', tips };
    };

    return (
        <div className="min-h-[100dvh] bg-paper flex flex-col font-sans selection:bg-zinc-900/20 overflow-x-hidden">
            <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
                <div className="absolute top-[-10%] right-[-10%] w-[50%] h-[50%] bg-zinc-900/5 rounded-full blur-[80px] animate-pulse" />
                <div className="absolute bottom-[-10%] left-[-10%] w-[50%] h-[50%] bg-zinc-900/5 rounded-full blur-[80px]" />
            </div>

            <header className="px-6 py-6 flex items-center justify-between relative z-10">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-zinc-900 rounded-xl flex items-center justify-center shadow-2xl">
                        <Shield className="w-5 h-5 text-white" />
                    </div>
                    <span className="text-sm font-bold text-zinc-900">
                        {fr ? "Votre pièce d'identité" : 'Your ID'}
                    </span>
                </div>
                <button
                    onClick={() => setLanguage(language === 'fr' ? 'en' : 'fr')}
                    className="px-3 py-1.5 rounded-full bg-zinc-100 hover:bg-zinc-200 text-sm font-bold text-zinc-900 transition-colors"
                >
                    {fr ? 'EN' : 'FR'}
                </button>
            </header>

            <main className="flex-1 flex flex-col p-6 max-w-md mx-auto w-full relative z-10">
                <AnimatePresence mode="wait">

                    {/* Loading */}
                    {step === 'loading' && (
                        <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                            className="flex-1 flex flex-col items-center justify-center">
                            <Loader2 className="w-12 h-12 text-zinc-900 animate-spin mb-6" />
                            <p className="text-xs font-bold text-zinc-400 animate-pulse">
                                {fr ? 'Traitement...' : 'Processing...'}
                            </p>
                        </motion.div>
                    )}

                    {/* Error */}
                    {step === 'error' && (
                        <motion.div key="error" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
                            className="flex-1 flex flex-col items-center justify-center text-center">
                            <div className="w-20 h-20 bg-zinc-900 text-white rounded-3xl flex items-center justify-center mb-8">
                                <AlertCircle className="w-10 h-10" />
                            </div>
                            <h1 className="text-3xl  mb-4 text-zinc-900">
                                {fr ? 'Erreur' : 'Error'}
                            </h1>
                            <div className="text-zinc-500 font-bold mb-8 px-4">
                                <p>{errorMessage}</p>
                                <StuckHelp failures={failures} />
                            </div>
                            <button onClick={validateSession}
                                className="w-full py-5 bg-zinc-900 text-white rounded-2xl text-sm font-bold shadow-xl active:scale-95 transition-transform">
                                {fr ? 'Réessayer' : 'Try Again'}
                            </button>
                        </motion.div>
                    )}

                    {/* Success */}
                    {step === 'success' && (
                        <motion.div key="success" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
                            className="flex-1 flex flex-col items-center justify-center text-center">
                            <div className="w-24 h-24 bg-zinc-900 text-white rounded-[2.5rem] flex items-center justify-center mb-10 shadow-2xl">
                                <CheckCircle2 className="w-12 h-12" />
                            </div>
                            <h1 className="text-4xl  mb-4 text-zinc-900 leading-none">
                                {fr ? 'Identité contrôlée !' : 'Identity checked!'}
                            </h1>
                            <p className="text-zinc-500 font-bold text-lg leading-relaxed mb-12">
                                {fr
                                    ? "C'est tout bon. Vous pouvez fermer cette page et reprendre sur votre ordinateur."
                                    : 'All good. You can close this page and carry on with your computer.'}
                            </p>
                            <button onClick={() => window.location.href = '/dashboard'}
                                className="w-full py-4 bg-zinc-100 text-zinc-900 font-bold rounded-2xl text-sm active:scale-95 transition-transform">
                                {fr ? 'Retourner au tableau de bord' : 'Return to Dashboard'}
                            </button>
                        </motion.div>
                    )}

                    {/* Step 1 — Select document type */}
                    {step === 'select_doc' && (
                        <motion.div key="select_doc" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
                            className="w-full space-y-6">
                            <div>
                                <h2 className="text-4xl  mb-2 text-zinc-900 leading-none">
                                    {fr ? 'Votre document' : 'Your document'}
                                </h2>
                                <p className="text-zinc-500 font-medium">
                                    {fr ? 'Quel document allez-vous utiliser ?' : 'Which document will you use?'}
                                </p>
                            </div>

                            <div className="grid gap-3">
                                {DOCUMENT_TYPES.map(doc => (
                                    <button key={doc.value} onClick={() => setDocumentType(doc.value)}
                                        className={`p-5 rounded-[2rem] border-2 text-left transition-all flex items-center justify-between ${
                                            documentType === doc.value
                                                ? 'border-zinc-900 bg-zinc-900 text-white'
                                                : 'border-zinc-100 bg-white hover:border-zinc-300'
                                        }`}>
                                        <div className="flex items-center gap-4">
                                            <span className="text-2xl">{doc.icon}</span>
                                            <div>
                                                <div className={`font-semibold text-[15px] mb-0.5 ${documentType === doc.value ? 'text-white' : 'text-zinc-900'}`}>
                                                    {fr ? doc.labelFr : doc.labelEn}
                                                </div>
                                                <div className={`text-xs font-medium ${documentType === doc.value ? 'text-zinc-400' : 'text-zinc-500'}`}>
                                                    {fr ? doc.descFr : doc.descEn}
                                                </div>
                                            </div>
                                        </div>
                                        <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-all ${documentType === doc.value ? 'border-white bg-white' : 'border-zinc-200'}`}>
                                            {documentType === doc.value && <div className="w-1.5 h-1.5 rounded-full bg-zinc-900" />}
                                        </div>
                                    </button>
                                ))}
                            </div>

                            <button onClick={() => { setCurrentSide('front'); setStep('guide'); }}
                                className="w-full bg-zinc-900 text-white font-bold py-6 rounded-[2rem] shadow-2xl active:scale-95 transition-transform flex items-center justify-center gap-4 text-sm">
                                {fr ? 'Continuer' : 'Continue'} <ArrowRight className="w-5 h-5" />
                            </button>
                        </motion.div>
                    )}

                    {/* Guide: show example */}
                    {step === 'guide' && (
                        <motion.div key="guide" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
                            className="w-full space-y-6 flex-1 flex flex-col justify-center">
                            
                            {/* Step indicators */}
                            <div className="flex justify-center gap-2 mb-8">
                                <div className={`h-1.5 flex-1 rounded-full ${currentSide === 'front' ? 'bg-zinc-900' : 'bg-zinc-200'}`} />
                                {DOCUMENT_TYPES.find(d => d.value === documentType)?.hasBack && (
                                    <div className={`h-1.5 flex-1 rounded-full ${currentSide === 'back' ? 'bg-zinc-900' : 'bg-zinc-200'}`} />
                                )}
                                <div className={`h-1.5 flex-1 rounded-full ${currentSide === 'selfie' ? 'bg-zinc-900' : 'bg-zinc-200'}`} />
                            </div>

                            <div>
                                <h2 className="text-4xl  mb-2 text-zinc-900 leading-none">
                                    {getGuideContent().title}
                                </h2>
                                <p className="text-zinc-500 font-medium text-lg">
                                    {getGuideContent().desc}
                                </p>
                            </div>

                            <div className="p-5 rounded-2xl bg-zinc-50 border border-zinc-100 space-y-3 mt-8">
                                <p className="text-xs font-bold text-zinc-400">
                                    {fr ? 'Conseils' : 'Tips'}
                                </p>
                                {getGuideContent().tips.map((tip, i) => (
                                    <div key={i} className="flex items-start gap-3">
                                        <div className="w-1.5 h-1.5 rounded-full bg-zinc-400 mt-1.5 shrink-0" />
                                        <p className="text-sm font-medium text-zinc-600">{tip}</p>
                                    </div>
                                ))}
                            </div>

                            {errorMessage && <p role="alert" className="text-sm font-semibold text-red-700">{errorMessage}</p>}
                            <div className="mt-10">
                                <button onClick={() => setTimeout(() => fileInputRef.current?.click(), 100)}
                                    className="w-full bg-zinc-900 text-white font-bold py-5 rounded-2xl shadow-2xl active:scale-95 transition-transform flex items-center justify-center gap-3 text-sm">
                                    <Camera className="w-5 h-5" />
                                    {fr ? 'Prendre la photo' : 'Take Photo'}
                                </button>
                            </div>
                        </motion.div>
                    )}

                    {/* Preview */}
                    {step === 'preview' && previewUrl && (
                        <motion.div key={`preview-${errorMessage ? 'err' : 'ok'}`} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="flex-1 flex flex-col">
                            <div className="mb-4">
                                <h2 className="text-3xl  text-zinc-900 leading-none">
                                    {fr ? 'Vérifiez la photo' : 'Check the photo'}
                                </h2>
                                <p className="text-zinc-500 font-medium text-sm mt-1">
                                    {currentSide === 'selfie'
                                        ? (fr ? 'Votre visage est-il entier, net et bien éclairé ?' : 'Is your whole face sharp and well lit?')
                                        : (fr ? 'Lisez-vous chaque ligne ? Voyez-vous les quatre coins ? Sinon, reprenez-la.' : 'Can you read every line and see all four corners? If not, retake it.')}
                                </p>
                            </div>
                            <div className="relative flex-1 bg-zinc-100 rounded-[2.5rem] overflow-hidden shadow-inner mb-6 border border-zinc-200">
                                <img src={previewUrl} alt="Preview" className="w-full h-full object-contain" />
                            </div>
                            {errorMessage && (
                                <div className="bg-zinc-900 text-white p-4 rounded-2xl mb-4 text-sm font-bold shadow-xl text-center">
                                    {errorMessage}
                                </div>
                            )}
                            {errorMessage && <div className="mb-4 text-center text-sm text-zinc-700"><StuckHelp failures={failures} /></div>}
                            <div className="grid grid-cols-2 gap-4">
                                <button onClick={() => { setPreviewUrl(null); setErrorMessage(''); setStep('guide'); setTimeout(() => fileInputRef.current?.click(), 100); }}
                                    className="flex items-center justify-center gap-3 bg-zinc-100 text-zinc-900 font-bold py-5 rounded-2xl text-sm active:scale-95 transition-transform">
                                    <RefreshCcw className="w-4 h-4" />
                                    {fr ? 'Reprendre' : 'Retake'}
                                </button>
                                <button onClick={handleNextCapture}
                                    className="flex items-center justify-center gap-3 bg-zinc-900 text-white font-bold py-5 rounded-2xl shadow-2xl text-sm active:scale-95 transition-transform">
                                    {currentSide === 'selfie' ? (fr ? 'Envoyer' : 'Submit') : (fr ? 'Suivant' : 'Next')} <ArrowRight className="w-4 h-4" />
                                </button>
                            </div>
                        </motion.div>
                    )}

                    {/* Uploading */}
                    {step === 'uploading' && (
                        <motion.div key="uploading" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                            className="flex-1 flex flex-col items-center justify-center text-center">
                            <div className="relative w-32 h-32 mb-10">
                                <svg className="w-full h-full transform -rotate-90">
                                    <circle cx="64" cy="64" r="60" fill="none" stroke="currentColor" strokeWidth="8" className="text-zinc-100" />
                                    <circle cx="64" cy="64" r="60" fill="none" stroke="currentColor" strokeWidth="8"
                                        strokeDasharray={377} strokeDashoffset={377 - (377 * uploadProgress) / 100}
                                        className="text-zinc-900 transition-all duration-300" strokeLinecap="round" />
                                </svg>
                                <div className="absolute inset-0 flex items-center justify-center">
                                    <span className="text-2xl font-bold text-zinc-900">{uploadProgress}%</span>
                                </div>
                            </div>
                            <h3 className="text-3xl  mb-2 text-zinc-900">
                                {fr ? 'Vérification…' : 'Verifying...'}
                            </h3>
                            <p className="text-zinc-500 font-medium">
                                {fr ? 'Analyse en cours...' : 'Analysing your identity...'}
                            </p>
                        </motion.div>
                    )}

                </AnimatePresence>

                <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    accept="image/jpeg,image/png,image/heic,image/heif"
                    capture={currentSide === 'selfie' ? 'user' : 'environment'}
                    className="hidden"
                />
            </main>
        </div>
    );
}
