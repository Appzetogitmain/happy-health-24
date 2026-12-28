import { Platform } from 'react-native';

export const riderAuthTheme = {
  primaryTeal: '#0E6E85',
  secondaryTeal: '#1B8DA3',
  cyanWave: '#3CB5C7',
  lightCyanWave: '#89DCE6',
  surfaceCenter: '#F8FCFD',
  cardBg: '#FFFFFF',
  cardBorder: '#E2EEF1',
  brandRed: '#E51C23',
  fabBlue: '#007BFF',
  textPrimary: '#0F2A33',
  textSecondary: '#5A717A',
  placeholder: '#8FA3AC',
  segmentTrack: '#EAF3F6',
  goodGreen: '#0A7A43',
  goodTint: '#E3F4EA',
  errorRed: '#C62828',
  errorTint: '#FDECEC',
  roadAsphalt: '#263746',
  roadShoulder: '#3A4E5E',
  white: '#FFFFFF',
  cardShadow: Platform.select({
    ios: {
      shadowColor: '#0E6E85',
      shadowOpacity: 0.08,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 4 },
    },
    android: {
      elevation: 3,
    },
    default: {},
  }),
} as const;

export type AuthLocale = 'en' | 'hi';
export type FleetMode = 'scooter' | 'ambulance' | 'both';
export type VehicleOption = 'Scooter' | 'Bike' | 'Ambulance' | 'Van';

export const VEHICLE_OPTIONS: readonly VehicleOption[] = ['Scooter', 'Bike', 'Ambulance', 'Van'];

export const authCopy: Record<
  AuthLocale,
  {
    brandSubtitle: string;
    welcomeBack: string;
    createAccount: string;
    signInCaption: string;
    registerCaption: string;
    signIn: string;
    register: string;
    emailLabel: string;
    emailPlaceholder: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    rememberMe: string;
    forgotPassword: string;
    loginBtn: string;
    invalidEmailOrPassword: string;
    resetSentTitle: string;
    mobileLabel: string;
    mobilePlaceholder: string;
    fullNameLabel: string;
    fullNamePlaceholder: string;
    vehicleLabel: string;
    getCode: string;
    continueBtn: string;
    trustBadge: string;
    termsText: string;
    invalidPhone: string;
    invalidName: string;
    otpTitle: string;
    otpSubtitle: string;
    useDemoOtp: string;
    verifyOtp: string;
    resendIn: string;
    resendNow: string;
    invalidOtp: string;
    cancel: string;
    onlineTitle: string;
    onlineSubtitle: string;
    vehicleSelected: string;
    openDashboard: string;
    logoutReset: string;
    settingsTitle: string;
    demoMode: string;
    demoModeDesc: string;
    fleetMode: string;
    reducedMotion: string;
    reducedMotionDesc: string;
    done: string;
    vehicles: Record<VehicleOption, string>;
    fleetModes: Record<FleetMode, string>;
  }
> = {
  en: {
    brandSubtitle: 'Happy Health 24 Rider',
    welcomeBack: 'Welcome back',
    createAccount: 'Join Rider Fleet',
    signInCaption: 'Sign in with your Partner-issued email & password',
    registerCaption: 'Register your rider profile to get started',
    signIn: 'Sign in',
    register: 'Register',
    emailLabel: 'Email / Login ID',
    emailPlaceholder: 'rider@hh24.in or RDR-PHARM-01',
    passwordLabel: 'Password',
    passwordPlaceholder: 'Enter your password',
    rememberMe: 'Remember me',
    forgotPassword: 'Forgot password?',
    loginBtn: '→ Sign in',
    invalidEmailOrPassword: 'Please enter a valid Email / Login ID and password.',
    resetSentTitle: 'Reset link sent to your Partner & email.',
    mobileLabel: 'Mobile Number',
    mobilePlaceholder: '98250 55512',
    fullNameLabel: 'Full Name',
    fullNamePlaceholder: 'Enter your full name',
    vehicleLabel: 'Vehicle Type',
    getCode: '→ Get code',
    continueBtn: '→ Continue',
    trustBadge: 'Secure OTP login · Demo mode',
    termsText: 'By continuing, you agree to Rider Terms & Privacy Policy.',
    invalidPhone: 'Enter a valid 10-digit Indian mobile number (starts with 6–9).',
    invalidName: 'Please enter your full name (at least 3 characters).',
    otpTitle: 'Verify OTP',
    otpSubtitle: 'Enter the 4-digit code sent to +91',
    useDemoOtp: 'Use Demo OTP: 1234',
    verifyOtp: 'Verify & Continue',
    resendIn: 'Resend code in',
    resendNow: 'Resend code',
    invalidOtp: 'Invalid OTP. Please enter 1234 in Demo Mode.',
    cancel: 'Cancel',
    onlineTitle: "You're Online!",
    onlineSubtitle: 'Your Happy Health 24 Rider profile is verified and ready for dispatch.',
    vehicleSelected: 'Assigned Vehicle',
    openDashboard: 'Go to Rider Dashboard',
    logoutReset: 'Reset / Log out',
    settingsTitle: 'Rider Preview Settings',
    demoMode: 'Demo Mode',
    demoModeDesc: 'Accepts demo OTP 1234 without backend SMS',
    fleetMode: 'Bottom Fleet Mode',
    reducedMotion: 'Reduced Motion',
    reducedMotionDesc: 'Pauses background wave and road animations',
    done: 'Done',
    vehicles: {
      Scooter: 'Scooter',
      Bike: 'Bike',
      Ambulance: 'Ambulance',
      Van: 'Van',
    },
    fleetModes: {
      scooter: 'Scooter',
      ambulance: 'Ambulance',
      both: 'Both',
    },
  },
  hi: {
    brandSubtitle: 'हैप्पी हेल्थ 24 राइडर',
    welcomeBack: 'वापसी पर स्वागत है',
    createAccount: 'राइडर फ़्लीट से जुड़ें',
    signInCaption: 'अपने पार्टनर द्वारा दिए गए ईमेल और पासवर्ड से साइन इन करें',
    registerCaption: 'शुरू करने के लिए अपना राइडर प्रोफ़ाइल पंजीकृत करें',
    signIn: 'साइन इन',
    register: 'रजिस्टर',
    emailLabel: 'ईमेल / लॉगिन आईडी',
    emailPlaceholder: 'rider@hh24.in या RDR-PHARM-01',
    passwordLabel: 'पासवर्ड',
    passwordPlaceholder: 'अपना पासवर्ड दर्ज करें',
    rememberMe: 'मुझे याद रखें',
    forgotPassword: 'पासवर्ड भूल गए?',
    loginBtn: '→ साइन इन करें',
    invalidEmailOrPassword: 'कृपया ईमेल / लॉगिन आईडी और पासवर्ड दर्ज करें।',
    resetSentTitle: 'रीसेट लिंक आपके पार्टनर और ईमेल पर भेजा गया।',
    mobileLabel: 'मोबाइल नंबर',
    mobilePlaceholder: '98250 55512',
    fullNameLabel: 'पूरा नाम',
    fullNamePlaceholder: 'अपना पूरा नाम दर्ज करें',
    vehicleLabel: 'वाहन का प्रकार',
    getCode: '→ कोड प्राप्त करें',
    continueBtn: '→ आगे बढ़ें',
    trustBadge: 'सुरक्षित OTP लॉगिन · डेमो मोड',
    termsText: 'आगे बढ़कर, आप राइडर नियम और गोपनीयता नीति से सहमत होते हैं।',
    invalidPhone: 'कृपया सही 10-अंकीय भारतीय मोबाइल नंबर दर्ज करें (6–9 से शुरू)।',
    invalidName: 'कृपया अपना पूरा नाम दर्ज करें (कम से कम 3 अक्षर)।',
    otpTitle: 'OTP सत्यापित करें',
    otpSubtitle: '+91 पर भेजा गया 4-अंकीय कोड दर्ज करें',
    useDemoOtp: 'डेमो OTP उपयोग करें: 1234',
    verifyOtp: 'सत्यापित करें और आगे बढ़ें',
    resendIn: 'कोड पुनः भेजें',
    resendNow: 'कोड पुनः भेजें',
    invalidOtp: 'अमान्य OTP। डेमो मोड में कृपया 1234 दर्ज करें।',
    cancel: 'रद्द करें',
    onlineTitle: 'आप ऑनलाइन हैं!',
    onlineSubtitle: 'आपका हैप्पी हेल्थ 24 राइडर प्रोफ़ाइल सत्यापित है और सेवा के लिए तैयार है।',
    vehicleSelected: 'चयनित वाहन',
    openDashboard: 'राइडर डैशबोर्ड पर जाएं',
    logoutReset: 'रीसेट / लॉग आउट',
    settingsTitle: 'राइडर प्रीव्यू सेटिंग्स',
    demoMode: 'डेमो मोड',
    demoModeDesc: 'बिना SMS के डेमो OTP 1234 स्वीकार करता है',
    fleetMode: 'फ़्लीट एनीमेशन',
    reducedMotion: 'कम मोशन',
    reducedMotionDesc: 'बैकग्राउंड वेव और सड़क एनीमेशन रोकें',
    done: 'हो गया',
    vehicles: {
      Scooter: 'स्कूटर',
      Bike: 'बाइक',
      Ambulance: 'एम्बुलेंस',
      Van: 'वैन',
    },
    fleetModes: {
      scooter: 'स्कूटर',
      ambulance: 'एम्बुलेंस',
      both: 'दोनों',
    },
  },
};
