'use client';

import { useState, useMemo, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import { getTenantQuestions, getLandlordQuestions, getAgencyQuestions } from './onboarding/onboardingQuestions';
import QuestionRenderer from './onboarding/QuestionRenderer';
import { useLanguage } from '@/lib/LanguageContext';
import { apiClient } from '@/lib/api';
import { apiErrorMessage } from '@/lib/apiError';
import { Card } from '@/components/ui/Card';
import { StepBar, type Step } from '@/components/ui/StepBar';
import { FormAlert } from '@/components/auth/AuthParts';

interface QuestionnaireProps {
    userType: 'tenant' | 'landlord' | 'agency';
    initialResponses?: Record<string, any>;
    onCompleteAction: (responses: Record<string, any>) => Promise<void> | void;
}

export default function OnboardingQuestionnaire({ userType, initialResponses, onCompleteAction }: QuestionnaireProps) {
    const { t } = useLanguage();
    const reduceMotion = useReducedMotion() ?? false;
    const [currentStepIndex, setCurrentStepIndex] = useState(0);
    const [direction, setDirection] = useState(1);
    const [responses, setResponses] = useState<Record<string, any>>(initialResponses || {});
    const [multiSelectValues, setMultiSelectValues] = useState<string[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const headingRef = useRef<HTMLHeadingElement>(null);
    const firstRender = useRef(true);

    const allQuestions = useMemo(() => {
        if (userType === 'tenant') return getTenantQuestions();
        if (userType === 'agency') return getAgencyQuestions();
        return getLandlordQuestions();
    }, [userType]);

    // Resume from the first unanswered question
    useEffect(() => {
        if (initialResponses && Object.keys(initialResponses).length > 0) {
            setResponses(initialResponses);
            let firstUnansweredIndex = 0;
            for (let i = 0; i < allQuestions.length; i++) {
                const q = allQuestions[i];
                const isShown = !q.showIf || q.showIf(initialResponses);
                if (isShown) {
                    if (initialResponses[q.id] === undefined) {
                        firstUnansweredIndex = i;
                        break;
                    }
                }
            }
            setCurrentStepIndex(firstUnansweredIndex);
            if (allQuestions[firstUnansweredIndex]?.type === 'multiselect') {
                setMultiSelectValues(initialResponses[allQuestions[firstUnansweredIndex].id] || []);
            }
        }
    }, [initialResponses, allQuestions]);

    // Move focus to the new question so keyboard and screen-reader users
    // land on it, but not on first arrival.
    useEffect(() => {
        if (firstRender.current) {
            firstRender.current = false;
            return;
        }
        headingRef.current?.focus();
    }, [currentStepIndex]);

    const getNextQuestionIndex = (startIndex: number, currentResponses: Record<string, any>) => {
        for (let i = startIndex; i < allQuestions.length; i++) {
            const q = allQuestions[i];
            if (!q.showIf || q.showIf(currentResponses)) return i;
        }
        return -1;
    };

    const getPreviousQuestionIndex = (startIndex: number, currentResponses: Record<string, any>) => {
        for (let i = startIndex; i >= 0; i--) {
            const q = allQuestions[i];
            if (!q.showIf || q.showIf(currentResponses)) return i;
        }
        return 0;
    };

    const totalVisibleQuestions = useMemo(() => {
        return allQuestions.filter(q => !q.showIf || q.showIf(responses)).length;
    }, [allQuestions, responses]);

    const currentVisibleIndex = useMemo(() => {
        return allQuestions.slice(0, currentStepIndex).filter(q => !q.showIf || q.showIf(responses)).length + 1;
    }, [allQuestions, responses, currentStepIndex]);

    const currentQuestion = allQuestions[currentStepIndex];

    // Three honest stages over however many questions this person sees.
    const stage = totalVisibleQuestions > 0
        ? Math.min(2, Math.floor(((currentVisibleIndex - 1) / totalVisibleQuestions) * 3))
        : 0;
    const steps: Step[] = [
        t('onboarding.progress.start', undefined, 'Getting started'),
        t('onboarding.progress.middle', undefined, 'Halfway'),
        t('onboarding.progress.end', undefined, 'Nearly done'),
    ].map((label, i) => ({ label, state: i < stage ? 'done' : i === stage ? 'now' : 'later' }));

    const handleAnswer = async (value: any) => {
        const newResponses = { ...responses, [currentQuestion.id]: value };
        setResponses(newResponses);
        setDirection(1);

        // Auto-save the answered question to backend
        try {
            await apiClient.client.put('/onboarding/preferences', {
                responses: { [currentQuestion.id]: value }
            });
        } catch (err) {
            console.error('[Onboarding] Auto-save error:', err);
        }

        const nextIndex = getNextQuestionIndex(currentStepIndex + 1, newResponses);
        setTimeout(() => {
            if (nextIndex !== -1) {
                setCurrentStepIndex(nextIndex);
                if (allQuestions[nextIndex].type === 'multiselect') {
                    setMultiSelectValues(newResponses[allQuestions[nextIndex].id] || []);
                }
            } else {
                handleComplete(newResponses);
            }
        }, 200);
    };

    const handleRangeUpdate = (id: string, value: number) => {
        setResponses(prev => ({ ...prev, [id]: value }));
    };

    const handleMultiSelectToggle = (value: string, max: number) => {
        setMultiSelectValues(prev => {
            if (prev.includes(value)) return prev.filter(v => v !== value);
            if (prev.length < max) return [...prev, value];
            return prev;
        });
    };

    const handleComplete = async (finalResponses: Record<string, any>) => {
        setLoading(true);
        setError('');
        try {
            await onCompleteAction({ ...finalResponses, user_type: userType });
        } catch (err) {
            setLoading(false);
            setError(apiErrorMessage(err, t, t('onboarding.error.complete', undefined, 'We could not save your answers. Please try again.')));
        }
    };

    const handleBack = () => {
        setDirection(-1);
        const prevIndex = getPreviousQuestionIndex(currentStepIndex - 1, responses);
        setCurrentStepIndex(prevIndex);
        if (allQuestions[prevIndex].type === 'multiselect') {
            setMultiSelectValues(responses[allQuestions[prevIndex].id] || []);
        }
    };

    if (loading) {
        return (
            <p role="status" className="py-20 text-center text-[15px] text-zinc-600">
                {t('onboarding.processing', undefined, 'Saving your answers...')}
            </p>
        );
    }

    if (!currentQuestion) return null;

    const translationUserType = userType === 'agency' ? 'landlord' : userType;
    const questionText = currentQuestion.question.startsWith('onboarding.questions.')
        ? t(currentQuestion.question, undefined, currentQuestion.question)
        : t(`onboarding.questions.${translationUserType}.${currentQuestion.id}.question`, undefined, currentQuestion.question);

    const slide = reduceMotion ? 0 : 24;

    return (
        <div className="flex flex-col">
            <StepBar steps={steps} label={t('onboarding.progress.label', undefined, 'Your progress')} />
            <p className="mt-3 text-sm text-zinc-600">
                {t('onboarding.step', { current: currentVisibleIndex, total: totalVisibleQuestions }, `Question ${currentVisibleIndex} of ${totalVisibleQuestions}`)}
            </p>

            <AnimatePresence mode="wait" initial={false} custom={direction}>
                <motion.div
                    key={currentQuestion.id}
                    initial={{ opacity: 0, x: direction * slide }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -direction * slide }}
                    transition={{ duration: reduceMotion ? 0 : 0.25 }}
                    className="mt-5"
                >
                    <Card className="sm:!p-8">
                        <h2 ref={headingRef} tabIndex={-1} className="text-[1.6rem] leading-tight text-zinc-950 focus:outline-none sm:text-[2rem]">
                            {questionText}
                        </h2>
                        {currentQuestion.description && (
                            <p className="mt-2 text-[15px] text-zinc-600">
                                {t(currentQuestion.description, undefined, currentQuestion.description)}
                            </p>
                        )}

                        <div className="mt-6">
                            <QuestionRenderer
                                question={currentQuestion}
                                responses={responses}
                                onAnswerAction={handleAnswer}
                                onRangeUpdateAction={handleRangeUpdate}
                                multiSelectValues={multiSelectValues}
                                onMultiSelectToggleAction={handleMultiSelectToggle}
                                sanitizeInputAction={(i) => i.replace(/<[^>]*>?/gm, '')}
                                userType={userType}
                            />
                        </div>

                        <FormAlert message={error} className="mt-5" />

                        <div className="mt-6 flex items-center justify-between gap-3 border-t border-zinc-200 pt-4">
                            {currentStepIndex > 0 ? (
                                <button
                                    type="button"
                                    onClick={handleBack}
                                    className="inline-flex min-h-11 items-center gap-2 rounded-full px-2 text-sm font-semibold text-zinc-700 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                                >
                                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                                    {t('onboarding.back', undefined, 'Back')}
                                </button>
                            ) : <span />}

                            <button
                                type="button"
                                onClick={() => handleAnswer(responses[currentQuestion.id] ?? null)}
                                className="inline-flex min-h-11 items-center rounded-full px-2 text-sm font-semibold text-gold-text underline-offset-4 hover:text-zinc-950 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                            >
                                {t('onboarding.skip', undefined, 'Skip for now')}
                            </button>
                        </div>
                    </Card>
                </motion.div>
            </AnimatePresence>
        </div>
    );
}
