import React from 'react';
import { Capacitor } from '@capacitor/core';
import { UniversalSplashScreen, UniversalSplashScreenProps } from './UniversalSplashScreen';
import MobileSplashScreen from '../mobile/MobileSplashScreen';

export interface SplashScreenProps {
    isDataLoaded: boolean;
    onComplete: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ isDataLoaded, onComplete }) => {
    const isMobile = Capacitor.isNativePlatform() || 
        (typeof window !== 'undefined' && (
            window.location.hash === '#runner' || 
            window.location.hash.includes('mobile') || 
            (window.innerWidth <= 768 && window.innerHeight > window.innerWidth)
        ));

    if (isMobile) {
        return (
            <MobileSplashScreen 
                isDataLoaded={isDataLoaded} 
                onComplete={onComplete} 
            />
        );
    }

    return (
        <UniversalSplashScreen
            companyLogoSrc="./Company Logo.png"
            appLogoSrc="./logo2.png"
            companyName="FinGlow"
            appName="Office Boy"
            companyBgColor="#121212"
            appBgColor="#215893"
            accentColor="#ffd133"
            backdropColor="#ebebf0"
            isDataLoaded={isDataLoaded}
            onComplete={onComplete}
            enableElectronUpdater={true}
        />
    );
};

export { UniversalSplashScreen };
export type { UniversalSplashScreenProps };

