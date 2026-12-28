import AsyncStorage from '@react-native-async-storage/async-storage';
import ReactTestRenderer from 'react-test-renderer';
import { headerBandPaths } from '../src/screens/Home';
import { finished, open, press, pressStart, root, screen, tick, type, setUpFakeApp, wait } from './helpers';

const { act } = ReactTestRenderer;
setUpFakeApp();

it('takes a new person from language to Home', async () => {
  await open(null);
  expect(screen()).toContain('Choose your language');
  await press('Continue');
  await press('Skip');

  await press('Get code');
  expect(screen()).toContain('Enter a 10-digit mobile number');
  await type('Mobile number', '+91 98250 55512');
  await press('Get code');
  expect(screen()).toContain('Sent to +91 98250 55512');
  await type('Verification code', '12345');
  expect(screen()).toContain('Enter the 6-digit code');
  await type('Verification code', '123456'); // goes on by itself
  await wait(800);

  expect(screen()).toContain('Tick the three needed items');
  await expect(press('Agree and continue')).rejects.toThrow('No button');
  await tick('Terms of use');
  await tick('Share details');
  await tick('I am 18');
  await press('Agree and continue');

  await press('Continue');
  expect(screen()).toContain('Enter your full name');
  await type('Full name', 'Mahesh Patel');
  await type('Date of birth', '14081962');
  await press('Male');
  await press('Continue');

  expect(screen()).toContain('Find nearby doctors');
  await press('Continue');
  await press('Not now');
  expect(screen()).toContain('Find a doctor for');

  const saved = JSON.parse((await AsyncStorage.getItem('session.v1'))!);
  expect(saved.profile).toMatchObject({ name: 'MAHESH PATEL', dob: '1962-08-14', gender: 'male' });
  expect(saved.consent).toMatchObject({ terms: true, whatsapp: false, offers: false, version: 1 });
});

it('logs in with email, and never stores the password', async () => {
  await open(JSON.stringify({ language: 'en', introSeen: true }));
  await press('Use email and password');
  await press('Log in');
  expect(screen()).toContain('Check the email address');
  await type('Email', 'mahesh@example.com');
  await type('Password', 'secret-123');
  await press('Log in');
  expect(screen()).toContain('Your data, your choice');
  expect(await AsyncStorage.getItem('session.v1')).not.toContain('secret-123');
});

it('opens Home for someone who finished setup, and logging out clears everything', async () => {
  await open(finished);
  expect(screen()).toContain('Ambulance 108');
  await press('Account');
  await press('Edit');
  await type('Full name', 'Mahesh B Patel');
  await press('Save');
  expect(screen()).toContain('MAHESH B PATEL');
  await press('Log out', 800).catch(async () => {
    const row = root().findAll(n => typeof n.props.onPress === 'function' && n.findAll(x => x.props.children === 'Log out').length > 0);
    await act(async () => {
      row[row.length - 1]!.props.onPress();
    });
    await wait(800);
  });
  expect(screen()).toContain('Enter your mobile number');
  expect(JSON.parse((await AsyncStorage.getItem('session.v1'))!)).not.toHaveProperty('profile');
});

it('switches the app to Gujarati at once', async () => {
  await open(null);
  const tile = root().findAll(n => n.props.accessibilityLabel === 'ગુજરાતી, Gujarati' && !!n.props.onPress)[0]!;
  await act(async () => {
    tile.props.onPress();
  });
  expect(screen()).toContain('તમારી ભાષા પસંદ કરો');
});

it('still opens when the saved data is damaged', async () => {
  await open('{broken');
  expect(screen()).toContain('Choose your language');
});

it('builds continuous header ribbon paths and rounded bottom clip across both header bands', () => {
  const top = headerBandPaths(400, 52, 104, 0, 0);
  const bottom = headerBandPaths(400, 52, 104, 52, 26);
  expect(top.clip).toBe('');
  expect(top.border).toBe('');
  expect(top.aqua).toContain('392,0');
  expect(bottom.aqua).toContain('392,-52');
  expect(bottom.primary).toContain('306,52');
  expect(bottom.clip).toContain('A26,26 0 0 1 374,52');
  expect(bottom.border).toContain('A25.5,25.5 0 0 0 26,51.5');
});

it('opens address bottom sheet from the Home location header and switches address', async () => {
  await open(finished);
  await pressStart('Home12 SHANTI NAGAR');
  expect(screen()).toContain('Choose address');
  expect(screen()).toContain('Use current location');
  expect(screen()).toContain('Add new address');
  expect(screen()).toContain("Riya's home");
  await pressStart("Riya's home");
  expect(screen()).toContain('4 GREEN PARK, ALKAPURI, VADODARA');
});
