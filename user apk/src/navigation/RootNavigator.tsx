import React, { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import {
  createNavigationContainerRef,
  DefaultTheme,
  NavigationContainer,
  StackActions,
  type NavigationState,
} from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Bell, CalendarDays, FolderPlus, House, User, type LucideIcon } from '@shared/icons';
import { colors, isDark, size, themed } from '@shared/theme';
import { T } from '@shared/components/ui';
import { useSession } from '../store/session';
import { ConsentScreen } from '../screens/Consent';
import { HomeScreen } from '../screens/Home';
import { IntroScreen } from '../screens/Intro';
import { LanguageScreen } from '../screens/Language';
import { LoginScreen } from '../screens/Login';
import { OtpScreen } from '../screens/Otp';
import { PermissionsScreen } from '../screens/Permissions';
import { ProfileSetupScreen } from '../screens/ProfileSetup';
import { QuickUnlockScreen } from '../screens/QuickUnlock';
import { SplashScreen } from '../screens/Splash';
import { EmailLoginScreen } from '../screens/EmailLogin';
import { AbhaScreen, VaccinationScreen } from '../screens/HealthExtras';
import { AmbulanceBookScreen } from '../screens/AmbulanceBook';
import { LockerTab } from '../screens/LockerArea';
import { BookingsTab } from '../screens/BookingArea';
import { AccountTab, AlertsTab } from '../screens/AccountArea';
import * as HomeArea from '../screens/HomeArea';
import * as DoctorArea from '../screens/DoctorArea';
import * as MedicineArea from '../screens/MedicineArea';
import * as LabArea from '../screens/LabArea';
import * as AmbulanceArea from '../screens/AmbulanceArea';
import * as FamilyArea from '../screens/FamilyArea';
import * as LockerArea from '../screens/LockerArea';
import * as BookingArea from '../screens/BookingArea';
import * as ServiceArea from '../screens/ServiceArea';
import * as ResellArea from '../screens/ResellArea';
import * as BloodArea from '../screens/BloodArea';
import * as DirectoryArea from '../screens/DirectoryArea';
import * as MediclaimArea from '../screens/MediclaimArea';
import * as AccountArea from '../screens/AccountArea';
import type { RootStack, Tabs } from './routes';

type TabName = keyof Tabs;
const icons: Record<TabName, LucideIcon> = {
  home: House,
  bookings: CalendarDays,
  locker: FolderPlus,
  alerts: Bell,
  account: User,
};

/**
 * Flat bar with a line under the open tab. The SOW wants it on every page, so it sits under
 * the whole app and not only under the five tabs.
 */
function MenuBar({ tab, onOpen }: { tab: TabName; onOpen: (name: TabName) => void }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom }]} accessibilityRole="tablist">
      {(Object.keys(icons) as TabName[]).map(name => {
        const on = tab === name;
        const Icon = icons[name];
        const color = on ? colors.link : colors.sub;
        return (
          <Pressable
            key={name}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={t(`tabs.${name}`)}
            style={styles.tab}
            onPress={() => onOpen(name)}>
            <Icon size={21} color={color} strokeWidth={on ? 2.2 : 1.8} />
            <T size={11} weight={on ? 700 : 500} color={color} numberOfLines={1} maxFontSizeMultiplier={1.2}>
              {t(`tabs.${name}`)}
            </T>
            {on ? <View style={styles.underline} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const Tab = createBottomTabNavigator<Tabs>();
const noBar = () => null;

function MainTabs() {
  return (
    <Tab.Navigator tabBar={noBar} screenOptions={{ headerShown: false }}>
      <Tab.Screen name="home" component={HomeScreen} />
      <Tab.Screen name="bookings" component={BookingsTab} />
      <Tab.Screen name="locker" component={LockerTab} />
      <Tab.Screen name="alerts" component={AlertsTab} />
      <Tab.Screen name="account" component={AccountTab} />
    </Tab.Navigator>
  );
}

const Stack = createNativeStackNavigator<RootStack>();
export const navigationRef = createNavigationContainerRef<RootStack>();
const theme = () => ({
  ...DefaultTheme,
  dark: isDark(),
  colors: { ...DefaultTheme.colors, background: colors.bg, card: colors.surface, text: colors.ink, primary: colors.link },
});

/** Setup, calls and emergencies use the whole screen. */
const noMenu = new Set<string>([
  'Splash',
  'Language',
  'Intro',
  'Login',
  'EmailLogin',
  'Otp',
  'Consent',
  'ProfileSetup',
  'Permissions',
  'QuickUnlock',
  'VideoCall',
  'AudioCall',
  'SosCountdown',
  'SosActive',
  'SosIncoming',
]);
type Place = { tab: TabName; menu: boolean };
/** Which tab is marked, and whether the menu shows. A page opened from a tab keeps that tab marked. */
export function placeOf(state: NavigationState | undefined): Place {
  const main = state?.routes.find(x => x.name === 'Main');
  const tabs = main?.state;
  const tab = (tabs?.routes[tabs.index ?? 0]?.name ?? 'home') as TabName;
  return { tab, menu: !!main && !noMenu.has(state?.routes[state.index]?.name ?? '') };
}

/** `kept` holds the open pages, so that changing the theme does not send the person back to the start. */
export function RootNavigator({ kept }: { kept: { current: NavigationState | undefined } }) {
  const insets = useSafeAreaInsets();
  const [place, setPlace] = useState<Place>(() => placeOf(kept.current));
  const follow = (state: NavigationState | undefined) => {
    kept.current = state;
    const next = placeOf(state);
    setPlace(old => (old.tab === next.tab && old.menu === next.menu ? old : next));
  };
  const { session } = useSession();
  const wasIn = useRef(false);

  // Logging out anywhere returns to the login screen with no way back.
  useEffect(() => {
    if (wasIn.current && !session.verified && navigationRef.isReady()) {
      navigationRef.reset({ index: 0, routes: [{ name: 'Login' }] });
    }
    wasIn.current = session.verified;
  }, [session.verified]);

  return (
    <NavigationContainer
      ref={navigationRef}
      theme={theme()}
      initialState={kept.current}
      onReady={() => follow(navigationRef.getRootState())}
      onStateChange={follow}>
      <View style={styles.app}>
        {/* The menu already covers the gesture area, so pages above it must not leave room for it again. */}
        <SafeAreaInsetsContext.Provider value={place.menu ? { ...insets, bottom: 0 } : insets}>
          <View style={styles.pages}>
            <Stack.Navigator
              initialRouteName="Splash"
              screenOptions={{ headerShown: false, animation: 'slide_from_right', contentStyle: { backgroundColor: colors.bg } }}>
              <Stack.Screen name="Splash" component={SplashScreen} options={{ animation: 'fade' }} />
              <Stack.Screen name="Language" component={LanguageScreen} options={{ animation: 'fade' }} />
              <Stack.Screen name="Intro" component={IntroScreen} />
              <Stack.Screen name="Login" component={LoginScreen} />
              <Stack.Screen name="EmailLogin" component={EmailLoginScreen} />
              <Stack.Screen name="Otp" component={OtpScreen} />
              <Stack.Screen name="Consent" component={ConsentScreen} />
              <Stack.Screen name="ProfileSetup" component={ProfileSetupScreen} />
              <Stack.Screen name="Permissions" component={PermissionsScreen} />
              <Stack.Screen name="QuickUnlock" component={QuickUnlockScreen} />
              <Stack.Screen name="Main" component={MainTabs} options={{ animation: 'fade' }} />
              {/* Home */}
              <Stack.Screen name="AllServices" component={HomeArea.AllServicesScreen} />
              <Stack.Screen name="Search" component={HomeArea.SearchScreen} />
              <Stack.Screen name="AddressPicker" component={HomeArea.AddressPickerScreen} />
              <Stack.Screen name="CampDetail" component={HomeArea.CampDetailScreen} />
              <Stack.Screen name="CampPass" component={HomeArea.CampPassScreen} />
              <Stack.Screen name="HelpMeBook" component={HomeArea.HelpMeBookScreen} />
              <Stack.Screen name="ConciergeCart" component={HomeArea.ConciergeCartScreen} />
              {/* Doctor */}
              <Stack.Screen name="Specialties" component={DoctorArea.SpecialtiesScreen} />
              <Stack.Screen name="DoctorList" component={DoctorArea.DoctorListScreen} />
              <Stack.Screen name="DoctorProfile" component={DoctorArea.DoctorProfileScreen} />
              <Stack.Screen name="Checkout" component={DoctorArea.CheckoutScreen} />
              <Stack.Screen name="Confirmed" component={DoctorArea.ConfirmedScreen} />
              <Stack.Screen name="WaitingRoom" component={DoctorArea.WaitingRoomScreen} />
              <Stack.Screen name="VideoCall" component={DoctorArea.VideoCallScreen} options={{ animation: 'fade' }} />
              <Stack.Screen name="AudioCall" component={DoctorArea.AudioCallScreen} options={{ animation: 'fade' }} />
              <Stack.Screen name="ChatConsult" component={DoctorArea.ChatConsultScreen} />
              <Stack.Screen name="ClinicCheckin" component={DoctorArea.ClinicCheckinScreen} />
              <Stack.Screen name="HomeVisitTracking" component={DoctorArea.HomeVisitTrackingScreen} />
              <Stack.Screen name="Prescription" component={DoctorArea.PrescriptionScreen} />
              <Stack.Screen name="RateVisit" component={DoctorArea.RateVisitScreen} />
              {/* Medicine */}
              <Stack.Screen name="Medicines" component={MedicineArea.MedicinesScreen} />
              <Stack.Screen name="PharmacyList" component={MedicineArea.PharmacyListScreen} />
              <Stack.Screen name="PharmacyProfile" component={MedicineArea.PharmacyProfileScreen} />
              <Stack.Screen name="UploadRx" component={MedicineArea.UploadRxScreen} />
              <Stack.Screen name="PharmacyQuotes" component={MedicineArea.PharmacyQuotesScreen} />
              <Stack.Screen name="Generics" component={MedicineArea.GenericsScreen} />
              <Stack.Screen name="Cart" component={MedicineArea.CartScreen} />
              <Stack.Screen name="OrderTracking" component={MedicineArea.OrderTrackingScreen} />
              <Stack.Screen name="Refills" component={MedicineArea.RefillsScreen} />
              {/* Lab */}
              <Stack.Screen name="LabHome" component={LabArea.LabHomeScreen} />
              <Stack.Screen name="TestDetail" component={LabArea.TestDetailScreen} />
              <Stack.Screen name="LabChoose" component={LabArea.LabChooseScreen} />
              <Stack.Screen name="LabCheckout" component={LabArea.LabCheckoutScreen} />
              <Stack.Screen name="LabTracking" component={LabArea.LabTrackingScreen} />
              <Stack.Screen name="LabReport" component={LabArea.LabReportScreen} />
              {/* Ambulance */}
              <Stack.Screen name="AmbulanceBook" component={AmbulanceBookScreen} />
              <Stack.Screen name="FindingVehicle" component={AmbulanceArea.FindingVehicleScreen} />
              <Stack.Screen name="AmbulanceLive" component={AmbulanceArea.AmbulanceLiveScreen} />
              <Stack.Screen name="VehiclePapers" component={AmbulanceArea.VehiclePapersScreen} />
              <Stack.Screen name="TripReceipt" component={AmbulanceArea.TripReceiptScreen} />
              <Stack.Screen name="AirAmbulance" component={AmbulanceArea.AirAmbulanceScreen} />
              {/* Family */}
              <Stack.Screen name="FamilyCluster" component={FamilyArea.FamilyClusterScreen} />
              <Stack.Screen name="AddMember" component={FamilyArea.AddMemberScreen} />
              <Stack.Screen name="AcceptInvite" component={FamilyArea.AcceptInviteScreen} />
              <Stack.Screen name="SosCountdown" component={FamilyArea.SosCountdownScreen} options={{ animation: 'fade' }} />
              <Stack.Screen name="SosActive" component={FamilyArea.SosActiveScreen} options={{ animation: 'fade' }} />
              <Stack.Screen name="SosIncoming" component={FamilyArea.SosIncomingScreen} />
              {/* Locker */}
              <Stack.Screen name="LockerGate" component={LockerArea.LockerGateScreen} />
              <Stack.Screen name="AddRecord" component={LockerArea.AddRecordScreen} />
              <Stack.Screen name="RecordView" component={LockerArea.RecordViewScreen} />
              <Stack.Screen name="ShareRecord" component={LockerArea.ShareRecordScreen} />
              <Stack.Screen name="ShareHistory" component={LockerArea.ShareHistoryScreen} />
              <Stack.Screen name="Vaccination" component={VaccinationScreen} />
              <Stack.Screen name="Abha" component={AbhaScreen} />
              {/* Booking */}
              <Stack.Screen name="BookingDetail" component={BookingArea.BookingDetailScreen} />
              <Stack.Screen name="Invoice" component={BookingArea.InvoiceScreen} />
              <Stack.Screen name="Reschedule" component={BookingArea.RescheduleScreen} />
              <Stack.Screen name="CancelBooking" component={BookingArea.CancelBookingScreen} />
              <Stack.Screen name="RaiseIssue" component={BookingArea.RaiseIssueScreen} />
              <Stack.Screen name="IssueStatus" component={BookingArea.IssueStatusScreen} />
              {/* Account */}
              <Stack.Screen name="Addresses" component={AccountArea.AddressesScreen} />
              <Stack.Screen name="Preferences" component={AccountArea.PreferencesScreen} />
              <Stack.Screen name="Refunds" component={AccountArea.RefundsScreen} />
              <Stack.Screen name="HelpSupport" component={AccountArea.HelpSupportScreen} />
              <Stack.Screen name="Legal" component={AccountArea.LegalScreen} />
              <Stack.Screen name="LegalText" component={AccountArea.LegalTextScreen} />
              <Stack.Screen name="DeleteAccount" component={AccountArea.DeleteAccountScreen} />
              {/* Service */}
              <Stack.Screen name="ServiceHome" component={ServiceArea.ServiceHomeScreen} />
              <Stack.Screen name="ServiceProvider" component={ServiceArea.ServiceProviderScreen} />
              <Stack.Screen name="ServiceBook" component={ServiceArea.ServiceBookScreen} />
              <Stack.Screen name="ServiceTrack" component={ServiceArea.ServiceTrackScreen} />
              {/* Resell */}
              <Stack.Screen name="Resell" component={ResellArea.ResellScreen} />
              <Stack.Screen name="ResellAdd" component={ResellArea.ResellAddScreen} />
              <Stack.Screen name="ResellItem" component={ResellArea.ResellItemScreen} />
              <Stack.Screen name="ResellTrack" component={ResellArea.ResellTrackScreen} />
              {/* Blood */}
              <Stack.Screen name="BloodHome" component={BloodArea.BloodHomeScreen} />
              <Stack.Screen name="BloodBank" component={BloodArea.BloodBankScreen} />
              <Stack.Screen name="BloodRequest" component={BloodArea.BloodRequestScreen} />
              <Stack.Screen name="BloodStatus" component={BloodArea.BloodStatusScreen} />
              <Stack.Screen name="BloodDonor" component={BloodArea.BloodDonorScreen} />
              <Stack.Screen name="PersonChat" component={BloodArea.PersonChatScreen} />
              {/* Directory */}
              <Stack.Screen name="Pmjay" component={DirectoryArea.PmjayScreen} />
              <Stack.Screen name="Hospitals" component={DirectoryArea.HospitalsScreen} />
              {/* Mediclaim */}
              <Stack.Screen name="Mediclaim" component={MediclaimArea.MediclaimScreen} />
              <Stack.Screen name="InsurerList" component={MediclaimArea.InsurerListScreen} />
              <Stack.Screen name="PolicyForm" component={MediclaimArea.PolicyFormScreen} />
              <Stack.Screen name="PolicyQuotes" component={MediclaimArea.PolicyQuotesScreen} />
              <Stack.Screen name="PolicyStatus" component={MediclaimArea.PolicyStatusScreen} />
            </Stack.Navigator>
          </View>
        </SafeAreaInsetsContext.Provider>
        {place.menu ? (
          <MenuBar tab={place.tab} onOpen={name => navigationRef.dispatch(StackActions.popTo('Main', { screen: name }))} />
        ) : null}
      </View>
    </NavigationContainer>
  );
}

const styles = themed(() => ({
  app: { flex: 1, backgroundColor: colors.bg },
  pages: { flex: 1 },
  bar: { flexDirection: 'row', backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.line },
  tab: { flex: 1, height: size.tabBar, alignItems: 'center', paddingTop: 8, gap: 3 },
  underline: {
    position: 'absolute',
    bottom: 0,
    width: 32,
    height: 3,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    backgroundColor: colors.primary,
  },
}));
