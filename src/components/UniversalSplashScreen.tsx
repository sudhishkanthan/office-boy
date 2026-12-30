import React, { useState, useEffect, useMemo } from 'react';

export interface UniversalSplashScreenProps {
    /** URL or path to the parent company logo */
    companyLogoSrc?: string;
    /** URL or path to the specific application logo */
    appLogoSrc?: string;
    /** Company name for fallback text/aria */
    companyName?: string;
    /** Application name for fallback text/aria */
    appName?: string;
    /** Background color for Stage 1 (Company branding card) */
    companyBgColor?: string;
    /** Background color for Stage 2 (Application branding card) */
    appBgColor?: string;
    /** Primary accent color (progress bar and status highlights) */
    accentColor?: string;
    /** Fullscreen backdrop background color */
    backdropColor?: string;
    /** External condition indicating app data/database readiness */
    isDataLoaded?: boolean;
    /** Callback fired when splash screen animation & data loading complete */
    onComplete?: () => void;
    /** Duration in ms for Stage 1 (Company logo view). Default: 400ms */
    stage1DurationMs?: number;
    /** Maximum duration in ms before safety forced exit. Default: 1200ms */
    maxDurationMs?: number;
    /** Custom loading status text labels */
    statusLabels?: {
        updating?: string;
        launching?: string;
        loadingData?: string;
        ready?: string;
    };
    /** Enable auto-update listeners for Electron desktop builds. Default: true */
    enableElectronUpdater?: boolean;
    /** Additional container CSS class name */
    className?: string;
}

/**
 * Universal Company Standard Splash Screen Component
 * Designed to fit seamlessly into any React-based application build across the organization.
 */
export const UniversalSplashScreen: React.FC<UniversalSplashScreenProps> = ({
    companyLogoSrc = './Company Logo.png',
    appLogoSrc = './logo2.png',
    companyName = 'Company',
    appName = 'Application',
    companyBgColor = '#121212',
    appBgColor = '#215893',
    accentColor = '#ffd133',
    backdropColor = '#ebebf0',
    isDataLoaded = true,
    onComplete,
    stage1DurationMs = 400,
    maxDurationMs = 1200,
    statusLabels,
    enableElectronUpdater = true,
    className = ''
}) => {
    const [stage, setStage] = useState<1 | 2>(1);
    const [isUpdating, setIsUpdating] = useState(false);
    const [updateProgress, setUpdateProgress] = useState(0);
    const [progress, setProgress] = useState(0);
    const [updateAvailable, setUpdateAvailable] = useState(false);
    const [companyImgError, setCompanyImgError] = useState(false);
    const [appImgError, setAppImgError] = useState(false);
    const [showLoader, setShowLoader] = useState(false);
    
    const cacheBuster = useMemo(() => Date.now(), []);

    // Status label resolve helper
    const updating = statusLabels?.updating ?? 'Updating';
    const launching = statusLabels?.launching ?? 'Launching Workspace';
    const loadingData = statusLabels?.loadingData ?? 'Loading Database';
    const ready = statusLabels?.ready ?? 'Ready';

    // Listen for Electron auto-updater events if present
    useEffect(() => {
        if (!enableElectronUpdater) return;
        const api = (window as any).electronAPI?.updater;
        if (!api) return;

        const cleanups = [
            api.onUpdateAvailable?.((info: any) => {
                setUpdateAvailable(true);
                setIsUpdating(true);
                api.downloadUpdate?.().catch(() => {
                    setIsUpdating(false);
                    setUpdateAvailable(false);
                });
            }),
            api.onDownloadProgress?.((progressData: any) => {
                setIsUpdating(true);
                setUpdateProgress(progressData?.percent || 0);
            }),
            api.onUpdateDownloaded?.(() => {
                api.installUpdate?.().catch(() => {});
            }),
            api.onUpdateNotAvailable?.(() => {
                setUpdateAvailable(false);
                setIsUpdating(false);
            }),
            api.onError?.(() => {
                setIsUpdating(false);
                setUpdateAvailable(false);
            })
        ].filter(Boolean);

        api.checkForUpdates?.().catch(() => {});

        return () => {
            cleanups.forEach((cleanup) => typeof cleanup === 'function' && cleanup());
        };
    }, [enableElectronUpdater]);

    // Stage 1 -> Stage 2 transition timer
    useEffect(() => {
        if (stage === 1) {
            const timer = setTimeout(() => setStage(2), stage1DurationMs);
            return () => clearTimeout(timer);
        }
    }, [stage, stage1DurationMs]);

    // Loader visibility delay in Stage 2
    useEffect(() => {
        if (stage === 2) {
            const timer = setTimeout(() => setShowLoader(true), 150);
            return () => clearTimeout(timer);
        }
        setShowLoader(false);
    }, [stage]);

    // Safety timeout to guarantee app boot sequence never hangs indefinitely
    useEffect(() => {
        const safetyTimer = setTimeout(() => {
            if (!isUpdating && !updateAvailable && onComplete) {
                onComplete();
            }
        }, maxDurationMs);
        return () => clearTimeout(safetyTimer);
    }, [isUpdating, updateAvailable, onComplete, maxDurationMs]);

    // Triggers onComplete when stage 2, progress 100%, and data loaded
    useEffect(() => {
        if (stage === 2 && !isUpdating && !updateAvailable && progress >= 100 && isDataLoaded) {
            if (onComplete) {
                onComplete();
            }
        }
    }, [stage, progress, isDataLoaded, isUpdating, updateAvailable, onComplete]);

    // Simulate standard boot progress bar
    useEffect(() => {
        if (stage === 2 && !isUpdating && !updateAvailable) {
            const intervalTime = 20;
            const totalDuration = 400;
            const increment = (100 / totalDuration) * intervalTime;

            const timer = setInterval(() => {
                setProgress((prev) => {
                    if (prev >= 100) {
                        clearInterval(timer);
                        return 100;
                    }
                    return prev + increment;
                });
            }, intervalTime);

            return () => clearInterval(timer);
        }
    }, [stage, isUpdating, updateAvailable]);

    const getStatusText = () => {
        if (isUpdating || updateAvailable) return updating;
        if (progress < 100) return launching;
        if (!isDataLoaded) return loadingData;
        return ready;
    };

    const activeProgress = isUpdating ? updateProgress : progress;

    return (
        <div
            className={`fixed inset-0 z-50 flex items-center justify-center transition-colors duration-500 react-splash-screen ${className}`}
            style={{
                backgroundColor: backdropColor,
                fontFamily: "'Product Sans', 'Google Sans', 'Plus Jakarta Sans', system-ui, sans-serif"
            }}
        >
            {/* STAGE 1: Corporate Brand View */}
            {stage === 1 && (
                <div
                    className="w-[380px] h-[220px] rounded-xl shadow-2xl flex items-center justify-center p-8 border border-white/5 relative overflow-hidden transition-all duration-500 animate-in zoom-in-95"
                    style={{ backgroundColor: companyBgColor }}
                >
                    {!companyImgError ? (
                        <img
                            src={`${companyLogoSrc}?t=${cacheBuster}`}
                            alt={companyName}
                            className="w-auto h-auto max-h-28 object-contain z-10"
                            style={{ imageRendering: '-webkit-optimize-contrast' as any }}
                            onError={() => setCompanyImgError(true)}
                        />
                    ) : (
                        <div className="flex flex-col items-center justify-center text-white space-y-2">
                            <svg className="w-12 h-12 text-white/80" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 21h16.5M4.5 3h15M5.25 3v18m13.5-18v18M9 6.75h1.5s1.5.006 1.5 1.5M9 10.5h1.5s1.5.006 1.5 1.5M9 14.25h1.5s1.5.006 1.5 1.5M9 18h1.5s1.5.006 1.5 1.5" />
                            </svg>
                            <span className="text-xl font-bold tracking-wider uppercase text-white/90">{companyName}</span>
                        </div>
                    )}
                </div>
            )}

            {/* STAGE 2: Application Brand & Loader View */}
            {stage === 2 && (
                <div
                    className="w-[380px] h-[220px] rounded-xl shadow-2xl flex flex-col items-center justify-between p-8 border border-white/5 relative overflow-hidden transition-all duration-500 animate-in zoom-in-95"
                    style={{ backgroundColor: appBgColor }}
                >
                    {/* Glowing background ambient lighting */}
                    <div className="absolute -top-24 -right-24 w-48 h-48 bg-white/5 rounded-full blur-2xl pointer-events-none" />

                    <div className="flex flex-col items-center justify-center h-full w-full relative">
                        {!appImgError ? (
                            <img
                                src={`${appLogoSrc}?t=${cacheBuster}`}
                                alt={appName}
                                className="w-auto h-16 object-contain transition-opacity duration-700"
                                style={{ imageRendering: '-webkit-optimize-contrast' as any }}
                                onError={() => setAppImgError(true)}
                            />
                        ) : (
                            <div className="flex flex-col items-center text-white space-y-1">
                                <span className="text-2xl font-black tracking-tight">{appName}</span>
                                <span className="text-[10px] tracking-widest uppercase text-white/60">{companyName} enterprise</span>
                            </div>
                        )}

                        {/* Loading status indicator */}
                        <div
                            className={`absolute bottom-5 flex flex-col items-center text-center select-none transition-all duration-700 ease-out ${
                                showLoader || isUpdating ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2 pointer-events-none'
                            }`}
                        >
                            <span
                                className="text-[9px] font-black uppercase tracking-wider leading-none animate-pulse"
                                style={{ color: accentColor }}
                            >
                                {getStatusText()}
                            </span>
                            <span className="font-mono text-[9px] text-white/60 mt-1 leading-none">
                                {Math.round(activeProgress)}%
                            </span>
                        </div>

                        {/* Progress Bar */}
                        <div
                            className={`absolute bottom-0 left-0 right-0 h-1 bg-white/10 overflow-hidden transition-all duration-500 ease-out ${
                                showLoader || isUpdating ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1 pointer-events-none'
                            }`}
                        >
                            <div
                                className="h-full transition-all duration-300 ease-out"
                                style={{
                                    width: `${Math.round(activeProgress)}%`,
                                    backgroundColor: accentColor
                                }}
                            />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default UniversalSplashScreen;
