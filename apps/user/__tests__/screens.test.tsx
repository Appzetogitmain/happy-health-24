import ReactTestRenderer from 'react-test-renderer';
import { navigationRef } from '../src/navigation/RootNavigator';
import { serviceOf } from '../src/data/services';
import type { RootStack } from '../src/navigation/routes';
import { finished, open, screen, setUpFakeApp, wait } from './helpers';

setUpFakeApp();

const video = { id: 'HH-20418' };
const ivf = serviceOf('ivf');
/** Every page opened by itself, with words that must be on it. */
const pages: [keyof RootStack, object | undefined, string][] = [
  ['AllServices', undefined, 'Hospitals and insurance'],
  ['Search', undefined, ''],
  ['AddressPicker', undefined, 'Add new address'],
  ['CampDetail', undefined, 'What is included'],
  ['HelpMeBook', undefined, 'voice note'],
  ['ConciergeCart', undefined, '₹928'],
  ['Specialties', undefined, 'General and primary care'],
  ['DoctorList', undefined, 'Show more'],
  ['DoctorList', { speciality: 'child' }, 'Pediatrician'],
  ['DoctorProfile', { id: 'tanvi' }, 'Reg. no.'],
  ['Checkout', { doctorId: 'meera', mode: 'home', day: '2026-12-19', time: '4:00 to 6:00 pm' }, '₹1,500'],
  ['Confirmed', video, 'Booking confirmed'],
  ['BookingDetail', video, 'Doctor confirmed'],
  ['WaitingRoom', video, 'will join soon'],
  ['VideoCall', video, 'Demo picture'],
  ['AudioCall', video, 'demo'],
  ['ChatConsult', video, 'Sample chat'],
  ['ClinicCheckin', video, 'Show this code'],
  ['HomeVisitTracking', { id: 'HH-20407' }, 'Visit start code'],
  ['Prescription', undefined, 'TELMISARTAN'],
  ['RateVisit', video, 'Tap the stars'],
  ['Medicines', undefined, 'Order again'],
  ['PharmacyList', undefined, 'PATEL MEDICALS'],
  ['PharmacyProfile', { id: 'patel' }, 'GJ-VAD-'],
  ['UploadRx', undefined, 'Add a prescription first'],
  ['PharmacyQuotes', undefined, 'nearby shops have replied'],
  ['Generics', undefined, 'No generic'],
  ['Cart', undefined, 'Your cart is empty'],
  ['OrderTracking', { id: 'HH-20411' }, 'Delivery code'],
  ['Refills', undefined, '3 days left'],
  ['LabHome', undefined, 'Histopathology'],
  ['TestDetail', { id: 'fullbody' }, 'Includes 8 checks'],
  ['LabChoose', undefined, 'LIFELINK'],
  ['LabCheckout', { tests: ['cbc', 'lipid'], labId: 'lifelink', atHome: true, day: '2026-12-19', time: '7:00 to 8:00 am' }, '₹814'],
  ['LabTracking', { id: 'HH-20409' }, 'Collection code'],
  ['LabReport', undefined, 'Triglycerides'],
  ['AmbulanceBook', undefined, 'not part of the Government 108'],
  ['VehiclePapers', undefined, 'SEVA AMBULANCE'],
  ['AirAmbulance', undefined, 'several hours'],
  ['FamilyCluster', undefined, 'Son-in-law'],
  ['AddMember', undefined, 'Family is full'],
  ['AcceptInvite', undefined, 'If you accept'],
  ['SosActive', undefined, 'nobody is alerted'],
  ['SosIncoming', undefined, 'needs help'],
  ['LockerGate', undefined, 'Create a 4-digit PIN'],
  ['AddRecord', undefined, 'What is it?'],
  ['RecordView', { id: 'chest' }, 'CITY HOSPITAL'],
  ['ShareRecord', undefined, 'Create a 4-digit PIN'],
  ['ShareHistory', undefined, 'Create a 4-digit PIN'],
  ['Abha', undefined, '14-digit'],
  ['Vaccination', undefined, '16 years'],
  ['ServiceHome', { id: 'equipment' }, 'Used equipment'],
  ['ServiceHome', { id: 'homeicu' }, 'nearest hospital ICU'],
  ['ServiceProvider', { id: 'ivf', providerId: ivf.providers[0]!.id }, 'ART registry'],
  ['Resell', undefined, 'Entire district'],
  ['ResellAdd', undefined, 'Rent out'],
  ['BloodHome', undefined, 'JEEVANDAN'],
  ['BloodBank', { id: 'b1' }, 'Cryoprecipitate'],
  ['Pmjay', undefined, 'Arogya Mitra'],
  ['Hospitals', undefined, 'SAMPLE CIVIL HOSPITAL'],
  ['Mediclaim', undefined, 'Cashless hospitals'],
  ['InsurerList', undefined, 'SAMPLE HEALTH INSURANCE A'],
  ['PolicyForm', { kind: 'new' }, 'Family floater'],
  ['PolicyQuotes', { kind: 'new', insured: 'A', patient: 'Myself' }, 'Waiting period'],
  ['Invoice', video, '₹600'],
  ['Reschedule', video, 'New time'],
  ['CancelBooking', video, 'Your refund'],
  ['RaiseIssue', { id: 'HH-20411' }, 'Wrong or missing item'],
  ['IssueStatus', { id: 'gone' }, 'no longer here'],
  ['Addresses', undefined, 'Pincode'],
  ['Preferences', undefined, 'Senior mode'],
  ['Refunds', undefined, 'Refunds 1'],
  ['HelpSupport', undefined, 'Talk to our care team'],
  ['Legal', undefined, 'My consent'],
  ['LegalText', { doc: 'Ambulance disclaimer' }, 'not the government 108'],
  ['DeleteAccount', undefined, 'This cannot be undone'],
];

it.each([0, 1, 2])('opens every page, part %i', async part => {
  await open(finished);
  const nav = navigationRef as unknown as { navigate: (name: string, params?: object) => void; goBack: () => void };
  for (const [name, params, words] of pages.filter((_, i) => i % 3 === part)) {
    await ReactTestRenderer.act(async () => nav.navigate(name, params));
    await wait(400);
    const shown = screen();
    if (!shown.includes(words)) {
      throw new Error(`${name} does not show "${words}": ${shown.slice(-500)}`);
    }
    await ReactTestRenderer.act(async () => nav.goBack());
    await wait(400);
  }
});
